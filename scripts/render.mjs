#!/usr/bin/env node
// Deterministic renderer driver: headless GPU Chrome -> raw RGBA over WebSocket -> FFmpeg.
// Usage: node scripts/render.mjs --song 01-backpropagation --start 39 --end 66 --w 1280 --h 720
//        [--fps 30] [--out file.mp4] [--frames t1,t2,...  (JPEG stills instead of video)] [--crf 16]
//        [--quality legacy|hq|hq_face|hq_smaa] [--qualityJson '{"msaa":8}'] [--stillType png]
//        [--lossless]  (RGB lossless libx264rgb mezzanine for encode tests; never upload it)
// Encodes are BT.709 limited range (matrix + tags); see docs/QUALITY_AUDIT_1440P.md.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const puppeteer = require(path.join(ROOT, 'src/web/node_modules/puppeteer'));
const { WebSocketServer } = require(path.join(ROOT, 'src/web/node_modules/ws'));
const { glArgs } = await import('./gl_flags.mjs');

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]] : a), []));
const song = args.song || '01-backpropagation';
const W = +(args.w || 1280), H = +(args.h || 720), fps = +(args.fps || 30);
const t0 = +(args.start || 0), t1 = +(args.end || t0 + 5);
const warm = +(args.warm ?? 1.5);
const out = args.out || path.join(ROOT, 'output', song, `render_${t0}-${t1}_${W}x${H}.mp4`);

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.vrm': 'application/octet-stream', '.otf': 'font/otf', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

let ff = null, framesGot = 0;
const wss = new WebSocketServer({ port: 0 });
const wsPort = wss.address().port;
wss.on('connection', (sock) => sock.on('message', (data) => { framesGot++; if (ff) ff.stdin.write(data); }));

const browser = await puppeteer.launch({
  headless: 'new',
  args: ['--no-sandbox', ...glArgs(),
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', `--window-size=${W},${H}`],
  protocolTimeout: 0,
});
const page = await browser.newPage();
page.on('console', (m) => { const t = m.text(); if (!/GPU stall|WebGL: INVALID/.test(t)) console.log('[page]', t); });
page.on('pageerror', (e) => console.error('[pageerror]', e.message));
await page.setViewport({ width: Math.min(W, 1920), height: Math.min(H, 1920) });
await page.goto(`http://127.0.0.1:${port}/src/web/index.html`, { waitUntil: 'load' });
const stills = args.frames ? String(args.frames).split(',').map(Number) : null;
const info = await page.evaluate((cfg) => window.STEM.init(cfg), { song, width: W, height: H, short: args.short || null, debugShorts: !!args.debugShorts, noHud: !!args.noHud, quality: args.quality || process.env.STEM_QUALITY || 'hq', qualityOverride: args.qualityJson ? JSON.parse(args.qualityJson) : null, camOverride: args.cam ? JSON.parse(args.cam) : null, faceOverride: args.face ? JSON.parse(args.face) : null, motionFix: args.motionFix === undefined ? undefined : args.motionFix !== '0', motionDebug: !!args.motionDebug, fps, ws: stills ? null : `ws://127.0.0.1:${wsPort}` });
console.log('renderer:', JSON.stringify(info));
if (/SwiftShader|llvmpipe|software/i.test(info.gpu)) console.warn('WARNING: software rendering in use!');

const tStart = Date.now();
if (args.scan) {
  // coverage scan (use with --debugShorts): count shorts-colored pixels per frame -> JSON report
  const step = +(args.step || 2), rows = [];
  const n0 = Math.round(t0 * fps), n1 = Math.round(t1 * fps);
  for (let n = n0 - Math.round(warm * fps); n < n1; n++) {
    if (n < 0) continue;
    const t = n / fps;
    if (n < n0 || (n - n0) % step) { await page.evaluate((t) => window.STEM.frame(t, { warm: true }), t); continue; }
    const c = await page.evaluate(async (t) => { await window.STEM.frame(t); const n = window.STEM.greenCount(); return [n, ...(n ? window.STEM.S.greenAt : [])]; }, t);
    if (c[0] > 0) rows.push([+t.toFixed(3), ...c]); // [time, pixels, x, y of one of them]
  }
  fs.writeFileSync(args.scan, JSON.stringify({ range: [t0, t1], size: [W, H], step, frames_with_shorts_visible: rows }, null, 1));
  console.log(`scan: ${rows.length} frames with visible shorts pixels -> ${args.scan}`);
} else if (stills) {
  const dir = args.outdir || path.join(ROOT, 'output', song, 'stills');
  fs.mkdirSync(dir, { recursive: true });
  for (const ts of stills) {
    // warm up springs/state sequentially before each still
    for (let t = Math.max(0, ts - warm); t < ts; t += 1 / fps) await page.evaluate((t) => window.STEM.frame(t, { warm: true }), t);
    await page.evaluate((t) => window.STEM.frame(t), ts);
    const png = args.stillType === 'png';
    const url = await page.evaluate((type) => window.STEM.snapshot(type), png ? 'image/png' : 'image/jpeg');
    const f = path.join(dir, `${args.prefix || 'still'}_${ts.toFixed(2)}.${png ? 'png' : 'jpg'}`);
    fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
    console.log('wrote', f);
  }
} else {
  const tmp = out + '.part.mp4';
  // RGB -> Y'CbCr with the BT.709 matrix (swscale defaults to BT.601, which players then decode as 709 for HD,
  // shifting hues), limited range, and tag the stream so YouTube/players do not have to guess.
  const enc = args.lossless
    ? ['-c:v', 'libx264rgb', '-preset', 'ultrafast', '-crf', '0', '-pix_fmt', 'rgb24']
    : ['-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p',
      '-c:v', 'libx264', '-preset', args.preset || 'medium', '-crf', String(args.crf || 16),
      ...(args.tune ? ['-tune', String(args.tune)] : []),
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv'];
  ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(fps), '-i', '-',
    ...enc, '-movflags', '+faststart', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n0 = Math.round(t0 * fps), n1 = Math.round(t1 * fps);
  for (let n = n0 - Math.round(+(args.warm ?? 4) * fps); n < n0 - 1; n++) if (n >= 0) await page.evaluate((t) => window.STEM.frame(t, { warm: true }), n / fps);
  // (hair and cloth springs need about 4 s to forget where they started)
  // draw one frame that is not captured (n0-1, or n0 itself at the start of the song): the first draw initialises GPU state, so
  // without it a chunk's first frame differs slightly from the same frame inside a longer render
  await page.evaluate((t) => window.STEM.frame(t, { prime: true }), Math.max(0, n0 - 1) / fps);
  for (let n = n0; n < n1; n++) {
    await page.evaluate((t) => window.STEM.frame(t), n / fps);
    if ((n - n0) % 60 === 0) console.log(`frame ${n - n0}/${n1 - n0}  ${(((n - n0) / ((Date.now() - tStart) / 1000)) || 0).toFixed(1)} fps`);
  }
  while (framesGot < n1 - n0) await new Promise((r) => setTimeout(r, 20));
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  fs.renameSync(tmp, out); // atomic: only complete files get the final name
  console.log(`done ${out}  frames=${n1 - n0}  render_fps=${((n1 - n0) / ((Date.now() - tStart) / 1000)).toFixed(2)}`);
}
const qa = await page.evaluate(() => window.STEM.qa());
console.log('QA:', JSON.stringify(qa));
await browser.close(); wss.close(); server.close();
