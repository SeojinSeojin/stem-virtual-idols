// Seeded puzzle generators and independent checks. make(type, options) -> puzzle; check(puzzle) -> list of problems (empty = exactly one answer).
import { rng } from '../engine/core.js'; import { ICON } from '../engine/icons.js';
const IDS = Object.keys(ICON), COL = ['red', 'blue', 'green', 'gold']; const shuffle = (R, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const G = {
  diff({ seed, cols = 5, rows = 3, changes = 3 }) {
    const R = rng(seed), n = cols * rows, a = Array.from({ length: n }, (_, i) => ({ id: shuffle(R, IDS)[0], c: COL[Math.floor(R() * 4)], r: 0 })), b = a.map((x) => ({ ...x })), at = []; while (at.length < changes) { const i = Math.floor(R() * n); if (at.every((j) => Math.abs((j % cols) - (i % cols)) + Math.abs(Math.floor(j / cols) - Math.floor(i / cols)) > 1)) at.push(i); }
    at.forEach((i, k) => { const kind = ['color', 'turn', 'swap'][k % 3], x = b[i]; if (kind === 'color') x.c = COL[(COL.indexOf(x.c) + 1 + Math.floor(R() * 3)) % 4]; else if (kind === 'turn') { if (!ICON[x.id].turn) a[i].id = x.id = 'cup'; x.r = 1; } else x.id = IDS[(IDS.indexOf(x.id) + 1 + Math.floor(R() * (IDS.length - 1))) % IDS.length]; }); return { cols, rows, a, b, at: at.sort((p, q) => p - q) };
  },
  missing({ seed, n = 6 }) { const R = rng(seed), ids = shuffle(R, IDS).slice(0, n), items = ids.map((id) => ({ id, c: COL[Math.floor(R() * 4)] })), gone = Math.floor(R() * n), after = shuffle(R, items.filter((_, i) => i !== gone)), decoys = shuffle(R, IDS.filter((x) => !ids.includes(x))).slice(0, 2).map((id) => ({ id, c: COL[Math.floor(R() * 4)] })); /* decoys were never shown: only memory helps */ const options = shuffle(R, [items[gone], ...decoys]); return { items, after, options, answer: options.indexOf(items[gone]) }; },
  sequence({ seed, n = 4, ask }) { const R = rng(seed), items = shuffle(R, IDS).slice(0, n).map((id) => ({ id, c: COL[Math.floor(R() * 4)] })), k = ask ? ask - 1 : Math.floor(R() * n), options = shuffle(R, [items[k], ...shuffle(R, items.filter((_, i) => i !== k)).slice(0, 2)]); return { items, ask: k, options, answer: options.indexOf(items[k]) }; },
  // 3x3: every row and column holds each shape once and each colour once; the size grows from left to right
  pattern({ seed }) { const R = rng(seed), S = shuffle(R, IDS).slice(0, 3), C = shuffle(R, COL).slice(0, 3), cell = (r, c) => ({ id: S[(r + c) % 3], c: C[(2 * r + c) % 3], n: c + 1 }), grid = Array.from({ length: 9 }, (_, i) => cell(Math.floor(i / 3), i % 3)), hole = 8, right = grid[hole], alt = [{ ...right, c: C.find((x) => x !== right.c) }, { ...right, id: S.find((x) => x !== right.id) }, { ...right, n: 2 }], options = shuffle(R, [right, ...alt]); return { grid, hole, options, answer: options.indexOf(right), S, C }; },
  silhouette({ target, options }) { return { target, options, answer: options.findIndex((o) => o.who === target.who && o.pose === target.pose) }; },
};
export const make = (type, o) => { if (!G[type]) throw new Error(`unknown puzzle "${type}"`); return G[type](o); };
const same = (x, y) => x.id === y.id && x.c === y.c && (x.r || 0) === (y.r || 0) && (x.n || 0) === (y.n || 0);
export function check(type, z) {
  const er = [], one = (list, m) => { if (list.length !== 1) er.push(`${m}: ${list.length} options fit`); else if (list[0] !== z.answer) er.push(`${m}: stored answer is wrong`); };
  if (type === 'diff') { const d = z.a.flatMap((x, i) => (same(x, z.b[i]) ? [] : [i])); if (d.join() !== z.at.join()) er.push(`differences ${d} but marked ${z.at}`); if (d.some((i) => z.b[i].r && !ICON[z.b[i].id].turn)) er.push('a turned object looks the same'); }
  if (type === 'missing') { one(z.options.flatMap((o, i) => (z.items.some((a) => a.id === o.id && a.c === o.c) ? [i] : [])), 'missing object'); if (z.options.some((o) => z.after.some((a) => a.id === o.id))) er.push('an option is still on the table, so elimination solves it'); if (z.items.length !== z.after.length + 1) er.push('more than one object is gone'); }
  if (type === 'sequence') { if (new Set(z.items.map((i) => i.id)).size !== z.items.length) er.push('an object appears twice'); one(z.options.flatMap((o, i) => (o.id === z.items[z.ask].id ? [i] : [])), 'place in sequence'); }
  if (type === 'pattern') { const fits = (o) => { const g = z.grid.slice(); g[z.hole] = o; for (let i = 0; i < 3; i++) for (const k of ['id', 'c']) if (new Set([0, 1, 2].map((j) => g[3 * i + j][k])).size < 3 || new Set([0, 1, 2].map((j) => g[3 * j + i][k])).size < 3) return false; return [0, 1, 2].every((c) => new Set([0, 1, 2].map((r) => g[3 * r + c].n)).size === 1); }; one(z.options.flatMap((o, i) => (fits(o) ? [i] : [])), 'pattern'); }
  if (type === 'silhouette') { if (z.answer < 0) er.push('the target is not among the options'); if (new Set(z.options.map((o) => o.who + o.pose)).size !== z.options.length) er.push('repeated option'); }
  return er;
}
