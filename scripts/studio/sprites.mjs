#!/usr/bin/env node
// Renders the transparent character stills on the CPU (SwiftShader). Resumable: finished files with a matching key are skipped.
//   node scripts/studio/sprites.mjs [--member seol] [--outfit academy] [--pose thinking,shy] [--jobs 4] [--force]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
import { POSES, WARDROBE, SETS, VIEWS, FACES, SIZE } from '../../studio/sprites.mjs';
import { PERSONA } from '../../src/web/src/quiz/persona.js'; import { PRESETS } from '../../src/web/src/quiz/presets.js';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), require = createRequire(path.join(ROOT, 'src/web/package.json')), DIR = path.join(ROOT, 'assets/generated/studio');
const args = {}; { const r = process.argv.slice(2); for (let i = 0; i < r.length; i++) if (r[i].startsWith('--')) args[r[i].slice(2)] = r[i + 1] && !r[i + 1].startsWith('--') ? r[++i] : true; }
const pick = (k, all) => (args[k] ? String(args[k]).split(',') : all);
{ const r = await require('esbuild').build({ entryPoints: [path.join(ROOT, 'src/web/src/studio/sprites.js')], bundle: true, outfile: path.join(ROOT, 'src/web/dist/sprites.js'), format: 'iife', target: 'es2022', logLevel: 'warning', nodePaths: [path.join(ROOT, 'src/web/node_modules')] }); }
const html = fs.readFileSync(path.join(ROOT, 'src/web/quiz.html'), 'utf8').replace('dist/quiz.js', 'dist/sprites.js');
const server = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/sprites') { s.writeHead(200, { 'content-type': 'text/html' }); return s.end(html); } const f = path.join(ROOT, u); if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.json': 'application/json' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));

const variant = (m, p) => { const P = POSES[p], pool = PERSONA[m].pool[P.r] || Object.keys(PRESETS[P.r].variants); return P.by?.[m] || pool[P.v % pool.length]; };
const jobs = []; for (const m of pick('member', Object.keys(WARDROBE.academy))) for (const o of pick('outfit', Object.keys(WARDROBE))) { const poses = pick('pose', SETS[o]).filter((p) => SETS[o].includes(p)); jobs.push({ m, o, poses }); }
const key = (m, o, p) => crypto.createHash('sha256').update(JSON.stringify([m, WARDROBE[o][m], POSES[p].r, variant(m, p), POSES[p].t, POSES[p].gaze, VIEWS, SIZE, FACES.includes(p), 3])).digest('hex').slice(0, 12);
const done = (m, o, p) => !args.force && fs.existsSync(path.join(DIR, m, o, p + '.key')) && fs.readFileSync(path.join(DIR, m, o, p + '.key'), 'utf8') === key(m, o, p);
const t0 = Date.now(); let n = 0;
await Promise.all(Array.from({ length: Math.min(+(args.jobs || 4), jobs.length) }, async () => {
  for (let J; (J = jobs.shift());) {
    const { m, o } = J, todo = J.poses.filter((p) => !done(m, o, p)); if (!todo.length) continue;
    const b = await require('puppeteer').launch({ headless: 'new', protocolTimeout: 0, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await b.newPage();
    page.on('pageerror', (e) => console.error('[page]', e.message)); await page.goto(`http://127.0.0.1:${server.address().port}/sprites`, { timeout: 0 });
    await page.evaluate((c) => window.QUIZ.init(c), { fps: 30, width: SIZE[0], height: SIZE[1], msaa: 0, lab: { members: [{ id: m, outfit: WARDROBE[o][m] }], clips: { [m]: [{ at: 0, r: 'neutral' }] }, duration: 6 } });
    if (args.materials) console.log(m, o, await page.evaluate(() => window.materials()));
    for (const p of todo) {
      const P = POSES[p], views = Object.entries(VIEWS).filter(([v]) => v === 'bust' || (FACES.includes(p) && (o !== 'street' || ['bomi', 'haeon'].includes(m)))).map(([name, v]) => ({ name, ...v }));
      const r = await page.evaluate((x) => window.sprite(x), { member: m, preset: P.r, variant: variant(m, p), t: P.t, gaze: P.gaze, views, states: ['open', 'blink', 'talk'] });
      const d = path.join(DIR, m, o); fs.mkdirSync(d, { recursive: true });
      for (const [k, u] of Object.entries(r)) { const f = path.join(d, `${p}.${k}`); fs.writeFileSync(f + '.png', Buffer.from(u.split(',')[1], 'base64')); const c = spawnSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]+".png").save(sys.argv[1]+".part","WEBP",quality=95,method=4)', f]); if (c.status) throw new Error(c.stderr.toString()); fs.renameSync(f + '.part', f + '.webp'); fs.rmSync(f + '.png'); }
      fs.writeFileSync(path.join(d, p + '.key'), key(m, o, p)); n++; console.log(`${m} ${o} ${p} (${n} done, ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    }
    await b.close();
  }
}));
server.close(); console.log(`${n} poses in ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(0);
