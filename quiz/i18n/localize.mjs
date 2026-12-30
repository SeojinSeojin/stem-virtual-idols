// "<episode>-ko" = the English episode with its words replaced by quiz/i18n/ko/<episode>.json. Puzzle numbers, answer, timing and acting
// come from the one original, so the same executable check proves both and a language can never drift from the other.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { isSpeed, loadSpeed, speedIds } from '../speed/bank.mjs';
const DIR = path.dirname(fileURLToPath(import.meta.url)), read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
export const LANGS = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
export const localized = (lang) => fs.readdirSync(path.join(DIR, lang)).map((f) => f.slice(0, -5) + '-' + lang).sort();
export const speedAll = () => [...speedIds(), ...LANGS.flatMap((l) => speedIds().map((i) => `${i}-${l}`))]; // speed questions carry their translations in the bank
export function loadEpisode(id) {
  const lang = LANGS.find((l) => id.endsWith('-' + l)), base = lang ? id.slice(0, -lang.length - 1) : id;
  if (isSpeed(base)) { const s = loadSpeed(base, lang); if (lang) { s.id = id; s.lang = lang; s.L = read(path.join(DIR, lang + '.json')).strings; } return s; }
  const e = read(path.join(DIR, '../episodes', base + '.json')); if (!lang) return e;
  const w = read(path.join(DIR, lang, base + '.json')), same = (a, b, what) => { if (a !== b) throw new Error(`${id}: ${what}: ${b} translated, ${a} needed`); };
  same(e.lines.length, w.lines.length, 'lines'); same(e.explanation.length, w.explanation.length, 'explanation'); same(!!e.question.sub, !!w.question.sub, 'question.sub'); same(!!e.visual.note, !!w.note, 'note');
  const need = (o, k) => { if (!o?.[k]) throw new Error(`${id}: no translation for "${k}"`); return o[k]; };
  e.id = id; e.lang = lang; e.L = read(path.join(DIR, lang + '.json')).strings; e.question = w.question; e.concept = w.concept; if (w.note) e.visual.note = w.note;
  e.options.forEach((o) => { o.label = need(w.options, o.id); }); e.explanation.forEach((s, i) => { s.text = w.explanation[i]; });
  e.lines.forEach((l, i) => { l.dur = l.dur || Math.max(1.6, 0.9 + l.text.length * 0.055); l.text = w.lines[i]; }); // captions stay up as long as the original
  if (e.puzzle.tasks) e.puzzle.tasks.forEach((q) => { [q.name, q.short] = need(w.tasks, q.id); });
  return e;
}
