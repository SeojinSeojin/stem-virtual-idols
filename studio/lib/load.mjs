// Episode files -> checked, compiled episodes. One YAML file per episode in studio/episodes/<format>/.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'); export const require = createRequire(path.join(ROOT, 'src/web/package.json')); const yaml = require('js-yaml');
import { FORMATS } from '../formats/index.js'; import { BED_NAMES } from './beds.mjs';
export const EP = path.join(ROOT, 'studio/episodes'), OUT = path.join(ROOT, 'output/studio'), SPR = path.join(ROOT, 'assets/generated/studio');
export const sha = (x) => crypto.createHash('sha256').update(x).digest('hex');
export const files = () => Object.keys(FORMATS).flatMap((f) => (fs.existsSync(path.join(EP, f)) ? fs.readdirSync(path.join(EP, f)).filter((x) => x.endsWith('.yaml')).sort().map((x) => path.join(EP, f, x)) : []));
export const parse = (f) => ({ ...yaml.load(fs.readFileSync(f, 'utf8')), file: path.relative(ROOT, f) });
const MEMBERS = ['seol', 'bomi', 'haeon', 'yul'], TEACH = ['mystery', 'code', 'science', 'observe', 'versus'];
export function problems(e) {
  const er = [], need = (c, m) => c || er.push(m);
  need(/^[a-z]+-\d{3}-[a-z0-9-]+$/.test(e.id || ''), 'id must look like chat-001-short-name'); need(path.basename(e.file, '.yaml') === e.id, 'file name and id differ'); need(FORMATS[e.format], `unknown format "${e.format}"`); need(e.title, 'title missing');
  need(e.meta?.title && e.meta.title.length <= 100, 'meta.title missing or longer than 100 characters'); need(e.meta?.description, 'meta.description missing'); need(e.meta?.tags?.length >= 3, 'meta.tags: at least 3'); need(e.meta?.hook, 'meta.hook missing (the opening idea, for the experiment log)');
  need(e.music === 'none' || e.music === 'prism' || BED_NAMES.includes(e.music), `music "${e.music}"; choose none, prism, ${BED_NAMES.join(', ')}`); if (['science'].includes(e.format)) need(e.sources?.length, 'educational claims need sources');
  if (er.length || !FORMATS[e.format]) return er; try { er.push(...FORMATS[e.format].validate(e)); } catch (x) { er.push(x.message); } return er;
}
export function compile(e) { const c = FORMATS[e.format].compile(e); c.spec = e; c.sprites = [...new Set(c.sprites)].sort(); c.cues.sort((a, b) => a.t - b.t); return c; }
export const missing = (c) => c.sprites.filter((s) => !fs.existsSync(path.join(SPR, s + '.open.webp')));
export const cast = (c) => MEMBERS.filter((m) => c.sprites.some((s) => s.startsWith(m + '/')));
export function find(ids) { const all = files().map(parse); if (!ids.length) return all; return ids.flatMap((i) => { const r = all.filter((e) => e.id === i || e.format === i || e.id.startsWith(i + '-')); if (!r.length) throw new Error(`no episode "${i}"`); return r; }); }
