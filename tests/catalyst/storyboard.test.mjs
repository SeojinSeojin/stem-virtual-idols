// SHORTCUT storyboard: ownership, cause and effect, casting and readability rules, checked on every frame of the song.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ownerAt } from '../../src/web/src/ownership.js';
import { panelRect } from '../../src/web/src/hud_catalyst.js';
const S = new URL('../../songs/03-catalyst/', import.meta.url), J = (f) => JSON.parse(fs.readFileSync(new URL(f, S)));
const sb = J('storyboard.json'), al = J('alignment.json').lines, T = Array.from({ length: Math.floor(sb.duration * 30) }, (_, i) => i / 30);
const shotAt = (t, L = sb.shots) => L.find((s) => t >= s.t0 && t < s.t1);

test('HAEON is the catalyst: no prop stands in for him, and he acts on every catalyst word', () => {
  assert.equal(sb.props.length, 0); const act = sb.swev.filter((e) => e.type === 'act'); for (const t of [1.0, 4.4, 7.5, 27.0, 31.8, 39.3]) assert.ok(act.some((e) => t >= e.t0 && t < e.t1), `nothing at ${t}`);
  for (const w of ['bomi', 'haeon']) assert.ok(sb.roles[0].big && sb.roles[0].at[w] && sb.roles[0].atP[w]);
});
test('down stays down: hands never rise while the word is held', () => {
  for (const L of Object.values(sb.choreo)) { for (const [t0, t1] of [[0.78, 3.1], [29.95, 30.58], [36.6, 37.6]]) for (let t = t0; t < t1; t += 0.05) { const s = L.find((q) => t >= q.t0 && t < q.t1); assert.equal(s.move, 'word'); assert.equal(s.step, 'down', `${t}`); } }
});
test('the picture speeds up by the model factor, on the word', async () => {
  const { MODEL } = await import('../../src/web/src/catalystmath.js'), rate = (t) => sb.swev.filter((e) => e.type === 'flow' && e.t0 <= t).at(-1)?.rate ?? 1;
  for (const t of [4.3, 8.5, 15.9, 30.9, 33.2, 39.5]) assert.equal(rate(t), MODEL.gain, `fast at ${t}`); for (const t of [2, 10.5, 13.5, 22, 34.6]) assert.equal(rate(t), 1, `normal at ${t}`);
  const S2 = shotAt(5).split; assert.deepEqual(S2.map((p) => [p.who[0], p.flow.gain]), [['bomi', 1], ['haeon', MODEL.gain]]); assert.equal(S2[0].flow.at, S2[1].flow.at);
});
test('captured dance clips passed the gate, belong to the costume on stage and carry their source', () => {
  const cast = JSON.parse(fs.readFileSync(new URL('../../assets/cast.json', import.meta.url))).members, W = J('cast.json').wardrobe; let n = 0;
  for (const [w, L] of Object.entries(sb.choreo)) for (const s of L.filter((q) => q.clip)) { const c = JSON.parse(fs.readFileSync(new URL(`../../${s.clip}`, import.meta.url))); assert.ok(c.qa.passed && !c.qa.failed.length); assert.equal(c.vrm, cast[w].outfits[(s.t0 >= W.changes[0].t ? W.changes[0].outfit : W.default)[w]]); assert.ok(/CC BY|Mixkit Stock Video Free License/.test(c.source.license) && c.source.url && c.source.author); assert.ok((s.clipHits ? s.clipHits.at(-1)[1] : s.clipStart + (s.t1 - s.t0) * s.clipRate) <= c.duration); n++; }
  assert.equal(n, 4);
});
test('a wrong giver is refused', () => assert.throws(() => ownerAt({ id: 'x', owner: 'bomi:R' }, [{ kind: 'handoff', prop: 'x', giver: 'haeon:R', taker: 'bomi:L', tr: 1 }], 2)));
test('contacts stay inside one shot of both edits', () => { for (const c of sb.contacts) for (const t of [c.tm, c.tr]) assert.ok(t >= c.from && t < c.until && c.kind); });
test('the ridge opens with his arms, and they walk only after it is open', () => {
  const gate = sb.swev.find((e) => e.type === 'gate'), open = sb.choreo.haeon.find((s) => s.step === 'open'); assert.ok(gate.t0 >= open.t0);
  for (const L of Object.values(sb.choreo)) assert.ok(L.find((s) => s.move === 'travel').t0 >= gate.t1);
});
test('only BOMI and HAEON, and nobody idles', () => { assert.deepEqual(Object.keys(sb.choreo).sort(), ['bomi', 'haeon']); for (const L of Object.values(sb.choreo)) for (const s of L) assert.notEqual(s.move, 'idle'); });
test('cues and shots cover the whole song without gaps, in both formats', () => {
  for (const L of [sb.shots, sb.shotsPortrait, ...Object.values(sb.choreo)]) { assert.equal(L[0].t0, 0); for (let i = 1; i < L.length; i++) assert.ok(Math.abs(L[i].t0 - L[i - 1].t1) < 0.002, `gap at ${L[i].t0}`); assert.ok(L.at(-1).t1 >= sb.duration); }
  assert.deepEqual(sb.shots.map((s) => s.t0), sb.shotsPortrait.map((s) => s.t0));
});
// owner: a close-up asked for by the owner (HAEON on "itself" while BOMI sings)
test('singer close-ups show someone who is singing', () => {
  for (const s of sb.shots.filter((q) => !q.owner)) { const m = /^(\w+):(face|head)$/.exec(String(s.cam.target)); if (!m) continue; const mid = (s.t0 + s.t1) / 2, near = al.filter((q) => mid >= q.start - 0.2 && mid < q.end + 0.2); assert.ok(near.some((l) => sb.singers[l.line_id].includes(m[1])), `${m[0]} at ${s.t0}`); } });
test('panels: camera locked on one shot, long enough, one at a time, clear of the subtitles', () => {
  for (const p of sb.panels) { assert.ok(p.t1 - p.t0 >= 0.98, `${p.kind} ${p.t1 - p.t0}`); assert.equal(shotAt(p.t0 + 0.01), shotAt(p.t1 - 0.01)); }
  const L = panelRect(1920, 1080, 'landscape'), P = panelRect(1080, 1920, 'portrait'); assert.ok(L.y + L.h < 1080 - 92 - 33 * 1.45 - 50); assert.ok(P.y + P.h < 1920 - 430 - 36 * 1.45 - 54);
  assert.ok(P.w * 44 / 1000 * 360 / 1080 >= 14, 'smallest label is at least 14 px on a 360 px wide phone');
  assert.deepEqual(sb.panels.filter((p) => p.kind.startsWith('inv')).map((p) => p.kind), ['inv1', 'inv2', 'inv3', 'inv4', 'inv5']);
});
test('no scientific number is typed into the storyboard', () => assert.doesNotMatch(JSON.stringify([sb.panels, sb.catTags, sb.swev]), /60%|40%|1\.5\b.*K|kJ/));
test('costumes change on a cut', () => { for (const c of J('cast.json').wardrobe.changes) assert.ok(sb.shots.some((s) => Math.abs(s.t0 - c.t) < 0.02), `${c.t}`); });

test('the race: both dance the same capture, the catalyst GAIN times as fast', () => {
  const seg = (w) => sb.choreo[w].find((s) => s.clip && s.clip.includes('/race.'));
  const b = seg('bomi'), h = seg('haeon'); assert.equal(b.t0, h.t0); assert.equal(b.t1, h.t1); assert.equal(b.clipStart, h.clipStart);
  assert.ok(Math.abs(h.clipRate / b.clipRate - sb.race.length * 4) < 0.02);
});
test('owner: no goggles, and no name tags right after the opening titles', () => {
  assert.equal(sb.goggles, undefined); assert.ok(!sb.roles.some((o) => !o.big && o.t0 < 6));
});
