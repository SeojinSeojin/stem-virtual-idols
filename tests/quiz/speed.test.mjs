import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { compile } from '../../src/web/src/quiz/compile.js'; import { loadEpisode, speedAll } from '../../quiz/i18n/localize.mjs';
import { loadBank, prove, duplicates, usage, speedIds } from '../../quiz/speed/bank.mjs'; import { cues, renderSound, arrange, SR } from '../../quiz/audio/sound.mjs';
const all = speedAll().map(loadEpisode);
test('every bank question is proven, sourced and unique', () => { const b = loadBank(); b.forEach((q) => assert.ok(prove(q))); assert.deepEqual(duplicates(b), []); assert.deepEqual(usage().twice, []); });
test('wrong facts and repeats are caught', () => {
  const q = structuredClone(loadBank().find((x) => x.id === 'shortest-day')); q.proof.values.Neptune = 5; assert.throws(() => prove(q), /proof finds Neptune/); q.proof.values.Neptune = 9.9; assert.throws(() => prove(q), /Jupiter and Neptune/);
  const b = loadBank(); assert.equal(duplicates([...b, { ...b[0], id: 'other' }]).length, 1); const s = structuredClone(q); delete s.sources; assert.throws(() => prove(s), /sources/);
});
test('timeline: five rounds, exactly 3 s to think, about 2 s of answer, 27 to 30 s in all, on whole frames', () => {
  for (const e of all) { const p = compile(e); assert.equal(p.rounds.length, 5); assert.ok(p.duration >= 27 && p.duration <= 30, `${e.id} ${p.duration}`); assert.equal(Math.round(p.duration * 30) / 30 - p.duration < 1e-3, true);
    for (const q of p.rounds) { assert.ok(Math.abs(q.reveal - q.think - 3) < 1e-9); assert.ok(Math.abs(q.think * 30 - Math.round(q.think * 30)) < 0.02); const r = q.t1 - q.reveal; assert.ok(r >= 1.8 && r <= 2.2); } }
});
test('answers: one right option, places vary, difficulty never drops', () => { for (const e of all) { const at = e.questions.map((q) => q.options.indexOf(q.answer)); assert.ok(at.every((i) => i >= 0)); assert.ok(new Set(at).size >= 3, `${e.id} ${at}`); e.questions.forEach((q, i, a) => assert.ok(!i || q.difficulty >= a[i - 1].difficulty)); } });
test('acting comes from the presets, varies, and someone gets it first', () => {
  for (const e of all) { const p = compile(e), again = compile(loadEpisode(e.id)); assert.deepEqual(p.clips, again.clips); let early = 0;
    for (const [m, c] of Object.entries(p.clips)) { c.forEach((x, i) => assert.ok(!i || x.r !== c[i - 1].r, `${e.id} ${m} repeats ${x.r}`)); assert.ok(new Set(c.map((x) => x.r)).size >= 7); early += c.filter((x) => x.r === 'eureka' && p.rounds.some((q) => x.t0 > q.think && x.t0 < q.reveal)).length; }
    assert.ok(early >= 1, e.id); const t = Object.values(p.clips).flat().map((c) => c.t0).filter((x) => x > 0); assert.equal(new Set(t).size, t.length, 'two idols never start together'); }
});
test('sound cues land exactly on the timeline and can be switched', () => {
  const e = all[0], p = compile(e), c = cues(p); for (const q of p.rounds) { assert.ok(c.some((x) => x.kind === 'reveal' && x.t === q.reveal)); assert.deepEqual(c.filter((x) => x.kind === 'countdown' && x.t >= q.think - 1e-6 && x.t < q.reveal).map((x) => Math.round((x.t - q.think) * 1000)), [0, 1000, 2000]); }
  const quiet = cues(compile({ ...e, sound: { countdown: 'none', reveal: 'chime' } })); assert.ok(!quiet.some((x) => x.kind === 'countdown') && quiet.some((x) => x.name === 'chime')); assert.throws(() => cues(compile({ ...e, sound: { reveal: 'gong' } })), /unknown reveal/);
  const S = JSON.parse(fs.readFileSync(new URL('../../quiz/audio/music.json', import.meta.url))).prism, x = new Float32Array(34 * SR).fill(0.2), a = arrange([x, x], p, S); assert.ok(S.end - a.from <= p.duration && p.duration - (S.end - a.from) < 2); const [L] = renderSound(p, a.music, { fitted: true, transpose: 5 }); assert.equal(L.length, Math.round(p.duration * SR)); assert.ok(L.every((v) => Math.abs(v) <= 0.801));
});
test('Korean speed quizzes keep the same answer and place', () => { for (const id of speedIds()) { const a = loadEpisode(id), b = loadEpisode(id + '-ko'); a.questions.forEach((q, i) => { assert.equal(q.options.indexOf(q.answer), b.questions[i].options.indexOf(b.questions[i].answer)); assert.match(b.questions[i].q, /[가-힣]/); }); } });
