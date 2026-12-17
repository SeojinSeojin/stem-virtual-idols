// Unit tests for the deterministic idol-motion core (no browser, no models):
//   .tools/node/bin/node --test tests/motion/*.test.mjs
// three is resolved from src/web/node_modules (the pinned 0.170.0).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(path.join(ROOT, 'src/web/package.json'));
// the motion modules import 'three' by bare name: register the web package's copy for Node resolution
const threePath = require.resolve('three');
const { register } = await import('node:module');
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === 'three' ? { url: ${JSON.stringify(pathToFileURL(threePath).href)}, shortCircuit: true } : n(s, c); }`));
const THREE = await import(pathToFileURL(threePath).href);
const G = await import(pathToFileURL(path.join(ROOT, 'src/web/src/motion/geom.js')).href);
const { classify, LIMITS } = await import(pathToFileURL(path.join(ROOT, 'src/web/src/motion/anatomy.js')).href);
const { QAReport, summarize } = await import(pathToFileURL(path.join(ROOT, 'src/web/src/motion/qa.js')).href);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

test('three is the pinned 0.170.0', () => assert.equal(THREE.REVISION, '170'));

test('capsule-capsule separation: apart, touching, crossing', () => {
  const A = { a: V(0, 0, 0), b: V(0, 1, 0), r: 0.05 };
  assert.ok(Math.abs(G.capsuleCapsule(A, { a: V(0.2, 0, 0), b: V(0.2, 1, 0), r: 0.05 }).sep - 0.1) < 1e-9);
  assert.ok(Math.abs(G.capsuleCapsule(A, { a: V(0.1, 0, 0), b: V(0.1, 1, 0), r: 0.05 }).sep) < 1e-9);
  const X = G.capsuleCapsule(A, { a: V(-0.5, 0.5, 0), b: V(0.5, 0.5, 0), r: 0.04 });
  assert.ok(Math.abs(X.sep + 0.09) < 1e-9, 'crossing capsules penetrate by r1+r2');
});

test('segment-segment handles parallel and degenerate segments', () => {
  const r = G.capsuleCapsule({ a: V(0, 0, 0), b: V(0, 0, 0), r: 0.1 }, { a: V(0.3, 0, 0), b: V(0.3, 0, 0), r: 0.1 });
  assert.ok(Math.abs(r.sep - 0.1) < 1e-9);
  const p = G.capsuleCapsule({ a: V(0, 0, 0), b: V(1, 0, 0), r: 0.1 }, { a: V(0, 0.15, 0), b: V(1, 0.15, 0), r: 0.1 });
  assert.ok(Math.abs(p.sep + 0.05) < 1e-9 && Number.isFinite(p.n.x));
});

test('point-box SDF inside/outside', () => {
  const box = { c: V(0, 0, 0), h: V(0.5, 0.1, 0.2), q: new THREE.Quaternion() };
  assert.ok(Math.abs(G.pointBoxSDF(V(0, 0.3, 0), box) - 0.2) < 1e-9);
  assert.ok(Math.abs(G.pointBoxSDF(V(0, 0.05, 0), box) + 0.05) < 1e-9);
});

test('swing-twist recovers the twist about an axis', () => {
  const ax = V(1, 0, 0);
  const q = new THREE.Quaternion().setFromAxisAngle(ax, 0.7).premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.4));
  const { twist, twistQ, swing } = G.swingTwist(q, ax);
  assert.ok(Math.abs(twist - 0.7) < 1e-6 && Math.abs(G.qAngle(twistQ) - 0.7) < 1e-6);
  assert.ok(swing.clone().multiply(twistQ).angleTo(q) < 1e-6, 'q = swing * twist');
});

test('soft limit is identity inside the knee, monotone and bounded outside', () => {
  assert.equal(G.softLimit(10, -30, 30), 10);
  let prev = -Infinity;
  for (let x = -200; x <= 200; x += 5) { const y = G.softLimit(x, -30, 30); assert.ok(y >= prev - 1e-9 && y <= 30 + 1e-9 && y >= -30 - 1e-9); prev = y; }
});

test('classify: warn and block bands; NaN is blocking, never a pass', () => {
  assert.equal(classify({ metric: 'elbowFlex', value: 90 }), null);
  assert.equal(classify({ metric: 'elbowFlex', value: -5 }).sev, 'warn');
  assert.equal(classify({ metric: 'elbowFlex', value: -20 }).sev, 'block');
  assert.equal(classify({ metric: 'elbowFlex', value: NaN }).sev, 'block');
  for (const [k, L] of Object.entries(LIMITS)) assert.ok(L.LO <= L.lo && L.lo <= L.hi && L.hi <= L.HI, `ordered limits for ${k}`);
});

test('QA report merges ranges across <=2-frame gaps, keeps resolved separate, fails on NaN', () => {
  const R = new QAReport(30), v = { type: 'penetration', ids: ['a', 'b'], regions: ['handR', 'chest'], value: 0.05, tol: 0.03, sev: 'block' };
  const ctx = () => ({});
  for (const f of [0, 1, 2, 4, 5, 10]) R.add(f / 30, f, [v], [], ctx); // gap 2->4 merges, 5->10 splits
  R.add(11 / 30, 11, [], [{ ...v, sev: 'warn' }], ctx);
  const rep = R.finish({ song: 't' });
  const open = rep.ranges.filter((r) => !r.resolved);
  assert.equal(open.length, 2); assert.equal(open[0].frames, 5); assert.equal(rep.pass, false);
  assert.equal(rep.ranges.filter((r) => r.resolved).length, 1);
  const R2 = new QAReport(30); R2.add(0, 0, [{ type: 'selfPenetration', ids: ['a'], regions: ['head', 'spine'], value: NaN, tol: 0.02, sev: 'warn' }], [], ctx);
  const rep2 = R2.finish();
  assert.equal(rep2.pass, false, 'NaN must fail the release');
  assert.match(summarize(rep2), /FAIL/);
});

test('fnv hash is deterministic', () => assert.equal(G.fnv('idol-motion'), G.fnv('idol-motion')));
