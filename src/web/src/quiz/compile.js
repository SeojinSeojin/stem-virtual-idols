// Episode spec -> compiled timeline. Pure functions, no DOM or three.js, shared by the browser and scripts/quiz.mjs.
import { PRESETS } from './presets.js';
import { PERSONA } from './persona.js';
import { PAIRS } from './pairs.js';
import { compileSpeed } from './speed.js';

export const CATEGORIES = {
  invariants: 'Impossible states', deduction: 'Logical deduction', evidence: 'Misleading evidence', probability: 'Probability',
  ai_failures: 'AI reasoning failures', algorithms: 'Algorithms', debugging: 'Debugging mystery', concurrency: 'Causal ordering', crypto: 'Cryptography',
};
export const PHASES = ['question', 'think', 'suspense', 'reveal', 'explain', 'outro'];
const MIN_CLIP = 0.95; // a clip must outlive the hand transition, because a blend only knows the previous clip
const r3 = (x) => Math.round(x * 1000) / 1000;

export function validate(e) {
  const err = [], need = (c, m) => { if (!c) err.push(m); };
  need(/^[a-z0-9-]+$/.test(e.id || ''), 'id: lowercase letters, digits and dashes');
  need(CATEGORIES[e.category], `category: one of ${Object.keys(CATEGORIES).join(', ')}`);
  need(e.question?.text, 'question.text is required'); need(e.visual?.type, 'visual.type is required');
  need(Array.isArray(e.options) && e.options.length >= 2 && e.options.length <= 4, 'options: 2 to 4');
  need(new Set((e.options || []).map((o) => o.id)).size === e.options?.length, 'options: ids must be unique');
  need((e.options || []).some((o) => o.id === e.answer), 'answer must be an option id');
  need(e.concept?.name && e.concept?.text, 'concept.name and concept.text are required');
  need(e.difficulty >= 1 && e.difficulty <= 5, 'difficulty: 1 to 5');
  need(Array.isArray(e.explanation) && e.explanation.length, 'explanation: at least one step');
  for (const p of PHASES) need(e.timing?.[p] >= 0, `timing.${p} (seconds) is required`);
  need(e.timing?.think >= 5, 'timing.think: viewers need at least 5 s');
  need(e.cast?.members?.length >= 1 && e.cast.members.length <= 2, 'cast.members: one or two idols');
  for (const m of e.cast?.members || []) need(PERSONA[m.id], `cast: no acting personality for "${m.id}"`);
  need(e.verify, 'verify: name of the executable check (quiz/verify/<name>.mjs)');
  return err;
}

// "think+2.5" -> absolute seconds; plain numbers pass through
export function timeOf(at, phases) {
  if (typeof at === 'number') return at;
  const m = String(at).match(/^([a-z]+)(?:([+-])([\d.]+))?$/), p = m && phases[m[1]];
  if (!p) throw new Error(`quiz: bad time "${at}" (use e.g. "think+2.5")`);
  return p[0] + (m[3] ? (m[2] === '-' ? -1 : 1) * +m[3] : 0);
}

export function compile(e) {
  if (e.format === 'speed') return compileSpeed(e, finishClips);
  const err = validate(e); if (err.length) throw new Error(`episode ${e.id || '?'}:\n  ` + err.join('\n  '));
  const phases = {}; let t = 0;
  for (const p of PHASES) { phases[p] = [r3(t), r3(t + e.timing[p])]; t += e.timing[p]; }
  const T = (a) => r3(timeOf(a, phases));
  const ids = e.cast.members.map((m) => m.id), clips = Object.fromEntries(ids.map((m) => [m, []]));
  for (const d of e.direction || []) {
    const t0 = T(d.at);
    if (d.pair) {
      const S = PAIRS[d.pair]; if (!S) throw new Error(`quiz: unknown pair scene "${d.pair}"`);
      for (const [dt, role, r, o] of S.beats) { const who = d[role]; if (!clips[who]) throw new Error(`quiz: pair ${d.pair}: role ${role} -> "${who}" is not in the cast`); clips[who].push({ t0: r3(t0 + dt * (d.stretch || 1)), r, ...(o || {}), k: (o?.k ?? 1) * (d.k ?? 1) }); }
    } else { if (!clips[d.who]) throw new Error(`quiz: "${d.who}" is not in the cast`); clips[d.who].push({ t0, r: d.r, variant: d.variant, k: d.k ?? 1, gaze: d.gaze }); }
  }
  const duration = r3(t);
  for (const m of ids) clips[m] = finishClips(m, clips[m], duration);
  const lines = (e.lines || []).map((l) => ({ ...l, t0: T(l.at), t1: r3(T(l.at) + (l.dur || Math.max(1.6, 0.9 + l.text.length * 0.055))) })).sort((a, b) => a.t0 - b.t0);
  for (let i = 1; i < lines.length; i++) if (lines[i].t0 < lines[i - 1].t1) lines[i - 1].t1 = lines[i].t0;
  const picks = (e.picks || []).map((p) => ({ ...p, t0: T(p.at) }));
  for (const p of picks) if (!e.options.some((o) => o.id === p.option)) throw new Error(`quiz: pick "${p.option}" is not an option`);
  let x = phases.explain[0]; const total = e.explanation.reduce((s, q) => s + (q.weight || 1), 0);
  const steps = e.explanation.map((q) => { const t0 = x; x += (e.timing.explain * (q.weight || 1)) / total; return { ...q, t0: r3(t0), t1: r3(x) }; });
  return { spec: e, phases, duration, clips, lines, picks, steps };
}

// sort, fill variants by rotating through the member's own pool, and enforce clip spacing
export function finishClips(member, list, duration) {
  const out = list.slice().sort((a, b) => a.t0 - b.t0), used = {};
  if (!out.length || out[0].t0 > 0.05) out.unshift({ t0: 0, r: 'looking_at_question', k: 1 });
  out[0].t0 = 0;
  out.forEach((c, i) => {
    const P = PRESETS[c.r]; if (!P) throw new Error(`quiz: unknown reaction "${c.r}"`);
    const pool = PERSONA[member].pool[c.r] || Object.keys(P.variants);
    if (!c.variant) { const n = used[c.r] || 0; c.variant = pool[n % pool.length]; used[c.r] = n + 1; }
    if (!P.variants[c.variant]) throw new Error(`quiz: ${c.r} has no variant "${c.variant}"`);
    c.k = c.k ?? 1; const next = out[i + 1]?.t0 ?? duration; c.dur = r3(next - c.t0);
    if (i < out.length - 1 && c.dur < MIN_CLIP) throw new Error(`quiz: ${member} ${c.r} at ${c.t0}s lasts ${c.dur}s; reactions need at least ${MIN_CLIP}s`);
  });
  return out;
}
