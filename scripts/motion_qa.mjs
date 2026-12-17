#!/usr/bin/env node
// idol-motion QA: evaluate every output frame of a song/scene at its fps WITHOUT rendering images (pose evaluation in
// the real renderer code path), aggregate violations into ranges, cache by input hashes, and gate releases.
//   node scripts/motion_qa.mjs --song 90-idol-motion [--start 0 --end 36] [--fix 0|1] [--stills 6] [--compare] [--preview]
//        [--out dir] [--nocache] [--json] [--strict]  (strict: warnings also fail)
// Exit: 0 pass, 1 unresolved blocking violations (or warnings with --strict), 2 setup error.
// Default stdout: one PASS/FAIL line + actionable ranges. Details: <out>/report.json, frames.jsonl, summary.txt.
import fs from 'fs';
import path from 'path';
import http from 'http';
import crypto from 'crypto';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import { glArgs } from './gl_flags.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(ROOT, 'src/web/package.json'));
const puppeteer = require('puppeteer');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]] : a), []));
const song = args.song || '90-idol-motion';
const fps = +(args.fps || 30);
const fix = args.fix === undefined ? undefined : args.fix !== '0' && args.fix !== false;
const out = args.out || path.join(ROOT, 'output', song, 'motion_qa' + (fix === undefined ? '' : fix ? '_fix' : '_nofix'));
const log = (...m) => { if (!args.json) console.log(...m); };
const sb = JSON.parse(fs.readFileSync(path.join(ROOT, 'songs', song, 'storyboard.json'), 'utf8'));
const t0 = +(args.start ?? 0), t1 = +(args.end ?? sb.duration ?? 10);

// ---------- cache key: everything the result depends on ----------
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
function cacheKey() {
  const cast = JSON.parse(fs.readFileSync(path.join(ROOT, 'songs', song, 'cast.json'), 'utf8'));
  const roster = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/cast.json'), 'utf8'));
  const files = ['src/web/dist/bundle.js', 'src/web/index.html', 'assets/cast.json', ...['storyboard', 'beats', 'cast', 'events'].map((n) => `songs/${song}/${n}.json`), `output/${song}/cues.json`];
  for (const m of cast.members) { const r = roster.members[m]; files.push(r.vrm, ...Object.values(r.outfits || {})); }
  const h = crypto.createHash('sha256');
  for (const f of files) { const p = path.join(ROOT, f); h.update(f + ':' + (fs.existsSync(p) ? sha(p) : 'missing') + '\n'); }
  h.update(JSON.stringify({ t0, t1, fps, fix, sweep: args.sweep ?? 2, v: 1 }));
  return h.digest('hex').slice(0, 16);
}
fs.mkdirSync(out, { recursive: true });
const key = cacheKey();
const cacheFile = path.join(ROOT, '.cache', 'motion_qa', `${song}_${key}.json`);
const wantsMedia = args.stills || args.compare || args.preview;
if (!args.nocache && !wantsMedia && fs.existsSync(cacheFile)) {
  const c = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(c.report, null, 1));
  fs.writeFileSync(path.join(out, 'summary.txt'), c.summary + '\n');
  if (args.json) console.log(JSON.stringify({ pass: c.report.pass, counts: c.report.counts, cached: true }));
  else console.log(c.summary + `\n(cached ${key}; details ${path.relative(ROOT, out)}/)`);
  process.exit(c.report.pass && !(args.strict && c.report.counts.warningRanges) ? 0 : 1);
}

// ---------- headless renderer (same code path as production) ----------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.vrm': 'application/octet-stream', '.otf': 'font/otf' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', ...glArgs(), '--disable-background-timer-throttling', '--disable-renderer-backgrounding'], protocolTimeout: 0 });
async function openPage(fixOverride, W = 640, H = 360) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('[pageerror]', e.message));
  page.on('console', (m) => { const t = m.text(); if (/error|warn/i.test(m.type()) && !/GPU stall|WebGL/.test(t)) console.error('[page]', t); });
  await page.setViewport({ width: W, height: H });
  await page.goto(`http://127.0.0.1:${server.address().port}/src/web/index.html`, { waitUntil: 'load' });
  await page.evaluate((cfg) => window.STEM.init(cfg), { song, width: W, height: H, noHud: true, quality: 'legacy', motionFix: fixOverride, motionDebug: true, fps });
  await page.evaluate(() => { window.STEM.S.motionDebug.visible = false; });
  return page;
}
const tStart = Date.now();
const page = await openPage(fix);
const n0 = Math.round(t0 * fps), n1 = Math.round(t1 * fps), warm = Math.round(1.0 * fps);
for (let n = Math.max(0, n0 - warm); n < n0; n++) await page.evaluate((t) => window.STEM.frame(t, { warm: true }), n / fps);
await page.evaluate(() => window.STEM.motionStart());
for (let n = n0; n < n1; n++) await page.evaluate((t) => window.STEM.frame(t, { warm: true }), n / fps);
const evalSec = (Date.now() - tStart) / 1000;
const res = await page.evaluate((m) => window.STEM.motionReport(m), { song, range: [t0, t1], fps, key, evalSeconds: +evalSec.toFixed(1) });
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(res.report, null, 1));
fs.writeFileSync(path.join(out, 'frames.jsonl'), res.log.map((l) => JSON.stringify(l)).join('\n') + '\n');
fs.writeFileSync(path.join(out, 'summary.txt'), res.summary + '\n');
fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
fs.writeFileSync(cacheFile, JSON.stringify({ report: res.report, summary: res.summary }));

// ---------- evidence (opt-in): debug stills at the worst frame of each range, before/after strips, previews ----------
async function still(pg, t, file, { debug = false, cam = null, focus = null } = {}) {
  for (let n = Math.max(0, Math.round((t - 1.0) * fps)); n < Math.round(t * fps); n++) await pg.evaluate((tt) => window.STEM.frame(tt, { warm: true }), n / fps);
  await pg.evaluate((c) => window.STEM.setCam(c), null);
  await pg.evaluate((tt) => window.STEM.frame(tt, { warm: true }), t);
  let camSpec = cam;
  if (!camSpec && focus) { // inspection camera: side-on to the violating members, centred on the problem point
    const info = await pg.evaluate((tt) => window.STEM.motionInfo(tt), t);
    const v = (info.last?.violations || []).find((x) => x.at && x.type === focus.type && (!focus.regions || (x.regions || []).join() === focus.regions.join())) || (info.last?.violations || []).find((x) => x.at);
    const pos = await pg.evaluate((ids) => ids.map((id) => window.STEM.S.idols[id].root.position.toArray()), focus.ids.filter(Boolean));
    if (v && v.at) {
      let az = 12;
      if (pos.length === 2) { const dx = pos[1][0] - pos[0][0], dz = pos[1][2] - pos[0][2]; az = Math.atan2(-dz, dx) * 180 / Math.PI; }
      camSpec = { target: v.at, az, el: 8, dist: 1.25, fov: 38, shake: 0 };
    }
  }
  await pg.evaluate((c, d) => { window.STEM.setCam(c); window.STEM.S.motionDebug.visible = d; }, camSpec, debug);
  await pg.evaluate((tt) => window.STEM.frame(tt), t);
  const data = await pg.evaluate(() => window.STEM.snapshot('image/jpeg'));
  fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  await pg.evaluate(() => { window.STEM.setCam(null); window.STEM.S.motionDebug.visible = false; });
  return camSpec;
}
const media = [];
if (wantsMedia) {
  const dir = path.join(out, 'evidence'); fs.mkdirSync(dir, { recursive: true });
  const ranges = res.report.ranges.filter((r) => args.compare ? true : !r.resolved).sort((a, b) => (a.sev === b.sev ? b.frames - a.frames : a.sev === 'block' ? -1 : 1));
  const pick = []; for (const r of ranges) if (!pick.some((p) => Math.abs(p.worstT - r.worstT) < 0.5)) pick.push(r);
  const N = +(args.stills === true ? 6 : args.stills || 6);
  const other = args.compare ? await openPage(!(res.report.fix)) : null;
  for (const r of pick.slice(0, N)) {
    const tag = `${r.worstT.toFixed(2)}_${r.type}_${r.ids.join('+')}`.replace(/[^\w.+-]/g, '_');
    const f = path.join(dir, tag + (res.report.fix ? '_fix' : '_nofix') + '_debug.jpg');
    const camSpec = await still(page, r.worstT, f, { debug: true, focus: r });
    const fc = path.join(dir, tag + (res.report.fix ? '_fix' : '_nofix') + '_clean.jpg');
    await still(page, r.worstT, fc, { cam: camSpec });
    media.push(f, fc);
    if (other) { // same frame, same camera, guard flipped -> side-by-side strip (left: fix off, right: fix on)
      const g = path.join(dir, tag + (res.report.fix ? '_nofix' : '_fix') + '_debug.jpg');
      await still(other, r.worstT, g, { debug: true, cam: camSpec });
      const strip = path.join(dir, 'compare_' + tag + '.jpg');
      const [L, R] = res.report.fix ? [g, f] : [f, g];
      spawnSync('convert', [L, R, '+append', '-gravity', 'north', '-background', '#000', '-splice', '0x26', '-fill', 'white', '-pointsize', '18',
        '-annotate', '+0+4', `${song} t=${r.worstT.toFixed(2)}s  ${r.type} ${r.regions.join('/')}   left: guard OFF   right: guard ON`, strip]);
      media.push(strip);
    }
  }
  if (args.preview) for (const r of pick.slice(0, Math.min(N, 3))) {
    const a = Math.max(0, r.t0 - 0.5), b = Math.min(t1, r.t1 + 0.5), f = path.join(dir, `preview_${a.toFixed(1)}-${b.toFixed(1)}.mp4`);
    spawnSync(process.execPath, [path.join(ROOT, 'scripts/render.mjs'), '--song', song, '--start', String(a), '--end', String(b), '--w', '640', '--h', '360', '--quality', 'legacy', '--noHud', '--motionDebug', '--out', f, ...(fix === undefined ? [] : ['--motionFix', fix ? '1' : '0'])], { stdio: 'ignore' });
    if (fs.existsSync(f)) media.push(f);
  }
}
await browser.close(); server.close();
const fail = !res.report.pass || (args.strict && res.report.counts.warningRanges > 0);
if (args.json) console.log(JSON.stringify({ pass: !fail, counts: res.report.counts, msPerFrame: res.report.msPerFrame, evalSeconds: evalSec, media: media.map((m) => path.relative(ROOT, m)) }));
else {
  console.log(res.summary);
  console.log(`(${res.report.frames} frames in ${evalSec.toFixed(1)} s, guard ${res.report.msPerFrame} ms/frame; details ${path.relative(ROOT, out)}/${media.length ? `; ${media.length} evidence files` : ''})`);
}
process.exit(fail ? 1 : 0);
