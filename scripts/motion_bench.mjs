#!/usr/bin/env node
// idol-motion regression benchmark: broken cases + positive controls on every benchmark scene (all four approved
// members, several wardrobes), run twice to check determinism. Deterministic, local, no LLM / paid APIs.
//   node scripts/motion_bench.mjs [--songs 92-...,93-...] [--out output/motion_bench]
// Writes <out>/results.json and <out>/summary.md; prints one line per scene plus totals.
import fs from 'fs';
import path from 'path';
import http from 'http';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import { glArgs } from './gl_flags.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(ROOT, 'src/web/package.json'));
const puppeteer = require('puppeteer');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]] : a), []));
const songs = args.songs ? args.songs.split(',') : fs.readdirSync(path.join(ROOT, 'songs')).filter((s) => /^9\d-motion-bench-/.test(s)).sort();
const out = args.out || path.join(ROOT, 'output', 'motion_bench');
fs.mkdirSync(out, { recursive: true });

const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', ...glArgs()] });
const all = [];
try {
  for (const song of songs) {
    const runs = [];
    for (let rep = 0; rep < 2; rep++) { // fresh page per run: determinism across loads, not just within one
      const page = await browser.newPage();
      page.on('pageerror', (e) => console.error('[pageerror]', song, e.message));
      await page.goto(`http://127.0.0.1:${server.address().port}/src/web/index.html`, { waitUntil: 'load' });
      await page.evaluate((cfg) => window.STEM.init(cfg), { song, width: 320, height: 180, noHud: true, quality: 'legacy', motionFix: true, fps: 30 });
      await page.evaluate(() => window.STEM.frame(1.0, { warm: true }));
      const T = Date.now();
      const res = await page.evaluate(() => window.STEM.motionBench({ t: 1.0 }));
      runs.push({ res, ms: Date.now() - T });
      await page.close();
    }
    const strip = (r) => r.map(({ ms, ...x }) => x);
    const h = runs.map((r) => crypto.createHash('sha256').update(JSON.stringify(strip(r.res))).digest('hex').slice(0, 12));
    const cast = JSON.parse(fs.readFileSync(path.join(ROOT, 'songs', song, 'cast.json'), 'utf8'));
    const entry = { song, members: cast.members, wardrobe: cast.wardrobe.default, deterministic: h[0] === h[1], hashes: h, results: runs[0].res, benchMs: runs[0].ms };
    all.push(entry);
    const br = entry.results.filter((r) => r.kind === 'broken' && !r.skipped), ct = entry.results.filter((r) => r.kind === 'control' && !r.skipped);
    console.log(`${song}: recall ${br.filter((r) => r.detected).length}/${br.length}, control false-positive blocks ${ct.filter((r) => r.falsePositiveBlocks).length}/${ct.length}, deterministic ${entry.deterministic}, ${entry.benchMs} ms`);
  }
} finally { await browser.close(); server.close(); }

// ---------- aggregate ----------
const B = all.flatMap((e) => e.results.filter((r) => r.kind === 'broken' && !r.skipped).map((r) => ({ ...r, song: e.song })));
// static controls are valid by construction: any blocking result is a detector false positive. Pipeline controls are
// interaction-library outputs after correction: blocking results there are residual motion defects, reported apart.
const Call = all.flatMap((e) => e.results.filter((r) => r.kind === 'control' && !r.skipped).map((r) => ({ ...r, song: e.song })));
const C = Call.filter((r) => !r.afterCorrection), Pc = Call.filter((r) => r.afterCorrection);
const byCase = {};
for (const r of B) { const c = byCase[r.name] || (byCase[r.name] = { n: 0, detected: 0, block: 0, worst: [], afterBlocking: [], afterWorst: [] }); c.n++; c.detected += r.detected; c.block += r.severity === 'block'; c.worst.push(r.worst); if (r.after) { c.afterBlocking.push(r.after.blocking); c.afterWorst.push(r.after.worst); } }
const byCtl = {};
for (const r of Call) { const c = byCtl[r.name] || (byCtl[r.name] = { n: 0, fpScenes: 0, types: new Set(), warnings: 0 }); c.n++; c.fpScenes += r.falsePositiveBlocks > 0; r.blockTypes.forEach((t) => c.types.add(t)); c.warnings += r.warnings; }
const totals = {
  recall: +(B.filter((r) => r.detected).length / Math.max(1, B.length)).toFixed(3), brokenCases: B.length,
  blockingRecall: +(B.filter((r) => r.severity === 'block').length / Math.max(1, B.length)).toFixed(3),
  controlFalsePositiveRate: +(C.filter((r) => r.falsePositiveBlocks > 0).length / Math.max(1, C.length)).toFixed(3), controls: C.length,
  primitiveResidualRate: +(Pc.filter((r) => r.falsePositiveBlocks > 0).length / Math.max(1, Pc.length)).toFixed(3), primitiveRuns: Pc.length,
  deterministic: all.every((e) => e.deterministic), meanCaseMs: +(B.concat(C).reduce((s, r) => s + r.ms, 0) / Math.max(1, B.length + C.length)).toFixed(2),
};
fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify({ when: new Date().toISOString(), totals, scenes: all }, null, 1));
const md = ['# idol-motion regression benchmark', '', `Scenes: ${all.map((e) => `${e.song} (${e.members.join('+')}: ${Object.values(e.wardrobe).join('/')})`).join(', ')}`, '',
  `**Recall (any severity): ${totals.recall}** over ${totals.brokenCases} broken cases; blocking recall ${totals.blockingRecall}; detector false-positive rate ${totals.controlFalsePositiveRate} over ${totals.controls} static valid poses; interaction-primitive outputs with residual blocking defects after correction: ${totals.primitiveResidualRate} of ${totals.primitiveRuns}; deterministic: ${totals.deterministic}; mean ${totals.meanCaseMs} ms per case (single static check, page-side).`, '',
  '| broken case | detected | blocking | worst (m or deg) | after correction: blocking / worst |', '|---|---|---|---|---|',
  ...Object.entries(byCase).map(([k, c]) => `| ${k} | ${c.detected}/${c.n} | ${c.block}/${c.n} | ${Math.min(...c.worst)}–${Math.max(...c.worst)} | ${c.afterBlocking.length ? `${c.afterBlocking.reduce((a, b) => a + b, 0)} / ${Math.max(...c.afterWorst)}` : 'no automatic correction (authoring error: reported)'} |`),
  '', '| control (static = valid pose; *Primitive = library output after correction) | scenes with a blocking result | types | warnings |', '|---|---|---|---|',
  ...Object.entries(byCtl).map(([k, c]) => `| ${k} | ${c.fpScenes}/${c.n} | ${[...c.types].join(', ') || '-'} | ${c.warnings} |`), ''];
fs.writeFileSync(path.join(out, 'summary.md'), md.join('\n'));
console.log(`TOTAL recall ${totals.recall} (blocking ${totals.blockingRecall}), detector FP rate ${totals.controlFalsePositiveRate}, primitive residual ${totals.primitiveResidualRate}, deterministic ${totals.deterministic}; ${path.relative(ROOT, out)}/summary.md`);
