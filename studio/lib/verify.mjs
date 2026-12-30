// Proves answers instead of trusting them: runs the code, solves the logic, computes the numbers. Also finds repeated questions.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import vm from 'node:vm'; import { spawnSync } from 'node:child_process'; import { ROOT } from './load.mjs'; import { mirrorOf } from '../engine/sketch.js'; import { result } from '../formats/versus.js';
const norm = (s) => String(s).replaceAll('**', '').trim();
// episode code runs without site packages, network helpers or file access words, in an empty folder, for at most 5 s
export function run(lang, code) {
  if (/\b(import|require|open|exec|eval|process|globalThis|fetch|__\w+__)\b/.test(code)) throw new Error('code uses a word that is not allowed in episodes'); const d = fs.mkdtempSync(path.join(os.tmpdir(), 'stempop-'));
  try { const f = path.join(d, lang === 'js' ? 'a.js' : 'a.py'); fs.writeFileSync(f, code); const r = spawnSync(...(lang === 'js' ? [process.execPath, ['--experimental-permission', `--allow-fs-read=${d}`, '--no-warnings', f]] : ['python3', ['-I', '-S', f]]), { cwd: d, env: { PATH: '/usr/bin:/bin' }, timeout: 5000, encoding: 'utf8' }); if (r.error) throw r.error; return r.status ? '오류' : r.stdout.trim(); } finally { fs.rmSync(d, { recursive: true, force: true }); }
}
function git(kind) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'stempop-')), g = (...a) => { const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...a], { cwd: d, encoding: 'utf8', env: { PATH: '/usr/bin:/bin', HOME: d, GIT_CONFIG_NOSYSTEM: '1' } }); if (r.status) throw new Error(r.stderr); return r.stdout.trim(); }, w = (f, s) => fs.writeFileSync(path.join(d, f), s);
  try { g('init', '-q'); w('a', '1'); g('add', '.'); g('commit', '-qm', 'one'); if (kind === 'revert') { w('a', '2'); g('commit', '-qam', 'two'); const bad = g('rev-parse', 'HEAD'); g('revert', '--no-edit', 'HEAD'); return g('rev-list', '--count', 'HEAD') === '3' && g('rev-list', 'HEAD').includes(bad) && fs.readFileSync(path.join(d, 'a'), 'utf8') === '1'; } if (kind === 'ignore') { w('.gitignore', 'a\n'); w('a', '2'); const still = g('status', '--porcelain').includes('M a'); g('rm', '-q', '--cached', 'a'); g('commit', '-qm', 'x'); return still && !g('ls-files').split('\n').includes('a') && fs.existsSync(path.join(d, 'a')); } throw new Error(`git check "${kind}"`); } finally { fs.rmSync(d, { recursive: true, force: true }); }
}
// each returns [index of the right option, what was computed]
const COMPUTE = {
  binary: () => { let worst = 0; for (const x of [1, 2, 499999, 500000, 500001, 999999, 1000000, ...Array.from({ length: 5000 }, (_, i) => 1 + i * 199)]) { let a = 1, b = 1e6, n = 0; while (true) { n++; const m = (a + b) >> 1; if (m === x) break; if (m < x) a = m + 1; else b = m - 1; } worst = Math.max(worst, n); } return [worst === 20 && Math.ceil(Math.log2(1e6 + 1)) === 20 ? 0 : -1, `worst case ${worst}`]; },
  rope: () => { const cm = 100 / (2 * Math.PI); return [Math.round(cm) === 16 ? 1 : -1, `${cm.toFixed(2)} cm`]; },
  coin: () => { let a = 0; const N = 1e5; for (let i = 0; i < N; i++) a += (2 * (2 * Math.PI / N)); const n = a / 2 / Math.PI; return [Math.round(n) - 1, `${n.toFixed(3)} turns (centre path 2 x 2 pi r over 2 pi r)`]; },
  birthday: () => { let q = 1; for (let i = 0; i < 23; i++) q *= (365 - i) / 365; return [1 - q > 0.5 ? 2 : -1, `${((1 - q) * 100).toFixed(1)} %, ${23 * 22 / 2} pairs`]; },
  test: () => { const x = 1 / (1 + 999 * 0.01); return [Math.round(x * 100) === 9 ? 2 : -1, `${(x * 100).toFixed(1)} %`]; },
  pizza: () => { const a = 22.5 ** 2, b = 2 * 15 ** 2; return [a > b ? 0 : a < b ? 1 : 2, `${(Math.PI * a).toFixed(0)} against ${(Math.PI * b).toFixed(0)} cm2`]; },
  fold: () => { const km = 0.1 * 2 ** 42 / 1e6; return [km > 406700 ? 2 : -1, `${Math.round(km)} km, more than the farthest Moon`]; },
};
const perms = (a) => (a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r])));
// each returns every answer consistent with the clues; exactly one must remain
const SOLVE = {
  liars({ people, lies, says }) { return people.filter((who) => { const val = {}; const ev = (m) => { const c = says[m]; return c.is ? c.is === who : c.notIn ? !c.notIn.includes(who) : c.liar ? !ev(c.liar) : null; }; people.forEach((m) => (val[m] = ev(m))); return people.filter((m) => !val[m]).length === lies; }); },
  mirror: ({ seen }) => [mirrorOf(seen)],
  cups({ n, flip }) { const seen = new Set([0]), q = [0]; while (q.length) { const s = q.pop(); for (let m = 0; m < 1 << n; m++) { if (m.toString(2).split('1').length - 1 !== flip) continue; const x = s ^ m; if (!seen.has(x)) { seen.add(x); q.push(x); } } } return [seen.has((1 << n) - 1)]; },
  blackout: ({ needsMains }) => Object.keys(needsMains).filter((k) => needsMains[k]),
  order({ people, rules, ask }) { const ok = perms(people).filter((o) => rules.every((r) => (r.remain ? people.length - 1 - o.indexOf(r.remain[0]) === r.remain[1] : r.before ? o.indexOf(r.before[0]) < o.indexOf(r.before[1]) : r.notLast ? o.at(-1) !== r.notLast : false))); return [...new Set(ok.map((o) => (ask === 'last' ? o.at(-1) : o[0])))]; },
};
export async function verify(e) {
  const errors = [], notes = [], is = (r, i, got, how) => { if (norm(got) !== norm(r.expect ?? r.options[r.answer])) errors.push(`round ${i + 1}: answer is "${r.options[r.answer]}" but ${how} gives "${got}"`); else notes.push(`${i + 1}: ${how}`); };
  if (e.format === 'mystery') { const v = e.verify; if (!v || !SOLVE[v.name]) return { errors: ['mystery needs a solver (verify.name)'], notes }; const s = SOLVE[v.name](v.puzzle), at = s.map((x) => v.options.indexOf(x)); if (s.length !== 1) errors.push(`${s.length} answers fit the clues: ${s}`); else if (at[0] !== e.question.answer) errors.push(`solver says option ${at[0]}, episode says ${e.question.answer}`); else notes.push(`solved: only "${e.question.options[at[0]]}" fits`); if (v.options.length !== e.question.options.length) errors.push('verify.options and question.options differ in length'); }
  if (e.format === 'observe') notes.push('puzzle has exactly one answer');
  if (['code', 'science', 'versus'].includes(e.format)) for (const [i, r] of e.rounds.entries()) try {
    if (r.bug) { const a = run(r.lang, r.code), L = r.code.trimEnd().split('\n'), fixed = L.map((l) => (l.startsWith(r.bug.from) ? r.bug.to + l.slice(r.bug.from.length) : l)), ch = L.flatMap((l, k) => (l !== fixed[k] ? [k + 1] : [])), b = run(r.lang, fixed.join('\n')); if (Number(a).toFixed(2) !== r.bug.bad || b !== r.bug.good) errors.push(`round ${i + 1}: buggy code prints ${a}, fixed code ${b}`); else if (ch.length !== 1 || `${ch[0]}번` !== r.options[r.answer]) errors.push(`round ${i + 1}: the fix changes line ${ch}`); else notes.push(`${i + 1}: ran both versions (${Number(a).toFixed(2)} -> ${b})`); }
    else if (r.code) is(r, i, run(r.lang, r.code), 'running it'); else if (r.py) is(r, i, run('python', `print(${r.py})`), 'running it'); else if (r.check) is(r, i, String(vm.runInNewContext(r.check, {}, { timeout: 1000 })), 'computing it');
    else if (r.git) { if (!git(r.git)) errors.push(`round ${i + 1}: git behaves differently`); else notes.push(`${i + 1}: tried in a scratch repository`); }
    else if (r.compute) { const [k, s] = COMPUTE[r.compute](); if (k !== r.answer) errors.push(`round ${i + 1}: computed ${s}, option ${k}`); else notes.push(`${i + 1}: ${s}`); } else if (r.source || e.sources?.length) notes.push(`${i + 1}: rests on a source, not computed`); else errors.push(`round ${i + 1}: nothing proves the answer`);
  } catch (x) { errors.push(`round ${i + 1}: ${x.message}`); }
  return { errors, notes };
}
const grams = (s) => { const x = norm(s).replace(/[\s?!.,~“”"'’‘]/g, ''), g = new Set(); for (let i = 0; i < x.length - 1; i++) g.add(x.slice(i, i + 2)); return g; }, sim = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / Math.max(1, a.size + b.size - n); };
// repeated questions inside the studio and against the Quiz Lab banks; also: does one member win or lose all the time?
export function duplicates(all) {
  const Q = all.flatMap((e) => [...(e.rounds || []).map((r) => ({ id: e.id, s: `${r.q} ${r.code || ''} ${r.type ? `${r.type}${r.seed ?? JSON.stringify(r.target)}` : ''}` })), ...(e.question ? [{ id: e.id, s: e.question.text + e.clues.join(' ') }] : []), ...(e.a ? [{ id: e.id, s: e.a + e.b }] : []), { id: e.id, s: e.title, t: 1 }]), out = [];
  const bank = path.join(ROOT, 'quiz'); const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? walk(path.join(d, x.name)) : x.name.endsWith('.json') ? [path.join(d, x.name)] : [])) : []); for (const f of walk(bank)) try { const dig = (o) => { if (o && typeof o === 'object') { if (typeof o.question === 'string') Q.push({ id: path.basename(f), s: o.question, old: 1 }); Object.values(o).forEach(dig); } }; dig(JSON.parse(fs.readFileSync(f, 'utf8'))); } catch { /* not a question file */ }
  const G = Q.map((q) => ({ ...q, g: grams(q.s) })); for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) if (!(G[i].old && G[j].old) && !!G[i].t === !!G[j].t && G[i].g.size > 3 && sim(G[i].g, G[j].g) > 0.6) out.push(`"${G[i].s.slice(0, 40).trim()}" (${G[i].id}) repeats ${G[j].id}`);
  const v = all.filter((e) => e.format === 'versus'), n = {}; for (const e of v) for (const p of e.players) { n[p] ??= [0, 0]; n[p][1]++; if (result(e).winner === p) n[p][0]++; } for (const [m, [w, g]] of Object.entries(n)) if (g >= 3 && (w === 0 || w === g)) out.push(`versus: ${m} ${w ? 'always wins' : 'never wins'} (${g} games)`); return out;
}
