#!/usr/bin/env node
// Render character preview stills with headless GPU Chrome.
// Usage: node scripts/character_preview.mjs shots.json outdir [--w 1024 --h 1024]
//   shots.json: [{ "name": "hana_front", "w":..,"h":.., "bg": "#..", "chars": [{ "url": "/assets/...vrm", "x":0, "yaw":0, "pose":"stand", "expr": {"happy":1} }],
//                  "cam": { "target": "face|bust|full|pair", "yaw": 0, "pitch": 2, "zoom": 1 } }]
// Paths in url are served from the repo root, or from absolute filesystem paths prefixed with /@fs/.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const puppeteer = require(path.join(ROOT, 'src/web/node_modules/puppeteer'));
const { glArgs } = await import('./gl_flags.mjs');
const [shotsFile, outDir] = process.argv.slice(2);
const args = Object.fromEntries(process.argv.slice(4).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), []));
const W = +(args.w || 1024), H = +(args.h || 1024);
const shots = JSON.parse(fs.readFileSync(shotsFile, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const p = u.startsWith('/@fs/') ? u.slice(4) : path.join(ROOT, u);
  if ((!u.startsWith('/@fs/') && !p.startsWith(ROOT)) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', ...glArgs()], protocolTimeout: 0 });
const page = await browser.newPage();
page.on('console', (m) => console.log('[page]', m.text()));
page.on('pageerror', (e) => console.error('[pageerror]', e.message));
let cur = null;
for (const s of shots) {
  const w = s.w || W, h = s.h || H, key = `${w}x${h}${s.bg || ''}`;
  if (cur !== key) {
    await page.setViewport({ width: w, height: h });
    await page.goto(`http://127.0.0.1:${server.address().port}/src/web/studio.html`, { waitUntil: 'load' });
    const info = await page.evaluate((o) => window.STUDIO.init(o), { w, h, bg: s.bg });
    if (!cur) console.log('studio:', JSON.stringify(info));
    cur = key;
  }
  const url = await page.evaluate((s) => window.STUDIO.scene(s), s);
  const f = path.join(outDir, `${s.name}.png`);
  fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
  console.log('wrote', f);
}
await browser.close(); server.close();
