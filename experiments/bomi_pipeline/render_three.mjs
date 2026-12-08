#!/usr/bin/env node
// BOMI pipeline comparison, Three.js side.
//   node experiments/bomi_pipeline/render_three.mjs --variant A|B --out <dir> [--bake <bake.json>] [--noClip] [--noStills] [--spec <spec.json>] [--vrm /url] [--look A|B]
// Renders the three portrait stills and the 5 s clip from experiments/bomi_pipeline/spec.json with headless GPU
// Chrome (same flags as scripts/render.mjs). --bake also writes the per-frame bones/morphs/cameras that the
// Blender variants replay, so every variant shows the identical pose, expression, hair motion and framing.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const WEB = path.join(ROOT, 'src/web');
const puppeteer = require(path.join(WEB, 'node_modules/puppeteer'));
const esbuild = require(path.join(WEB, 'node_modules/esbuild'));
const { glArgs } = await import(path.join(ROOT, 'scripts/gl_flags.mjs'));

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]] : a), []));
const variant = args.variant || 'A';
const out = path.resolve(args.out || path.join(ROOT, 'output/experiments/bomi_pipeline_comparison', variant));
const specPath = args.spec ? path.resolve(args.spec) : path.join(HERE, 'spec.json');
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
if (args.vrm) spec.vrm = args.vrm; // e.g. the variant D upgraded VRM (served from the repo root)
if (args.look) spec.look = args.look;
fs.mkdirSync(out, { recursive: true });
const timing = {};
const tic = () => process.hrtime.bigint(), toc = (t) => Number(process.hrtime.bigint() - t) / 1e9;

// bundle the lab against the production modules (three 0.170.0, three-vrm 3.3.3 from src/web)
const dist = path.join(HERE, 'dist'); fs.mkdirSync(dist, { recursive: true });
await esbuild.build({ entryPoints: [path.join(HERE, 'lab/lab.js')], bundle: true, outfile: path.join(dist, 'lab.js'), format: 'iife', target: 'es2022', logLevel: 'warning', nodePaths: [path.join(WEB, 'node_modules')] });
fs.writeFileSync(path.join(dist, 'lab.html'), '<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#000}canvas{display:block}</style></head><body><script src="lab.js"></script></body></html>');

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const p = path.join(ROOT, u);
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', ...glArgs(), '--disable-background-timer-throttling', '--disable-renderer-backgrounding'], protocolTimeout: 0 });
const page = await browser.newPage();
page.on('console', (m) => { const s = m.text(); if (!/GPU stall|THREE.WebGLRenderer: Context/.test(s)) console.log('[page]', s); });
page.on('pageerror', (e) => console.error('[pageerror]', e.message));
const W = spec.stills.w, H = spec.stills.h;
await page.setViewport({ width: W, height: H });
let t = tic();
await page.goto(`http://127.0.0.1:${server.address().port}/experiments/bomi_pipeline/dist/lab.html`, { waitUntil: 'load' });
const info = await page.evaluate((o) => window.LAB.init(o), { w: W, h: H, variant: args.look || variant, spec });
timing.load_s = toc(t);
console.log(`variant ${variant}:`, JSON.stringify(info));

const png = (d, f) => fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64'));
const bake = args.bake ? { spec: path.relative(ROOT, specPath), fps: spec.fps, stills: [], clip: [] } : null;
if (bake) Object.assign(bake, await page.evaluate((u) => window.LAB.rest(u), spec.vrm));

if (!args.noStills) {
  t = tic();
  for (let i = 0; i < spec.stills.shots.length; i++) {
    const r = await page.evaluate((i, b) => window.LAB.still(i, { image: true, bake: b }), i, !!bake);
    const name = spec.stills.shots[i].name;
    png(r.image, path.join(out, `${name}.png`));
    if (bake) bake.stills.push({ name, ...r.bake });
    console.log('wrote', name);
  }
  timing.stills_s = toc(t);
}

if (!args.noClip) {
  const fps = spec.fps;
  const mp4 = path.join(out, 'motion.mp4');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((r) => ff.on('close', r));
  const sheet = path.join(out, 'frames'); fs.mkdirSync(sheet, { recursive: true });
  let n = 0;
  await page.exposeFunction('__labFrame', async (i, f) => {
    if (f.image) {
      const buf = Buffer.from(f.image.split(',')[1], 'base64');
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (n % 15 === 0) fs.writeFileSync(path.join(sheet, `f${String(n).padStart(3, '0')}.png`), buf); // 2 fps review strip
    }
    if (bake && f.bake) bake.clip.push(f.bake);
    n++;
  });
  t = tic();
  const meta = await page.evaluate(() => window.LAB.clipBegin());
  await page.evaluate((b) => window.LAB.clipAll({ image: true, bake: b }), !!bake);
  ff.stdin.end(); await done;
  timing.clip_s = toc(t); timing.clip_frames = n; timing.clip_fps = n / timing.clip_s;
  console.log(`clip: ${n}/${meta.frames} frames -> ${mp4}`);
}

if (bake) { fs.writeFileSync(path.resolve(args.bake), JSON.stringify(bake)); console.log('bake ->', args.bake); }
fs.writeFileSync(path.join(out, 'timing.json'), JSON.stringify({ variant, gpu: info.gpu, size: [W, H], ...timing }, null, 1));
console.log('timing', JSON.stringify(timing));
await browser.close(); server.close();
