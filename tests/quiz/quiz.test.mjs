import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { compile, validate, timeOf } from '../../src/web/src/quiz/compile.js';
import { PRESETS } from '../../src/web/src/quiz/presets.js';
import { PERSONA } from '../../src/web/src/quiz/persona.js';
import { PAIRS } from '../../src/web/src/quiz/pairs.js';
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../quiz'), eps = fs.readdirSync(path.join(DIR, 'episodes')).map((f) => JSON.parse(fs.readFileSync(path.join(DIR, 'episodes', f))));
const REQUIRED = 'neutral curious thinking deep_thinking confused eureka confident uncertain wrong_answer embarrassed impressed teasing celebrate waiting explaining looking_at_partner looking_at_question looking_at_camera'.split(' ');
const solve = async (e) => { const { check } = await import(path.join(DIR, 'verify', e.verify + '.mjs')); const r = check(e.puzzle, e); return e.options.filter((o) => r.answers.some((a) => Object.entries(a).every(([k, v]) => o[k] === v))).map((o) => o.id); };

test('all 18 presets exist and every member pool points at real variants', () => {
  assert.deepEqual(Object.keys(PRESETS).sort(), [...REQUIRED].sort());
  for (const [m, P] of Object.entries(PERSONA)) for (const [r, vs] of Object.entries(P.pool)) for (const v of vs) assert.ok(PRESETS[r].variants[v], `${m} ${r}.${v}`);
});
test('no two members play a preset with the same variant order and body settings', () => {
  const sig = (m) => JSON.stringify([PERSONA[m].pool, PERSONA[m].body]); assert.equal(new Set(Object.keys(PERSONA).map(sig)).size, 4);
});
test('paired beats never start together', () => { for (const [n, s] of Object.entries(PAIRS)) assert.equal(new Set(s.beats.map((b) => b[0])).size, s.beats.length, n); });
for (const e of eps) test(`${e.id}: compiles and has exactly one correct option`, async () => { compile(e); assert.deepEqual(await solve(e), [e.answer]); });
test('the checks notice a broken puzzle', async () => {
  const by = (id) => structuredClone(eps.find((e) => e.id.startsWith(id)));
  const a = by('001'); a.puzzle.photos = [16, 4, 13, 19]; assert.notDeepEqual(await solve(a), [a.answer]);
  const b = by('002'); b.puzzle.error = 1; assert.notDeepEqual(await solve(b), [b.answer]); // a 1-minute error cannot change the order
  const c = by('003'); c.puzzle.tasks[4].min = 1; await assert.rejects(solve(c));
});
test('bad specs are refused with a readable reason', () => {
  const e = structuredClone(eps[0]); e.answer = 'Z'; assert.match(validate(e).join(), /answer must be an option/);
  const f = structuredClone(eps[0]); f.direction.push({ at: 'think+3.3', who: 'bomi', r: 'waiting' }); assert.throws(() => compile(f), /at least 0.95s/);
  assert.throws(() => timeOf('later', {}), /bad time/);
});
test('compiling is deterministic', () => { for (const e of eps) assert.equal(JSON.stringify(compile(e)), JSON.stringify(compile(structuredClone(e)))); });

test('sound: deterministic, full length, no clipping, and the reveal lands on its frame', async () => {
  const { cues, renderSound, SR } = await import('../../quiz/audio/sound.mjs');
  for (const e of eps) {
    const ep = compile(e), [L, R] = renderSound(ep), again = renderSound(ep)[0];
    assert.equal(L.length, Math.round(ep.duration * SR)); assert.deepEqual(L, again);
    assert.ok(L.every((x) => Math.abs(x) <= 0.801) && R.every((x) => Math.abs(x) <= 0.801)); // also fails on NaN
    const rms = (a, b) => Math.sqrt(L.subarray(a * SR, b * SR).reduce((s, x) => s + x * x, 0) / ((b - a) * SR)), t = ep.phases.reveal[0];
    assert.ok(rms(t, t + 1 / 30) > 3 * rms(t - 1 / 30, t), e.id);
    assert.equal(new Set(cues(ep).filter((c) => ep.picks.some((p) => p.t0 === c.t) && c.name === 'pop').map((c) => c.midi)).size, 1, 'guesses must not reveal the answer');
  }
});

test('music: the song returns on the reveal at a downbeat and its own ending fits', async () => {
  const { arrange, renderSound, SR } = await import('../../quiz/audio/sound.mjs'), S = JSON.parse(fs.readFileSync(path.join(DIR, 'audio/music.json'), 'utf8')).prism;
  const x = Float32Array.from({ length: 34 * SR }, (_, i) => i / (34 * SR)); // value = song position
  for (const e of eps) {
    const ep = compile(e), t = ep.phases.reveal[0], { from, music: [m] } = arrange([x, x], ep, S);
    assert.ok(S.downbeats.includes(from)); assert.ok(S.end - from <= ep.duration - t && ep.duration - t - (S.end - from) < 2.2, e.id);
    assert.ok(Math.abs(m[Math.round(t * SR)] - from / 34) < 1e-4); assert.ok(Math.abs(m[SR] - 1 / 34) < 1e-4);
    const [L] = renderSound(ep, arrange([x, x], ep, S).music, { fitted: true, transpose: 5 }); assert.ok(L.every((v) => Math.abs(v) <= 0.801));
  }
});

test('Korean versions keep the puzzle, answer, timing and acting, and translate every visible word', async () => {
  const { loadEpisode, localized } = await import('../../quiz/i18n/localize.mjs'), ids = localized('ko'); assert.deepEqual(ids, eps.map((e) => e.id + '-ko').sort());
  for (const e of eps) {
    const k = loadEpisode(e.id + '-ko'), a = compile(e), b = compile(k); assert.deepEqual(await solve(k), [e.answer]); assert.equal(k.answer, e.answer);
    assert.deepEqual(b.clips, a.clips); assert.deepEqual(b.phases, a.phases); assert.deepEqual(b.picks, a.picks); assert.deepEqual(b.lines.map((l) => [l.t0, l.t1, l.who]), a.lines.map((l) => [l.t0, l.t1, l.who]));
    for (const s of [k.question.text, k.question.sub, k.visual.note, k.concept.name, k.concept.text, ...k.options.map((o) => o.label), ...k.lines.map((l) => l.text), ...k.explanation.map((s) => s.text), ...(k.puzzle.tasks || []).flatMap((q) => [q.name, q.short])].filter(Boolean)) { assert.match(s, /[가-힣]/, s); assert.doesNotMatch(s, /[A-Za-z]{2,}/, s); assert.equal(s.split('**').length % 2, 1, s); }
  }
  const src = ['visuals', 'board'].map((f) => fs.readFileSync(path.join(DIR, `../src/web/src/quiz/${f}.js`), 'utf8')).join(), L = loadEpisode('001-fake-elevator-photo-ko').L;
  for (const [, s] of src.matchAll(/tr\([\w.]+, '([^']+)'/g)) assert.ok(L[s], `untranslated: ${s}`);
});
