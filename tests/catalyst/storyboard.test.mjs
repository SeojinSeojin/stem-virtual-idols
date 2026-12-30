// SHORTCUT storyboard: ownership, cause and effect, casting and readability rules, checked on every frame of the song.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ownerAt, contactWeight, deviceState, leverKnob } from '../../src/web/src/ownership.js';
import { panelRect } from '../../src/web/src/hud_catalyst.js';
const S = new URL('../../songs/03-catalyst/', import.meta.url), J = (f) => JSON.parse(fs.readFileSync(new URL(f, S)));
const sb = J('storyboard.json'), al = J('alignment.json').lines, T = Array.from({ length: Math.floor(sb.duration * 30) }, (_, i) => i / 30);
const shotAt = (t, L = sb.shots) => L.find((s) => t >= s.t0 && t < s.t1);

test('every capsule has exactly one owner at every frame, and changes hands only at a contact', () => {
  for (const p of sb.props) { let prev = null; const C = sb.contacts.filter((c) => c.prop === p.id);
    for (const t of T.filter((x) => x >= p.t0 && x < p.t1)) { const o = JSON.stringify(ownerAt(p, sb.contacts, t).owner); assert.ok(o); if (prev && o !== prev) assert.ok(C.some((c) => Math.abs(t - c.tr) < 0.034), `${p.id} changes owner at ${t}`); prev = o; } }
  for (const t of T) assert.ok(sb.props.filter((p) => t >= p.t0 && t < p.t1).length <= 1, 'one catalyst on screen');
});
test('both hands are on the capsule when it is handed over', () => { for (const c of sb.contacts.filter((q) => q.kind === 'handoff')) { assert.equal(contactWeight(c, 'giver', c.tr), 1); assert.equal(contactWeight(c, 'taker', c.tr), 1); } });
test('a wrong giver is refused', () => assert.throws(() => ownerAt({ id: 'x', owner: 'bomi:R' }, [{ kind: 'handoff', prop: 'x', giver: 'haeon:R', taker: 'bomi:L', tr: 1 }], 2)));
test('contacts stay inside one shot of both edits', () => { for (const c of sb.contacts) for (const t of [c.tm, c.tr]) assert.ok(t >= c.from && t < c.until && c.kind); });
test('machines react after the hand, never before', () => {
  const press = sb.contacts.find((c) => c.kind === 'press'), lever = sb.contacts.find((c) => c.kind === 'lever'), ev = (k) => sb.swev.find((e) => e.type === k);
  assert.equal(deviceState(press, press.tm), 0); assert.ok(deviceState(press, press.tm + 0.09) > 0.99); assert.ok(ev('race').t0 >= press.tm);
  assert.ok(ev('gate').t0 >= lever.tm + 0.8 * (lever.tr - lever.tm)); assert.notDeepEqual(leverKnob(lever, lever.tm), leverKnob(lever, lever.tr));
  assert.ok(ev('lab').cat >= sb.contacts.find((c) => c.kind === 'place').tr - 0.01);
  for (const L of Object.values(sb.choreo)) assert.ok(L.find((s) => s.move === 'travel').t0 >= ev('gate').t1, 'they walk through only after the door is open');
});
test('only BOMI and HAEON, and nobody idles', () => { assert.deepEqual(Object.keys(sb.choreo).sort(), ['bomi', 'haeon']); for (const L of Object.values(sb.choreo)) for (const s of L) assert.notEqual(s.move, 'idle'); });
test('cues and shots cover the whole song without gaps, in both formats', () => {
  for (const L of [sb.shots, sb.shotsPortrait, ...Object.values(sb.choreo)]) { assert.equal(L[0].t0, 0); for (let i = 1; i < L.length; i++) assert.ok(Math.abs(L[i].t0 - L[i - 1].t1) < 0.002, `gap at ${L[i].t0}`); assert.ok(L.at(-1).t1 >= sb.duration); }
  assert.deepEqual(sb.shots.map((s) => s.t0), sb.shotsPortrait.map((s) => s.t0));
});
test('singer close-ups show someone who is singing', () => {
  for (const s of sb.shots) { const m = /^(\w+):(face|head)$/.exec(String(s.cam.target)); if (!m) continue; const mid = (s.t0 + s.t1) / 2, near = al.filter((q) => mid >= q.start - 0.2 && mid < q.end + 0.2); assert.ok(near.some((l) => sb.singers[l.line_id].includes(m[1])), `${m[0]} at ${s.t0}`); } });
test('panels: camera locked on one shot, long enough, one at a time, clear of the subtitles', () => {
  for (const p of sb.panels) { assert.ok(p.t1 - p.t0 >= 0.98, `${p.kind} ${p.t1 - p.t0}`); assert.equal(shotAt(p.t0 + 0.01), shotAt(p.t1 - 0.01)); }
  const L = panelRect(1920, 1080, 'landscape'), P = panelRect(1080, 1920, 'portrait'); assert.ok(L.y + L.h < 1080 - 92 - 33 * 1.45 - 50); assert.ok(P.y + P.h < 1920 - 430 - 36 * 1.45 - 54);
  assert.ok(P.w * 44 / 1000 * 360 / 1080 >= 14, 'smallest label is at least 14 px on a 360 px wide phone');
  assert.deepEqual(sb.panels.filter((p) => p.kind.startsWith('inv')).map((p) => p.kind), ['inv1', 'inv2', 'inv3', 'inv4', 'inv5']);
});
test('no scientific number is typed into the storyboard', () => assert.doesNotMatch(JSON.stringify([sb.panels, sb.catTags, sb.swev]), /60%|40%|1\.5\b.*K|kJ/));
test('costumes change on a cut', () => { for (const c of J('cast.json').wardrobe.changes) assert.ok(sb.shots.some((s) => Math.abs(s.t0 - c.t) < 0.02), `${c.t}`); });
