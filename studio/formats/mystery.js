// C. Mystery mini-webcomic: black-and-white manga pages with one accent colour, a concrete question, time to think, a proven solution.
import { W, H, out, back, clamp, ramp } from '../engine/core.js'; import { planPage, drawPage, shotSprites, shotCues } from '../engine/shot.js'; import { SKIN } from '../engine/sets.js'; import { read, r2 } from '../lib/time.mjs';
const ACC = { red: '#D3202F', cobalt: '#1F4FD0', green: '#12795A', orange: '#E2601A' }, TOP = 246, PAPER = '#FBFAF5', INK = '#141414';
export default {
  validate(e) { const er = []; if (!ACC[e.accent]) er.push(`accent "${e.accent}"`); const q = e.question; if (!q?.text) er.push('question missing'); else { if (!(q.options?.length >= 2 && q.options.length <= 4)) er.push('2 to 4 options'); if (!(q.answer >= 0 && q.answer < q.options?.length)) er.push('answer index'); } if (!(e.clues?.length >= 2)) er.push('at least 2 clues, repeated on the question page'); if (!(e.think >= 5)) er.push('think must be at least 5 s'); if (!e.solution?.length) er.push('solution missing'); return er; },
  compile(e) {
    let t = 0; const plan = (list) => list.map((s) => { const q = planPage(s, t, e.outfit || 'academy'); t = q.t1; return q; }); const story = plan(e.story), q0 = r2(t), think0 = r2(q0 + read(e.question.text) + e.clues.reduce((s, c) => s + 0.45 * read(c), 0)), reveal = r2(think0 + e.think); t = reveal + 1.5; const sol = plan(e.solution), shots = [...story, ...sol].flatMap((x) => x.shots), cues = shots.flatMap(shotCues);
    cues.push({ t: q0, name: 'thump', g: 0.8 }, { t: reveal, name: 'chime', midi: 69, g: 0.7 }); for (let k = 0; k < 3; k++) cues.push({ t: reveal - 3 + k, name: 'tick', midi: 84, g: 0.55 }); if (e.think > 3.5) cues.push({ t: think0, name: 'tick', midi: 79, g: 0.3 });
    return { duration: r2(t + 0.9), story, sol, q0, think0, reveal, sprites: [...new Set([...shots.flatMap(shotSprites), `${e.detective || 'seol'}/${e.outfit || 'academy'}/deep.face`])], cues, answers: [{ t: reveal }] };
  },
  draw(p, t, ep) {
    const e = ep.spec, A = ACC[e.accent], look = { skin: SKIN.ink, gray: true, bubble: { fill: '#FFFFFF', ink: INK, lw: 6, r: 60 }, capFont: 'ser', capFill: '#FFFFFF', capHl: '#FFFFFF', capInk: INK, accent: A, hot: { red: '#FFD3D0', cobalt: '#CFE0FF', green: '#CDEBDD', orange: '#FFDDC2' }[e.accent], gutter: 22, lw: 8 };
    p.rect(0, 0, W, H, PAPER);
    if (t >= ep.q0 && t < ep.reveal + 1.5) return this.question(p, t, ep, A);
    const pages = t < ep.q0 ? ep.story : ep.sol, q = pages.findLast((x) => t >= x.t0) || pages[0]; drawPage(p, t, q, [34, TOP, W - 68, H - TOP - 40], look);
    if (q.layout === 'full') p.rect(34, TOP, W - 68, H - TOP - 40, null, { st: INK, lw: 9 });
    p.rect(40, 118, 14, 96, A); p.text(e.title, 78, 112, { f: 'ser', s: 74, c: INK, max: 940, lines: 1, min: 48, role: 'title' });
  },
  question(p, t, ep, A) {
    const e = ep.spec, Q = e.question, u = t - ep.q0, done = t >= ep.reveal; p.rect(0, 0, W, H, INK); p.group({ x: 0, y: 0, a: 0.32 }, () => p.char(e.detective || 'seol', 'deep', { x: 620, y: 2060, h: 1500, view: 'face', outfit: e.outfit || 'academy', gray: true, still: 'open', breathe: false }));
    const L = p.text(Q.text, 72, 150, { f: 'ser', s: 80, c: '#FFFFFF', hl: '#FFD84D', max: 930, lines: 4, lh: 1.24, min: 60 }); let y = 150 + L.h + 40;
    e.clues.forEach((c, i) => { const a = clamp((u - 0.4 - i * 0.3) / 0.25); const q = p.text(c, 128, y, { s: 45, w: 600, max: 870, lines: 2, dry: true }); p.group({ a }, () => { p.rect(72, y + 9, 36, 36, A); p.text(String(i + 1), 90, y + 27, { s: 31, w: 800, c: '#FFFFFF', a: 'center', va: 'mid', role: 'deco' }); p.text(c, 128, y, { s: 45, w: 600, c: '#EFEDE6', max: 870, lines: 2 }); }); y += q.h + 22; });
    // options sit above the platform's own controls
    const n = Q.options.length, c = n === 3 && Q.options.every((o) => o.length <= 6) ? 3 : n > 2 && Q.options.every((o) => o.length <= 9) ? 2 : 1, h = 112, y0 = 1500 - Math.ceil(n / c) * (h + 20);
    Q.options.forEach((o, i) => { const right = i === Q.answer, w = (936 - (c - 1) * 20) / c, x = 72 + (i % c) * (w + 20), yy = y0 + Math.floor(i / c) * (h + 20), hit = done && right, s = hit ? 1 + 0.05 * Math.max(0, 1 - (t - ep.reveal) / 0.35) : 1; p.group({ x: x + w / 2, y: yy + h / 2, s, a: done && !right ? 0.35 : 1 }, () => { p.rect(-w / 2, -h / 2, w, h, hit ? A : INK, { st: hit ? A : '#FFFFFF', lw: 5 }); p.text(o, 0, 0, { s: 50, w: 800, c: '#FFFFFF', a: 'center', va: 'mid', max: w - 40, lines: 1, role: hit ? 'answer' : 'text' }); }); });
    if (!done) { const f = clamp(1 - (t - ep.think0) / e.think); p.rect(72, 1530, 936, 18, '#4A4A4C'); p.rect(72, 1530, 936 * f, 18, A); }
  },
};
