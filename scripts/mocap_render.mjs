#!/usr/bin/env node
// Render motion clips with the production character class (review quality, not a music-video render).
//   node scripts/mocap_render.mjs --clips a.raw.json,a.json --out cmp.mp4 [--w 720 --h 1080] [--az 90] [--start 0 --end 5]
//   node scripts/mocap_render.mjs --group g.json --views video,top --out g.mp4     several dancers on one floor
//   ... --frames 1.0,1.5 --outdir dir      stills instead of video
//   ... --group g.json --scan out.json      Q1 coverage scan: frames where the former underwear zone is visible, per view
//   ... --joints out.json                  also export world joint positions per frame (parity test, ground truth)
//   ... --choreo segs.json --character haeon   film authored choreography instead of a clip
// Clips that did not pass validation are refused unless --review is given (diagnostic side-by-side renders).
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
const w = +(args.w || 720), h = +(args.h || 1080);
const cast = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/cast.json'))).members;
const rel = (p) => '/' + path.relative(ROOT, path.resolve(p));
let fps = +(args.fps || 30), end = args.end ? +args.end : null;
const panels = [];
if (args.choreo) {
  const m = cast[args.character || 'haeon'];
  panels.push({ vrm: '/' + m.vrm, female: m.gender === 'female', ...JSON.parse(fs.readFileSync(args.choreo)) });
} else if (args.group) {
  const g = JSON.parse(fs.readFileSync(args.group)), dir = path.dirname(args.group);
  if (!g.qa?.passed && !args.review) { console.error(`${args.group}: validation failed (${(g.qa?.failed || []).join('; ')}). Not rendering; use --review for a diagnostic render.`); process.exit(3); }
  const members = g.members.map((m) => ({ vrm: '/' + m.vrm, female: cast[m.character]?.gender === 'female', clip: rel(path.join(dir, m.clip)) }));
  if (!args.fps) fps = g.fps;
  end = end ?? g.duration;
  // --views video,top,front,side: one panel per view
  const V = { video: { view: g.view }, top: { el: 89.9 }, front: { el: 12 }, side: { el: 12, az: 90 }, back: { el: 5, az: 180 }, left: { el: 5, az: 270 }, high: { el: 35 } };
  for (const v of String(args.views || 'video').split(',')) panels.push({ members, ...V[v] });
} else for (const f of String(args.clips).split(',')) {
  const c = JSON.parse(fs.readFileSync(f));
  if (!c.qa?.passed && !args.review) { console.error(`${f}: validation failed (${(c.qa?.failed || []).join('; ')}). Not rendering; use --review for a diagnostic render.`); process.exit(3); }
  for (const r of c.qa?.review || []) console.warn(`REVIEW ${f}: ${r.check}, inspect ${JSON.stringify(r.spans_s)} s at 1:1`);
  if (!args.fps) fps = c.fps;
  end = end ?? c.duration;
  panels.push({ vrm: '/' + c.vrm, female: cast[c.character]?.gender === 'female', clip: rel(f) });
}
const start = +(args.start || 0);
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT + path.sep) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
let ff = null, got = 0;
const wss = new WebSocketServer({ port: 0, host: '127.0.0.1' });
wss.on('connection', (s) => s.on('message', (d) => { got++; ff?.stdin.write(d); }));
const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', ...glArgs()], protocolTimeout: 0 });
let code = 0;
try {
  const page = await browser.newPage();
  page.on('console', (m) => { if (!/GPU stall|WebGL: INVALID/.test(m.text())) console.log('[page]', m.text()); });
  page.on('pageerror', (e) => { console.error('[pageerror]', e.message); code = 1; });
  await page.goto(`http://127.0.0.1:${server.address().port}/src/web/mocap.html`, { waitUntil: 'load' });
  const info = await page.evaluate((c) => window.MOCAP.init(c), { w, h, panels, debugShorts: !!args.scan, az: +(args.az || 0), dist: args.dist ? +args.dist : null, ws: args.out ? `ws://127.0.0.1:${wss.address().port}` : null });
  console.log('renderer:', JSON.stringify(info));
  if (/SwiftShader|llvmpipe|software/i.test(info.gpu)) console.warn('WARNING: software rendering in use!');
  const n0 = Math.round(start * fps), n1 = Math.round(end * fps), joints = [];
  const warm = async (n) => { for (let k = Math.max(0, n - Math.round(fps)); k < n; k++) await page.evaluate((t) => { window.MOCAP.frame(t, { warm: true }); }, k / fps); };
  if (args.scan) {
    const rows = [];
    await warm(n0);
    for (let n = n0; n < n1; n++) {
      const c = await page.evaluate((t) => { window.MOCAP.frame(t, { noSend: true }); return window.MOCAP.greenCount(); }, n / fps);
      if (c.some((x) => x > 0)) rows.push([+(n / fps).toFixed(3), ...c]);
    }
    fs.writeFileSync(args.scan, JSON.stringify({ range: [start, end], size: [w, h], views: String(args.views || 'video').split(','), frames: n1 - n0, frames_with_shorts_visible: rows }));
    console.log(`scan: ${n1 - n0} frames, ${rows.length} with visible pixels -> ${args.scan}`);
  } else if (args.frames) {
    fs.mkdirSync(args.outdir, { recursive: true });
    for (const t of String(args.frames).split(',').map(Number)) {
      await warm(Math.round(t * fps));
      await page.evaluate((x) => { window.MOCAP.frame(x); }, t);
      const f = path.join(args.outdir, `${args.prefix || 'still'}_${t.toFixed(2)}.jpg`);
      fs.writeFileSync(f, Buffer.from((await page.evaluate(() => window.MOCAP.snapshot())).split(',')[1], 'base64'));
      console.log('wrote', f);
    }
  } else {
    const tmp = args.out ? `${args.out}.part.mp4` : null;
    if (tmp) ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w * panels.length}x${h}`, '-r', String(fps), '-i', '-',
      '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'fast', '-crf', '16', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
    await warm(n0);
    const t0 = Date.now();
    for (let n = n0; n < n1; n++) {
      const j = await page.evaluate((t, o) => window.MOCAP.frame(t, o), n / fps, { joints: !!args.joints, warm: !args.out });
      if (j) joints.push(j);
    }
    if (ff) {
      while (got < n1 - n0) await new Promise((r) => setTimeout(r, 10));
      ff.stdin.end();
      if (await new Promise((r) => ff.on('close', r))) throw new Error('ffmpeg failed');
      fs.renameSync(tmp, args.out);
    }
    if (args.joints) fs.writeFileSync(args.joints, JSON.stringify({ fps, start, frames: joints }));
    console.log(`done ${args.out || ''} ${n1 - n0} frames, ${((n1 - n0) / ((Date.now() - t0) / 1000)).toFixed(1)} fps`);
  }
  console.log('QA:', JSON.stringify(await page.evaluate(() => window.MOCAP.qa())));
} catch (e) { console.error(e); code = 1; }
await browser.close(); wss.close(); server.close();
process.exit(code);
