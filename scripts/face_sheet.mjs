#!/usr/bin/env node
// QA: render every named face (FACES in src/web/src/face.js) as close-up stills for both members, then a
// labelled contact sheet.  node scripts/face_sheet.mjs --t 137.9 --out output/01-backpropagation/qa/faces_v6.jpg
//   [--faces soft,shy,...] [--anim 1 (also render a 0.5 s blink/transition strip)]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const puppeteer = require(path.join(ROOT, 'src/web/node_modules/puppeteer'));
const { glArgs } = await import('./gl_flags.mjs');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]] : a), []));
const song = args.song || '01-backpropagation', T = +(args.t || 137.9);
const out = args.out || path.join(ROOT, 'output', song, 'qa', 'faces_v6.jpg');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.otf': 'font/otf' };
const server = http.createServer((req, res) => { const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', ...glArgs()], protocolTimeout: 0 });
const page = await browser.newPage(); await page.setViewport({ width: 640, height: 640 });
page.on('pageerror', (e) => console.error('[pageerror]', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/src/web/index.html`);
await page.evaluate((song) => window.STEM.init({ song, width: 480, height: 480, faceOverride: {}, noHud: true }), song);
const faces = args.faces ? String(args.faces).split(',') : await page.evaluate(() => Object.keys(window.STEM.FACES));
const tmp = fs.mkdtempSync(path.join(path.dirname(out), 'fs_')); const files = [];
for (const who of (args.who || 'hana,shino').split(',')) {
  for (const f of faces) {
    await page.evaluate(async (who, f, T) => {
      const S = window.STEM.S; S.cfg.faceOverride = { [who]: f }; S.cfg.camOverride = { target: `${who}:face`, az: 10, el: 2, dist: 0.62, fov: 28 };
      for (let i = 12; i >= 1; i--) await window.STEM.frame(T - i / 30, { warm: true });
      await window.STEM.frame(T);
    }, who, f, T);
    const url = await page.evaluate(() => window.STEM.snapshot());
    const fn = path.join(tmp, `${who}_${f}.jpg`); fs.writeFileSync(fn, Buffer.from(url.split(',')[1], 'base64')); files.push([fn, `${who} ${f}`]);
  }
}
execFileSync('montage', [...files.flatMap(([f, l]) => ['-label', l, f]), '-tile', `${faces.length > 10 ? 10 : faces.length}x`, '-geometry', '240x240+2+2', '-pointsize', '14', out]);
console.log('wrote', out); await browser.close(); server.close();
