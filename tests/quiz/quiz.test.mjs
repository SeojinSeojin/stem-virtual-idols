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
