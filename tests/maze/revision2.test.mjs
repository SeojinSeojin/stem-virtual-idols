// Owner revision 2 (2026-12-27): recorded dance, uniform-to-coat transformation, pondering pose, eye close-up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MotionClip } from '../../src/web/src/motionclip.js';
const D = 'songs/00-reinforcementlearning-beyond-the-maze/', read = (f) => JSON.parse(readFileSync(new URL('../../' + f, import.meta.url)));
const sb = read(D + 'storyboard.json'), cast = read(D + 'cast.json'), all = read('assets/cast.json').members;
const outfitAt = (id, t) => [cast.wardrobe.default, ...cast.wardrobe.changes.filter((c) => c.t <= t + 1e-6).map((c) => c.outfit)].pop()[id];

test('dance clips passed the unchanged gate, are licensed, long enough and solved for the outfit on stage', () => {
  let n = 0;
  for (const id of ['haeon', 'yul']) for (const s of sb.choreo[id].filter((q) => q.clip)) {
    n++; const c = new MotionClip(read(sb.clips[s.clip][id]));
    assert.ok(c.passed); assert.match(c.data.source.license, /Pexels/); assert.ok(c.data.source.url);
    assert.equal(c.data.vrm, all[id].outfits[outfitAt(id, s.t0)]);
    assert.ok(s.clip0 + (s.t1 - s.t0) * s.rate <= c.duration + 0.04); assert.ok(s.rate > 0.9 && s.rate < 1.15);
  }
  assert.equal(n, 2);
});
test('dancers keep apart during the unison dance', () => {
  const [a, b] = ['haeon', 'yul'].map((id) => { const s = sb.choreo[id].find((q) => q.clip); return { s, c: new MotionClip(read(sb.clips[s.clip][id])) }; });
  for (let t = a.s.t0; t < a.s.t1; t += 1 / 30) {
    const p = [a, b].map(({ s, c }) => { const h = c.sample(s.clip0 + (t - s.t0) * s.rate).hips, y = s.yaw; return [s.at[0] + h[0] * Math.cos(y) + h[2] * Math.sin(y), s.at[1] - h[0] * Math.sin(y) + h[2] * Math.cos(y)]; });
    assert.ok(Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) > 1.2, `too close at ${t.toFixed(2)}`);
  }
});
test('HAEON wears the uniform until the +10 is in the hand, then the coat from the next cut', () => {
  const m = sb.morph, h = sb.contacts.find((c) => c.prop === 'goal');
  assert.ok(m.t0 >= h.tr, 'transformation starts after the transfer'); assert.ok(m.t1 < m.end);
  assert.equal(outfitAt('haeon', m.shot0), m.from); assert.equal(outfitAt('haeon', m.end), m.to);
  for (const l of [sb.shots, sb.shotsPortrait]) assert.ok(l.some((s) => Math.abs(s.t0 - m.shot0) < 0.002 && Math.abs(s.t1 - m.end) < 0.002));
  assert.equal(outfitAt('yul', 0), outfitAt('yul', 47));
});
