// The speed quiz question bank: loading, fact checks, duplicate detection and batch episodes.
// Each question carries its evidence: `sources` (where a person checked it) and `proof`, which is executed against the options.
//   proof: { rule: 'max'|'min', values: {option: number} }   the answer has the single highest / lowest value
//          { rule: 'only', values: {option: true|false} }     the answer is the only option for which the claim holds
//          { rule: 'equals', expr: '180 * (3 - 2)' }          arithmetic; the answer is the number (any unit after it)
//   wikidata: [entity, property]                              optional live cross-check (scripts/quiz.sh facts)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { TOPICS } from '../../src/web/src/quiz/speed.js';
const DIR = path.dirname(fileURLToPath(import.meta.url)), read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), jsons = (d) => fs.readdirSync(path.join(DIR, d)).filter((f) => f.endsWith('.json')).sort();
const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
export const loadBank = () => jsons('bank').flatMap((f) => read(path.join(DIR, 'bank', f)).map((q) => ({ ...q, category: f.slice(0, -5) })));
export const speedIds = () => jsons('episodes').map((f) => f.slice(0, -5));
export const isSpeed = (id) => fs.existsSync(path.join(DIR, 'episodes', id + '.json'));

export function prove(q) {
  const p = q.proof, all = [q.answer, ...(q.wrong || [])], fail = (m) => { throw new Error(`${q.id}: ${m}`); };
  if (!TOPICS[q.category]) fail(`unknown category ${q.category}`); if (all.length !== 4 || new Set(all.map((x) => x.toLowerCase())).size !== 4) fail('needs an answer and three different wrong options');
  if (!(q.difficulty >= 1 && q.difficulty <= 5)) fail('difficulty 1 to 5'); if (!q.sources?.length || !q.sources.every((s) => /^https:\/\//.test(s))) fail('sources are required'); if (!/^\d{4}-\d\d-\d\d$/.test(q.checked || '')) fail('checked: date of the fact check');
  let right;
  if (p?.rule === 'equals') { if (!/^[\d\s.+\-*/()]+$/.test(p.expr)) fail('expr: plain arithmetic only'); const v = Function(`return (${p.expr})`)(); right = all.filter((o) => parseFloat(o.replace(/,/g, '')) === v); }
  else if (['max', 'min', 'only'].includes(p?.rule)) { const v = all.map((o) => p.values?.[o]); if (v.some((x) => x === undefined)) fail('proof.values must cover every option'); const best = p.rule === 'only' ? true : Math[p.rule](...v); right = all.filter((_, i) => v[i] === best); }
  else fail('proof is required');
  if (right.length !== 1 || right[0] !== q.answer) fail(`the proof finds ${right.join(' and ') || 'nothing'}, the answer says ${q.answer}`);
  if (q.ko && (!q.ko.q || q.ko.wrong?.length !== 3 || !q.ko.answer)) fail('ko: q, answer and three wrong options');
  return true;
}
const norm = (s) => s.toLowerCase().replace(/\*\*/g, '').replace(/\b(the|a|an|is|are|was|of|in|which|what|who)\b/g, '').replace(/[^\p{L}\p{N}]/gu, '');
export function duplicates(bank) { // same wording, or the same evidence asked twice
  const seen = new Map(), out = []; for (const q of bank) for (const k of ['id:' + q.id, 'q:' + norm(q.q), ...(q.wikidata ? ['w:' + q.wikidata.join()] : [])]) { if (seen.has(k)) out.push(`${q.id} repeats ${seen.get(k)}`); else seen.set(k, q.id); } return out;
}
export function usage() { const u = new Map(), twice = []; for (const id of speedIds()) for (const q of read(path.join(DIR, 'episodes', id + '.json')).questions) { if (u.has(q)) twice.push(`${q}: ${u.get(q)} and ${id}`); u.set(q, id); } return { used: u, twice }; }

// answers move around the four places: never the same place twice in a row, never more than twice in five
function place(qs, seed) {
  const R = rng(seed * 104729), count = [0, 0, 0, 0]; let last = -1;
  return qs.map((q) => {
    let at; const num = (s) => parseFloat(s.replace(/,/g, '')), sorted = q.sort ? [q.answer, ...q.wrong].sort((a, b) => num(a) - num(b)) : null; // numbers and years stay in order
    if (sorted) at = sorted.indexOf(q.answer); else { const free = [0, 1, 2, 3].filter((k) => k !== last && count[k] < 2); at = free[Math.floor(R() * free.length)]; }
    count[at]++; last = at; const wrong = q.wrong.slice(); if (!sorted) for (let i = 2; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [wrong[i], wrong[j]] = [wrong[j], wrong[i]]; }
    const order = sorted || (wrong.splice(at, 0, q.answer), wrong); return { q, order };
  });
}
export function loadSpeed(id, lang) {
  const e = read(path.join(DIR, 'episodes', id + '.json')), bank = new Map(loadBank().map((q) => [q.id, q])), qs = e.questions.map((k) => { const q = bank.get(k); if (!q) throw new Error(`${id}: no question "${k}" in the bank`); return q; });
  e.questions = place(qs, e.seed).map(({ q, order }) => {
    const w = lang && lang !== 'en' ? q[lang] : null; if (lang && !w) throw new Error(`${id}: "${q.id}" has no ${lang} text`);
    const say = (o) => (!w ? o : o === q.answer ? w.answer : w.wrong[q.wrong.indexOf(o)]); return { id: q.id, difficulty: q.difficulty, q: w ? w.q : q.q, options: order.map(say), answer: say(q.answer), note: w ? w.note : q.note };
  });
  return e;
}
export function checkSpeed(id) { // everything that must hold before an episode may be rendered
  const bank = loadBank(); bank.forEach(prove); const dup = duplicates(bank), { twice } = usage(); if (dup.length || twice.length) throw new Error(`repeated questions: ${[...dup, ...twice].join('; ')}`);
  return `${read(path.join(DIR, 'episodes', id + '.json')).questions.length} facts proven, no question reused`;
}
// batch: new episodes from questions no episode has used yet, easiest first; the same seed always gives the same episodes
export function generate(category, count, seed = 1) {
  const CAST = [['bomi', 'yul'], ['seol', 'haeon'], ['bomi', 'haeon'], ['seol', 'yul'], ['seol', 'bomi'], ['yul', 'haeon']], OUT = { seol: 'v2_academy_a', bomi: 'v2_academy_b', haeon: 'v2_academy_a', yul: 'v2_academy_b' };
  const { used } = usage(), R = rng(seed), made = []; let n = Math.max(0, ...speedIds().map((s) => +(s.match(/^speed-(\d+)/)?.[1] || 0)));
  for (let k = 0; k < count; k++) {
    const pool = loadBank().filter((q) => !used.has(q.id) && (category === 'general' || q.category === category)).map((q) => [R(), q]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), pick = [];
    for (let want = 1; want <= 5; want++) { const i = pool.findIndex((q) => q.difficulty === want && (category !== 'general' || !pick.some((p) => p.category === q.category))), j = i < 0 ? pool.findIndex((q) => q.difficulty === want) : i; if (j >= 0) pick.push(pool.splice(j, 1)[0]); }
    while (pick.length < 5 && pool.length) pick.push(pool.shift());
    if (pick.length < 5) { console.warn(`${category}: only ${pick.length} unused questions left, stopped after ${made.length} episode(s); add questions to quiz/speed/bank/`); break; }
    pick.sort((a, b) => a.difficulty - b.difficulty); pick.forEach((q) => used.set(q.id, 'new')); const id = `speed-${String(++n).padStart(3, '0')}-${category}`;
    fs.writeFileSync(path.join(DIR, 'episodes', id + '.json'), JSON.stringify({ format: 'speed', id, category, theme: ['violet', 'teal', 'rose'][n % 3], seed: seed * 100 + n, cast: { members: CAST[n % CAST.length].map((m) => ({ id: m, outfit: OUT[m] })) }, questions: pick.map((q) => q.id) }, null, 2) + '\n'); made.push(id);
  }
  return made;
}
export async function crossCheck() { // live: the answer must match Wikidata's label or value
  const say = async (u) => { const r = await fetch(u, { headers: { 'User-Agent': 'quiz-fact-check/1.0' } }); if (!r.ok) throw new Error(`Wikidata ${r.status}`); return r.json(); }, api = 'https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&'; const out = [];
  for (const q of loadBank().filter((x) => x.wikidata)) {
    const [ent, prop] = q.wikidata, c = (await say(`${api}ids=${ent}&props=claims`)).entities[ent].claims[prop] || [], best = c.filter((x) => x.rank === 'preferred'), v = (best.length ? best : c.filter((x) => x.rank === 'normal')).map((x) => x.mainsnak.datavalue?.value).filter(Boolean), names = [];
    for (const x of v) names.push(x.id ? (await say(`${api}ids=${x.id}&props=labels&languages=en`)).entities[x.id].labels.en?.value : x.time ? x.time.slice(1, 5) : x.amount ? String(+x.amount) : String(x)); out.push({ id: q.id, ok: names.includes(q.wikidataSays || q.answer), names });
  }
  return out;
}
