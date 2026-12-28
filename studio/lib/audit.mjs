// Judges the text records of the engine's layout audit. These checks are exact for the drawn text; they say nothing about pictures.
import { chars } from './time.mjs'; import { W } from '../engine/core.js';
export const SAFE = { x0: 34, x1: 1046, y0: 96, y1: 1600 }, MIN = 30, BODY = 40;
export function judge(c, frames) {
  const E = new Set(), Wn = new Set(), life = new Map(); let min = 999;
  for (const [t, rec] of frames) for (const r of rec) {
    if (r.role === 'mark') continue; if (r.role === 'answer') { const next = c.answers.filter((a) => a.t <= t + 1e-6).length; if (!next || (r.round !== undefined && t < c.answers[r.round].t - 1e-6)) E.add(`answer visible at ${t} s, before the reveal`); }
    if (!r.s || r.size === 99) continue; const deco = r.role === 'deco'; 
    if (r.over) E.add(`text does not fit its box: "${r.s.slice(0, 30)}"`);
    const k = r.s + (deco ? '\u0000' : ''), L = life.get(k) || { t0: t, n: 0, bad: 0, role: r.role, ok: 0, big: 0, sizes: [] }; L.n++; L.big = Math.max(L.big, r.size); L.sizes.push(r.size); L.deco = deco; if (r.x0 < SAFE.x0 - 1 || r.x1 > SAFE.x1 + 1 || r.y0 < SAFE.y0 - 12 || r.y1 > SAFE.y1 + 4) L.bad++; else L.ok++; life.set(k, L);
  }
  // a text is judged at its settled size; frames where it is still popping in do not count as reading time. 'count' = a running number
  for (const [s0, L] of life) { const s = s0.replace('\u0000', ''); min = Math.min(min, L.big); if (L.big < (L.deco ? 24 : MIN)) E.add(`${L.big.toFixed(0)} px is too small: "${s.slice(0, 30)}"`); else if (L.big < BODY && !L.deco) Wn.add(`${L.big.toFixed(0)} px is small: "${s.slice(0, 30)}"`);
    if (['deco', 'draft', 'count'].includes(L.role)) continue; const on = L.sizes.filter((x) => x > L.big * 0.85).length * 0.1, need = Math.min(3.2, 0.3 + chars(s) / 16); if (on + 0.11 < need) E.add(`"${s.slice(0, 30)}" is on screen for ${on.toFixed(1)} s, needs ${need.toFixed(1)} s`); if (L.bad > 4 && L.ok * 0.1 < need * 0.8) E.add(`outside the safe area: "${s.slice(0, 30)}"`); }
  for (const [i, a] of c.answers.entries()) if (!frames.some(([t, rec]) => t >= a.t && t < a.t + 0.45 && rec.some((r) => r.role === 'answer'))) E.add(`reveal ${i + 1} at ${a.t} s shows no answer`);
  return { errors: [...E], warnings: [...Wn], minSize: Math.round(min), texts: life.size };
}
