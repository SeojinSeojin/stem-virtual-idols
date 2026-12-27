#!/usr/bin/env node
// Quiz Lab driver (run through scripts/quiz.sh, which sets up Node and the GPU).
//   check  [id ...]                    validate specs and run the executable answer checks (no browser)
//   qa     <id>                        motion, face and eye checks on every frame, no rendering
//   stills <id> --t 0,6,12 [--w 1080]  JPEG stills
//   seams  [id ...]                    chunk joins match a continuous run
//   render <id> [--w 2160 --h 3840 --jobs 6 --force]   checks + QA + only the chunks that changed + join
//          sound is added at the join: effects plus the PRISM song. --music <name in quiz/audio/music.json, file or none>, --silent for no sound
//   speed-new <category> [--count N --seed S]   batch: speed quiz episodes from unused bank questions
//   speed-fit <id ...>                 choose an acting combination that passes the motion checks (speed-new does this by itself)
//   facts                              cross-checks answers with Wikidata
//   sound  [id ...] [--music name] only the soundtrack, as a WAV
//   pairs  [--only seol-bomi] [--what qa,sheet,video]          paired scenes for every duo
//   lab    [--only seol] [--w 540] [--what qa,sheet,video]  reaction library: QA, contact sheets, demo clips
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
import { glArgs } from './gl_flags.mjs';
import { compile } from '../src/web/src/quiz/compile.js';
import { PRESETS, PRESET_NAMES } from '../src/web/src/quiz/presets.js';
import { PERSONA } from '../src/web/src/quiz/persona.js';
import { PAIRS } from '../src/web/src/quiz/pairs.js';
import { loadEpisode, localized, speedAll, LANGS } from '../quiz/i18n/localize.mjs';
import { checkSpeed, generate, crossCheck } from '../quiz/speed/bank.mjs';
import { renderSound, arrange, wav, SR } from '../quiz/audio/sound.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(path.join(ROOT, 'src/web/package.json'));
const [cmd, ...rest] = process.argv.slice(2), pos = [], args = {};
for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) args[rest[i].slice(2)] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true; else pos.push(rest[i]);
const FPS = 30, WARM = 1.5, CHUNK = 3, OUT = path.join(ROOT, 'output/quiz'), rel = (f) => path.relative(ROOT, f);
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex'), shaFile = (f) => sha(fs.readFileSync(f));
const load = loadEpisode; // "<id>-ko" is the Korean version of <id>
const allIds = () => fs.readdirSync(path.join(ROOT, 'quiz/episodes')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort().concat(LANGS.flatMap(localized), speedAll());

// ---------- answer checks ----------
async function check(spec) {
  if (spec.format === 'speed') { const ep = compile(spec); console.log(`OK  ${spec.id}: ${checkSpeed(spec.id.replace(/-ko$/, ''))}. ${ep.duration}s`); return ep; }
  const ep = compile(spec), { check: run } = await import(path.join(ROOT, 'quiz/verify', spec.verify + '.mjs')), r = run(spec.puzzle, spec);
  const match = spec.options.filter((o) => r.answers.some((a) => Object.entries(a).every(([k, v]) => o[k] === v)));
  if (match.length !== 1 || match[0].id !== spec.answer) throw new Error(`${spec.id}: the check finds ${match.map((o) => o.id).join() || 'no option'}, the episode says ${spec.answer} (${r.detail})`);
  console.log(`OK  ${spec.id}: answer ${spec.answer} "${match[0].label}" is the only correct option. ${r.detail}. ${ep.duration}s`);
  return ep;
}

// ---------- browser ----------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.otf': 'font/otf' };
let server, port;
async function serve() {
  if (server) return; server = http.createServer((q, s) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT + path.sep) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(s); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); port = server.address().port;
}
async function open(cfg) {
  await serve(); const browser = await require('puppeteer').launch({ headless: 'new', protocolTimeout: 0, args: ['--no-sandbox', ...glArgs(), '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
  const page = await browser.newPage(); page.on('pageerror', (e) => console.error('[pageerror]', e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/GPU stall|404/.test(m.text())) console.error('[page]', m.text()); });
  await page.goto(`http://127.0.0.1:${port}/src/web/quiz.html`, { waitUntil: 'load' });
  const info = await page.evaluate((c) => window.QUIZ.init(c), { fps: FPS, ...cfg });
  if (/SwiftShader|llvmpipe|software/i.test(info.gpu)) console.warn('WARNING: software rendering:', info.gpu);
  return { browser, page, info };
}
const warm = (page, t, w = WARM) => page.evaluate(async (a, b, f) => { for (let n = Math.max(0, a); n < b; n++) await window.QUIZ.frame(n / f, { warm: true }); }, Math.round((t - w) * FPS), Math.round(t * FPS), FPS);
async function still(page, t, file, w) { await warm(page, t, w); await page.evaluate((x) => window.QUIZ.frame(x), t); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from((await page.evaluate(() => window.QUIZ.snapshot())).split(',')[1], 'base64')); }

// limits for the face/eye probe: lids never over-close or wink, no morph pops, no jittering eyes
const FACE_LIMITS = { lid: 1.02, lidGap: 0.35, mouth: 1.6, brow: 1.02, dMorph: 0.28, flicker: 3, hitch: 2 };
const faceIssues = (face, where = {}, hitchAt = {}) => Object.entries(face).flatMap(([id, m]) => Object.entries(FACE_LIMITS).filter(([k, v]) => m[k] > v).map(([k, v]) => `${id} ${k} ${(+m[k]).toFixed(2)} > ${v}${{ dMorph: ` (${where[id]})`, hitch: ` deg (${hitchAt[id]})` }[k] || ''}`));

// one pass over every frame without drawing: motion QA + frame fingerprints
async function survey(cfg, duration) {
  const { browser, page } = await open({ ...cfg, width: 270, height: 480, msaa: 0 });
  await page.evaluate(() => window.QUIZ.motionStart());
  const N = Math.round(duration * FPS), digests = await page.evaluate(async (N, f) => { const o = []; for (let n = 0; n < N; n++) o.push(await window.QUIZ.frame(n / f, { digest: true })); return o; }, N, FPS);
  const r = await page.evaluate(() => window.QUIZ.motionReport()); await browser.close(); return { ...r, digests, faceIssues: faceIssues(r.face, r.where, r.hitchAt) };
}
const RENDER_CODE = ['src/web/src/quiz/stage.js', 'src/web/src/character.js', 'src/web/src/skirtSeat.js', 'src/web/package-lock.json'];
async function surveyEpisode(id) {
  const spec = load(id), ep = await check(spec), roster = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/cast.json'))).members;
  const models = spec.cast.members.map((m) => shaFile(path.join(ROOT, m.outfit ? roster[m.id].outfits[m.outfit] : roster[m.id].vrm)));
  const key = sha(JSON.stringify([shaFile(path.join(ROOT, 'src/web/dist/quiz.js')), spec, models])).slice(0, 16), cache = path.join(ROOT, '.cache/quiz', `survey_${id}_${key}.json`);
  let s; if (fs.existsSync(cache) && !args.force) s = JSON.parse(fs.readFileSync(cache)); else { s = await survey({ spec }, ep.duration); fs.mkdirSync(path.dirname(cache), { recursive: true }); fs.writeFileSync(cache, JSON.stringify(s)); }
  const dir = path.join(OUT, id); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'motion_qa.json'), JSON.stringify({ report: s.report, face: s.face, faceIssues: s.faceIssues }, null, 1));
  console.log(s.summary); if (s.hitches.length) console.log(`HITCH ${s.hitches.length}: ` + s.hitches.join('; '));
  console.log(s.faceIssues.length ? 'FACE/EYE FAIL: ' + s.faceIssues.join('; ') : 'FACE/EYE PASS');
  return { spec, ep, s, dir, base: [RENDER_CODE.map((f) => shaFile(path.join(ROOT, f))), models, spec.theme, spec.seed], pass: s.report.pass && !s.faceIssues.length };
}

// speed quizzes direct themselves: try acting combinations until every frame passes the motion, face and eye checks, and store the choice
async function fitActing(id) {
  const file = path.join(ROOT, 'quiz/speed/episodes', id + '.json');
  for (let k = 0; k < +(args.tries || 10); k++) {
    const spec = { ...load(id), acting: k }, s = await survey({ spec }, compile(spec).duration), hard = (s.summary.match(/^BLOCK.*$/gm) || []).map((l) => l.split(' -> ')[0]); // eslint-disable-line no-await-in-loop
    if (s.report.pass && !s.faceIssues.length) { const e = JSON.parse(fs.readFileSync(file)); e.acting = k; fs.writeFileSync(file, JSON.stringify(e, null, 2) + '\n'); console.log(`${id}: acting ${k} passes every check`); return true; }
    console.log(`${id}: acting ${k} rejected: ${[...hard, ...s.faceIssues].slice(0, 3).join(' | ')}`);
  }
  console.error(`${id}: no acting combination passed`); process.exitCode = 1; return false;
}

// chunks start cold after a short warm-up: every join must land on the pose a continuous run would have
const ang = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.reduce((s, x, i) => s + x * b[i], 0)))) * 57.2958;
async function seams(id) {
  const spec = load(id), ep = await check(spec), N = Math.round(ep.duration * FPS), at = []; for (let n = CHUNK * FPS; n < N; n += CHUNK * FPS) at.push(n);
  const run = async (from, want) => { const { browser, page } = await open({ spec, width: 270, height: 480, msaa: 0 }); const r = await page.evaluate(async (a, want, f) => { const o = {}; for (let n = a; n <= want[want.length - 1]; n++) { await window.QUIZ.frame(n / f, { warm: true }); if (want.includes(n)) o[n] = window.QUIZ.poseState(); } return o; }, from, want, FPS); await browser.close(); return r; };
  const jobs = [() => run(0, at), ...at.map((n) => () => run(n - WARM * FPS, [n]))], res = []; let k = 0;
  await Promise.all(Array.from({ length: 8 }, async () => { while (k < jobs.length) { const i = k++; res[i] = await jobs[i](); } }));
  let worst = 0; at.forEach((n, i) => { for (const [m, c] of Object.entries(res[0][n])) for (const [b, q] of Object.entries(c.bones)) { const d = ang(q, res[i + 1][n][m].bones[b]); worst = Math.max(worst, d); if (d > 0.3) { console.log(`JOIN ${id} ${(n / FPS).toFixed(1)}s ${m} ${b} differs by ${d.toFixed(2)} deg`); if (args.v) console.log(JSON.stringify([c.corr, res[i + 1][n][m].corr])); } } });
  console.log(`${id}: ${at.length} joins, worst bone difference ${worst.toFixed(3)} deg`); if (worst > 0.3) process.exitCode = 1;
}

// ---------- sound ----------
const SONGS = JSON.parse(fs.readFileSync(path.join(ROOT, 'quiz/audio/music.json'), 'utf8'));
function song(music) { // --music <name in music.json | file | none>, default prism; checked before any rendering starts
  const name = String(args.music || music || 'prism'); if (name === 'none' || args.silent) return null;
  const S = SONGS[name], file = S ? path.join(ROOT, S.file) : name;
  if (!fs.existsSync(file)) throw new Error(`music: ${file} is missing${S ? `; restore it with:\n  ${S.restore}\nor use --music none` : ''}`);
  if (S && crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') !== S.sha256) throw new Error(`music: ${file} is not the original ${name} track`);
  return { ...S, name, file, known: !!S };
}
function sound(id, ep) {
  const dir = path.join(OUT, id), f = path.join(dir, 'sound.wav'), S = song(ep.spec.music), o = {}; let music = null; fs.mkdirSync(dir, { recursive: true });
  if (S) {
    const part = S.downbeats ? [] : ['-t', String(ep.duration)], r = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', S.file, ...part, '-ac', '2', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }); if (r.status || !r.stdout?.length) throw new Error(`music: cannot read ${S.file}`);
    const x = new Float32Array(new Uint8Array(r.stdout).buffer), n = x.length / 2; music = [new Float32Array(n), new Float32Array(n)]; for (let i = 0; i < n; i++) { music[0][i] = x[2 * i]; music[1][i] = x[2 * i + 1]; }
    if (S.downbeats) { const a = arrange(music, ep, S); music = a.music; o.fitted = true; o.transpose = S.transpose; console.log(`${id}: ${S.name} ${ep.rounds ? `from ${a.from}s, uncut to its ending` : `from its start, back on the reveal (${ep.phases.reveal[0]}s) at ${a.from}s`}`); }
    else if (n < (ep.duration - 0.5) * SR) console.warn(`warning: the track ends after ${(n / SR).toFixed(1)}s, the episode lasts ${ep.duration}s`);
    const m = spawnSync('ffmpeg', ['-nostdin', '-i', S.file, ...part, '-af', 'ebur128', '-f', 'null', '-']).stderr.toString().match(/I:\s+(-?[\d.]+) LUFS/g); // bring any track to the same level
    o.musicGain = Math.min(4, 10 ** ((+(args.level || S.level || -18) - parseFloat(m.at(-1).slice(2))) / 20)) / 0.8;
  }
  fs.writeFileSync(f, wav(renderSound(ep, music, o))); return f;
}

// ---------- video ----------
const X264 = (crf, preset) => ['-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p', '-c:v', 'libx264', '-preset', preset, '-crf', String(crf), '-tune', 'animation', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv'];
async function encoder(cfg, W, H) { // one browser that can encode any number of frame ranges
  const { WebSocketServer } = require('ws'), wss = new WebSocketServer({ port: 0, host: '127.0.0.1', maxPayload: 256 * 1024 * 1024 }); let ff = null, got = 0;
  wss.on('connection', (k) => k.on('message', (d) => { got++; ff.stdin.write(d); }));
  await new Promise((r) => (wss.address() ? r() : wss.on('listening', r)));
  const { browser, page } = await open({ ...cfg, width: W, height: H, ws: `ws://127.0.0.1:${wss.address().port}` });
  return { page, async range(n0, n1, file, crf, preset) {
    const tmp = file + '.part.mp4'; await warm(page, n0 / FPS); got = 0;
    ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', ...X264(crf, preset), '-movflags', '+faststart', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((r) => ff.on('close', r));
    for (let n = n0; n < n1; n++) { await page.evaluate((t) => window.QUIZ.frame(t), n / FPS); while (ff.stdin.writableLength > 2e8) await new Promise((r) => setTimeout(r, 5)); }
    while (got < n1 - n0) await new Promise((r) => setTimeout(r, 10)); ff.stdin.end(); if (await done) throw new Error('ffmpeg failed for ' + file); fs.renameSync(tmp, file);
  }, async close() { await browser.close(); wss.close(); } };
}
const packets = (f) => +spawnSync('ffprobe', ['-v', 'error', '-count_packets', '-select_streams', 'v', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', f]).stdout.toString().trim();
async function render(id) {
  song(load(id).music);
  const W = +(args.w || 2160), H = +(args.h || 3840), crf = args.crf || 14, preset = args.preset || 'slow', E = await surveyEpisode(id);
  if (!E.pass && !args.draft) { console.error('render stopped: fix the blocking ranges above (or use --draft for a review render)'); return false; }
  const N = E.s.digests.length, dir = path.join(E.dir, `chunks_${W}x${H}`), list = []; fs.mkdirSync(dir, { recursive: true });
  for (let n = 0; n < N; n += CHUNK * FPS) { const n1 = Math.min(N, n + CHUNK * FPS), k = sha(JSON.stringify([E.base, W, H, crf, preset, 2, n, E.s.digests.slice(Math.max(0, n - WARM * FPS), n1)])).slice(0, 16); list.push({ n0: n, n1, file: path.join(dir, `${String(n).padStart(5, '0')}_${k}.mp4`) }); }
  const todo = list.filter((c) => args.force || !fs.existsSync(c.file) || packets(c.file) !== c.n1 - c.n0), t0 = Date.now(), frames = todo.reduce((s, c) => s + c.n1 - c.n0, 0);
  console.log(`${id}: ${list.length - todo.length}/${list.length} chunks reused, rendering ${todo.length}`);
  await Promise.all(Array.from({ length: Math.min(+(args.jobs || 5), todo.length) }, async () => { let c = todo.shift(); if (!c) return; const e = await encoder({ spec: E.spec }, W, H); for (; c; c = todo.shift()) await e.range(c.n0, c.n1, c.file, crf, preset); await e.close(); }));
  const lst = path.join(dir, 'list.txt'), out = path.join(E.dir, `${id}_${W}x${H}.mp4`); fs.writeFileSync(lst, list.map((c) => `file '${c.file}'`).join('\n'));
  const r = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, ...(args.silent ? [] : ['-i', sound(id, E.ep), '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '320k']), '-c:v', 'copy', '-movflags', '+faststart', out + '.part.mp4'], { stdio: 'inherit' }); if (r.status) throw new Error('concat failed');
  fs.renameSync(out + '.part.mp4', out); const got = packets(out); if (got !== N) throw new Error(`${out}: ${got} frames, expected ${N}`);
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.mp4') && !list.some((c) => path.basename(c.file) === f)) fs.rmSync(path.join(dir, f)); // stale chunks
  const s = (Date.now() - t0) / 1000; console.log(`wrote ${rel(out)}: ${N} frames, ${(N / FPS).toFixed(1)}s${frames ? `, ${(frames / s).toFixed(1)} fps over ${s.toFixed(0)}s` : ', nothing to redraw'}`); return true;
}

// ---------- reaction lab ----------
const OUTFIT = { seol: 'v2_academy_a', bomi: 'v2_academy_b', haeon: 'v2_academy_a', yul: 'v2_academy_b' };
const sheetArgs = ['-background', '#f4f1f8', '-fill', '#2a2340', '-pointsize', '20'];
async function lab() {
  const what = String(args.what || 'qa,sheet').split(','), who = args.only ? String(args.only).split(',') : Object.keys(PERSONA), dir = path.join(OUT, 'lab'), names = args.presets ? String(args.presets).split(',') : PRESET_NAMES; fs.mkdirSync(dir, { recursive: true });
  const W = +(args.w || 540), H = Math.round(W * 1.15), view = { eyeAt: 0.36, metresWide: 0.86 }, results = {};
  await Promise.all(who.map(async (m) => {
    // each variant in the member's pool: entry from idle, the full reaction, and the exit back to idle
    const list = names.flatMap((r) => (PERSONA[m].pool[r] || Object.keys(PRESETS[r].variants)).map((v) => ({ r, v }))), labOf = ({ r, v }) => { const d = Math.max(2.6, PRESETS[r].dur); return { ...view, duration: 1 + d + 1.2, side: 0, clips: { [m]: [{ t0: 0, r: 'neutral', variant: 'a' }, { t0: 1, r, variant: v }, { t0: 1 + d, r: 'neutral', variant: 'b' }] } }; };
    const base = { lab: { ...labOf(list[0]), members: [{ id: m, outfit: OUTFIT[m], ...(args.lead ? { lead: args.lead } : {}) }] } };
    if (what.includes('qa') || what.includes('sheet')) {
      const cells = [], got = {}, shards = +(args.shards || Math.max(1, Math.round(12 / who.length))); results[m] = {};
      await Promise.all(Array.from({ length: Math.min(shards, list.length) }, async (_, sh) => {
      const { browser, page } = await open({ ...base, width: W, height: H });
      for (let ix = sh; ix < list.length; ix += shards) { const it = list[ix];
        const L = labOf(it), id = `${it.r}.${it.v}`; await page.evaluate((l) => window.QUIZ.setLab(l), L);
        if (what.includes('qa')) {
          await page.evaluate(async (N, f) => { for (let n = -30; n < 0; n++) await window.QUIZ.frame(0, { warm: true }); window.QUIZ.motionStart(); for (let n = 0; n < N; n++) await window.QUIZ.frame(n / f, { warm: true }); }, Math.round(L.duration * FPS), FPS);
          const q = await page.evaluate(() => { const r = window.QUIZ.motionReport(); window.QUIZ.S.probe = null; window.QUIZ.S.motion.record = false; return r; }), un = q.report.ranges.filter((r) => !r.resolved);
          got[id] = { pass: q.report.pass && !faceIssues(q.face).length, block: un.filter((r) => r.sev === 'block').map(brief), warn: un.filter((r) => r.sev !== 'block').map(brief), face: q.face[m], faceIssues: faceIssues(q.face, q.where, q.hitchAt) };
        }
        if (what.includes('sheet')) { const f = path.join(dir, 'cells', `${m}_${id}.jpg`), t = 1 + PRESETS[it.r].dur * (args.at ? +args.at : 0.46); await still(page, t, f, 1); cells[ix] = [f, `${it.r}\n${it.v}`]; }
      }
      await browser.close(); }));
      for (const { r, v } of list) if (got[`${r}.${v}`]) results[m][`${r}.${v}`] = got[`${r}.${v}`];
      if (cells.length) spawnSync('montage', [...sheetArgs, ...cells.flatMap(([f, l]) => ['-label', l, f]), '-tile', `${args.cols || 9}x`, '-geometry', `${args.cell || 300}x+6+8`, '-quality', '90', path.join(dir, `sheet_${m}.jpg`)], { stdio: 'inherit' });
    }
    if (what.includes('video')) {
      // all 18 presets back to back, first-choice variant, with the preset name as caption
      let t = 0; const clips = names.map((r) => { const c = { t0: t, r }; t += Math.max(2.2, PRESETS[r].dur * 0.85); return c; });
      const L = { ...base.lab, clips: { [m]: clips }, duration: Math.round(t * FPS) / FPS }, e = await encoder({ lab: L }, W, H - (H % 2)), raw = path.join(dir, `raw_${m}.mp4`); await e.range(0, Math.round(t * FPS), raw, 12, 'fast'); await e.close();
      const df = clips.map((c, i) => `drawtext=fontfile=${path.join(ROOT, 'assets/fonts/Pretendard-Bold.otf')}:text='${m.toUpperCase()}   ${c.r.replace(/_/g, ' ')}':fontsize=${Math.round(W / 17)}:fontcolor=white:box=1:boxcolor=0x2a2340@0.75:boxborderw=12:x=(w-tw)/2:y=h-th-26:enable='between(t,${c.t0.toFixed(3)},${((clips[i + 1]?.t0 ?? t) - 0.001).toFixed(3)})'`).join(',');
      spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-i', raw, '-vf', df, '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(dir, `demo_${m}.mp4`)], { stdio: 'inherit' }); fs.rmSync(raw);
    }
  }));
  if (what.includes('qa')) {
    const f = path.join(dir, 'reaction_qa.json'), all = fs.existsSync(f) && (args.only || args.presets) ? JSON.parse(fs.readFileSync(f)) : {}; for (const m of who) all[m] = { ...(args.presets ? all[m] : {}), ...results[m] }; fs.writeFileSync(f, JSON.stringify(all, null, 1)); let bad = 0, n = 0, w = 0;
    for (const m of who) for (const [id, r] of Object.entries(results[m])) { n++; if (!r.pass) { bad++; console.log(`FAIL ${m} ${id}: ${[...r.block, ...r.faceIssues].join(' | ')}`); } else if (r.warn.length) { w++; if (args.v) console.log(`warn ${m} ${id}: ${r.warn.join(' | ')}`); } }
    console.log(`reaction QA: ${n - bad}/${n} pass (${w} with warnings) -> ${rel(f)}`); if (bad) process.exitCode = 1;
  }
}
// paired scenes: every scene for every duo, both ways round
async function pairs() {
  const M = Object.keys(PERSONA), duos = []; for (let i = 0; i < 4; i++) for (let k = i + 1; k < 4; k++) duos.push([M[i], M[k]]);
  const dir = path.join(OUT, 'lab'), res = {}, W = +(args.w || 540), what = String(args.what || 'qa,sheet').split(','), use = args.only ? duos.filter((d) => d.join('-') === args.only) : duos;
  const labOf = ([x, y], s, flip) => { const clips = { [x]: [{ t0: 0, r: 'looking_at_question' }], [y]: [{ t0: 0, r: 'looking_at_question' }] }; for (const [dt, role, r, o] of PAIRS[s].beats) clips[(role === 'a') !== flip ? x : y].push({ t0: 1 + dt, r, ...(o || {}) }); return { clips, duration: 1 + PAIRS[s].dur + 0.8 }; };
  await Promise.all(use.map(async (d) => {
    const members = d.map((id) => ({ id, outfit: OUTFIT[id] })), base = { lab: { eyeAt: 0.3, metresWide: 1.12, theme: 'violet', members, ...labOf(d, 'concentrate', false) } }, cells = [];
    if (what.includes('qa') || what.includes('sheet')) {
      const { browser, page } = await open({ ...base, width: W, height: W });
      for (const s of Object.keys(PAIRS)) for (const flip of [false, true]) {
        const L = { ...base.lab, ...labOf(d, s, flip) }, id = `${d.join('-')} ${s}${flip ? ' (swapped)' : ''}`; await page.evaluate((l) => window.QUIZ.setLab(l), L);
        const q = await page.evaluate(async (N, f) => { for (let n = -30; n < 0; n++) await window.QUIZ.frame(0, { warm: true }); window.QUIZ.motionStart(); for (let n = 0; n < N; n++) await window.QUIZ.frame(n / f, { warm: true }); const r = window.QUIZ.motionReport(); window.QUIZ.S.probe = null; window.QUIZ.S.motion.record = false; return r; }, Math.round(L.duration * FPS), FPS), un = q.report.ranges.filter((r) => !r.resolved);
        res[id] = { pass: q.report.pass && !faceIssues(q.face).length, block: un.filter((r) => r.sev === 'block').map(brief), warn: un.filter((r) => r.sev !== 'block').map(brief), faceIssues: faceIssues(q.face, q.where, q.hitchAt) };
        if (what.includes('sheet')) { const f = path.join(dir, 'cells', `pair_${id.replace(/[ ()]+/g, '_')}.jpg`); await still(page, 1 + PAIRS[s].dur * 0.6, f, 1); cells.push([f, `${s}\n${flip ? d[1] : d[0]} leads`]); }
      }
      await browser.close(); if (cells.length) spawnSync('montage', [...sheetArgs, ...cells.flatMap(([f, l]) => ['-label', l, f]), '-tile', '8x', '-geometry', '300x+6+8', '-quality', '90', path.join(dir, `pairs_${d.join('-')}.jpg`)], { stdio: 'inherit' });
    }
    if (what.includes('video')) { // the scenes back to back, alternating who leads
      const clips = { [d[0]]: [], [d[1]]: [] }; let t = 0; Object.keys(PAIRS).forEach((s, i) => { const L = labOf(d, s, i % 2 === 1); for (const m of d) clips[m].push(...L.clips[m].map((c) => ({ ...c, t0: c.t0 + t }))); t += L.duration + 0.2; });
      const e = await encoder({ lab: { ...base.lab, clips, duration: t } }, W, W); await e.range(0, Math.round(t * FPS), path.join(dir, `pairs_${d.join('-')}.mp4`), 18, 'fast'); await e.close();
    }
  }));
  if (!Object.keys(res).length) return;
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'pair_qa.json'), JSON.stringify(res, null, 1)); let bad = 0;
  for (const [id, r] of Object.entries(res)) if (!r.pass) { bad++; console.log(`FAIL ${id}: ${[...r.block, ...r.faceIssues].join(' | ')}`); }
  console.log(`pair QA: ${Object.keys(res).length - bad}/${Object.keys(res).length} pass, ${Object.values(res).filter((r) => r.warn.length).length} with warnings`); if (bad) process.exitCode = 1;
}
const brief = (r) => `${r.metric || r.type} ${r.regions.join('/')} ${r.unit === 'm' ? (r.worst * 100).toFixed(1) + 'cm' : (+r.worst).toFixed(1)}>${r.unit === 'm' ? (r.tol * 100).toFixed(1) : r.tol} @${r.t0.toFixed(1)}-${r.t1.toFixed(1)}`;

try {
  if (cmd === 'speed-new') { const made = generate(pos[0], +(args.count || 1), +(args.seed || 1)); for (const id of made) { await check(load(id)); await fitActing(id); } }
  else if (cmd === 'speed-fit') for (const id of pos) await fitActing(id);
  else if (cmd === 'facts') { const r = await crossCheck(); for (const x of r) console.log(`${x.ok ? 'OK  ' : 'DIFF'} ${x.id}: Wikidata says ${x.names.join(', ')}`); if (r.some((x) => !x.ok)) process.exitCode = 1; }
  else if (cmd === 'check') for (const id of pos.length ? pos : allIds()) await check(load(id));
  else if (cmd === 'qa') for (const id of pos.length ? pos : allIds()) { if (!(await surveyEpisode(id)).pass) process.exitCode = 1; }
  else if (cmd === 'render') for (const id of pos) { if (!(await render(id))) process.exitCode = 1; }
  else if (cmd === 'stills') { const id = pos[0], W = +(args.w || 1080), { browser, page } = await open({ spec: load(id), width: W, height: Math.round((W * 16) / 9) }); for (const t of String(args.t || '0').split(',').map(Number)) { const f = path.join(OUT, id, 'stills', `t${t.toFixed(2).padStart(5, '0')}.jpg`); await still(page, t, f); console.log(rel(f)); } await browser.close(); }
  else if (cmd === 'seams') for (const id of pos.length ? pos : allIds()) await seams(id);
  else if (cmd === 'sound') for (const id of pos.length ? pos : allIds()) console.log(rel(sound(id, compile(load(id)))));
  else if (cmd === 'lab') await lab();
  else if (cmd === 'pairs') await pairs();
  else { console.error('usage: scripts/quiz.sh check|qa|seams|stills|render|sound|lab|pairs ... (see scripts/quiz.mjs)'); process.exitCode = 2; }
} catch (e) { console.error(e.message.startsWith('episode') || args.trace === undefined ? e.message : e.stack); process.exitCode = 2; }
server?.close();
if (process.exitCode) process.exit(process.exitCode); else process.exit(0);
