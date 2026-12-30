// One staged picture: a background, one to four members, speech in reading order, captions and props. Used by comedy (colour print) and
// mystery (manga). Speech lines run one after another; the speaker's mouth moves; poses can change on any line.
import { clamp, out, back, lerp, NAME, INK } from './core.js'; import { read, r2 } from '../lib/time.mjs'; import { poseOf, wear } from '../sprites.mjs'; import { drawSet } from './sets.js'; import { drawProp } from './props.js';
export function planShot(s, t0, outfit) {
  const n = { ...s, t0: r2(t0), outfit: s.outfit || outfit }; let t = t0 + (s.lead ?? 0.25);
  n.actors = (s.actors || []).map((a) => (typeof a === 'string' ? { who: a } : a)).map((a) => ({ ...a, outfit: wear(a.outfit || n.outfit, a.who), poses: [{ t: t0, pose: poseOf(a.pose || 'neutral', a.outfit || n.outfit) }] }));
  n.lines = (s.lines || []).map((l) => { const L = { ...l, t0: r2(t) }, d = read(l.text) + (l.hold || 0); L.t1 = r2(t + d); if (l.pose && l.who) n.actors.find((a) => a.who === l.who)?.poses.push({ t: L.t0, pose: poseOf(l.pose, n.outfit) }); for (const [w, q] of Object.entries(l.react || {})) n.actors.find((a) => a.who === w)?.poses.push({ t: r2(L.t0 + 0.35), pose: poseOf(q, n.outfit) }); t += d; return L; });
  if (s.cap) { n.capAt = r2(s.capLast ? t : t0 + 0.2); t = Math.max(t, n.capAt + read(s.cap)); } if (s.prop) t = Math.max(t, t0 + (s.prop.dur || 0.6 + 0.9 * (s.prop.lines?.length || s.prop.rows?.length || 1)));
  n.t1 = r2(Math.max(t + (s.tail ?? 0.25), t0 + (s.dur || 0))); return n;
}
export const shotSprites = (s) => s.actors.flatMap((a) => a.poses.map((q) => `${a.who}/${a.outfit || s.outfit}/${q.pose}.${a.view || s.view || 'bust'}`));
export const shotCues = (s, first) => [...s.lines.filter((l) => l.kind !== 'narr').map((l) => ({ t: l.t0, name: 'blip', midi: { seol: 79, bomi: 84, haeon: 76, yul: 74 }[l.who] ?? 72, g: l.kind === 'shout' ? 0.5 : 0.3 })), ...(s.cap ? [{ t: s.capAt, name: s.sting || 'pop', midi: s.sting === 'ding' ? 79 : 67, g: 0.6 }] : []), ...(s.sting && !s.cap ? [{ t: s.t0, name: s.sting, midi: 72, g: 0.6 }] : [])];

// height kept free for speech at the top of a small panel, so that bubbles never cover a face
function zone(p, s, W, H, k, look) { if (s.zone) return s.zone; if (beside(s, H)) return (s.zone = (look.slant || 0) / 2 + 24); const hs = s.lines.map((l) => { const sh = l.kind === 'shout', f = l.kind === 'think' ? 'pen' : sh ? 'han' : 'pre', sz = (sh ? 72 : 52) * Math.max(0.8, k) * (f === 'pen' ? 1.28 : 1); return p.text(l.text, 0, 0, { f, s: sz, w: 700, max: Math.min(W * 0.84, 800 * k + 80), bal: true, dry: true, lh: f === 'pen' ? 1.1 : 1.26, lines: 3 }).h + 44 + (sh ? 74 : 40); }), one = H < 760 || s.keep === 1; let m = 0; hs.forEach((h, i) => { m = Math.max(m, h + (one ? 0 : hs[i - 1] || 0)); }); s.zone = Math.min(H * 0.5, Math.max(H * 0.04, (look.slant || 0) + 20) + m); return s.zone; }
// a single member in a low panel stands to one side and speaks into the free half
const beside = (s, H) => (s.actors.length === 1 && H < 760 && (s.actors[0].view || s.view) !== 'face' ? (typeof s.actors[0].at === 'number' ? s.actors[0].at : 0.27) : 0);
// this outfit is framed a little lower, so that the picture always ends at the waist
const LOW = { bomi: { street: 0.13 } };
const SPOT = { 1: [0.5], 2: [0.27, 0.73], 3: [0.19, 0.5, 0.81], 4: [0.16, 0.39, 0.62, 0.85] };
// R = [x, y, w, h] of the panel. look: { skin, gray, bubble:{fill, ink, lw}, capFont, capFill, capInk }
export function drawShot(p, t, s, R, look) {
  const [X, Y, W, H] = R, k = W / 1080, n = s.actors.length, age = t - s.t0, z = 1 + (s.zoom ?? 0.03) * clamp(age / Math.max(1, s.t1 - s.t0)); let sh = 0; if (s.shake && age < 0.45) sh = 14 * Math.sin(age * 70) * (1 - age / 0.45);
  p.group({ x: X + W / 2 + sh, y: Y + H / 2, s: z, clip: [-W / 2, -H / 2, W, H] }, () => p.group({ x: -W / 2, y: -H / 2 }, () => {
    drawSet(p, s.set || 'flat', 0, 0, W, H, { ...look.skin, ...(s.color ? { a: s.color } : {}), ...s.skin }); if (look.gray && !['speed', 'burst', 'gloom'].includes(s.set)) p.dots(0, H * 0.5, W, H * 0.5, 'rgba(20,20,20,.16)', { gap: 16 * k + 6, r0: 0, r1: 4.2 });
    if (s.prop) drawProp(p, t - s.t0, s.prop, [0, 0, W, H], look);
    const talk = s.lines.find((l) => t >= l.t0 && t < l.t0 + Math.min(l.t1 - l.t0, 0.3 + l.text.length * 0.075) && l.kind !== 'think' && l.kind !== 'narr');
    s.actors.forEach((a, i) => { const at = beside(s, H) || (typeof a.at === 'number') ? beside(s, H) || a.at : { left: 0.27, center: 0.5, right: 0.73 }[a.at] ?? SPOT[n][i], q = a.poses.findLast((x) => x.t <= t) || a.poses[0], big = H > 1300, head = (a.view || s.view) !== 'face' && !big ? zone(p, s, W, H, k, look) : 0, h = head ? Math.min((H - head) / 0.44, (2.2 * W) / n) : (a.h || (n === 1 ? 1.0 : n === 2 ? 0.86 : n === 3 ? 0.74 : 0.66)) * Math.max(H, W * 0.95), enter = a.enter ? out(age / 0.35) : 1;
      p.char(a.who, q.pose, { x: W * at + (1 - enter) * (at < 0.5 ? -W : W), y: head ? Math.max(head + h * 0.93, H + 4) : H + h * (a.dy ?? 0.03 + (a.view === 'face' ? 0 : LOW[a.who]?.[a.outfit] || 0)), h, outfit: a.outfit || s.outfit, view: a.view || s.view || 'bust', talk: talk?.who === a.who, since: t - q.t, flip: a.flip, gray: look.gray, sil: a.shadow ? '#141414' : undefined });
      if (a.tag) { const L = p.text(a.tag, 0, 0, { f: 'do', s: 44, dry: true }), tx = W * at, ty = H * (a.tagY || 0.63); p.group({ x: tx, y: ty, s: back(age / 0.3), r: -0.03 }, () => { p.rect(-L.w / 2 - 22, -4, L.w + 44, 66, INK[a.who], { st: '#141414', lw: 5 }); p.text(a.tag, 0, 0, { f: 'do', s: 44, c: '#FFFFFF', a: 'center' }); }); } });
  }));
  // speech: the current line and the one before it stay on screen
  const on = s.lines.map((l, i) => ({ l, i })).filter(({ l }) => t >= l.t0), last = on.slice(-(s.keep ?? (H < 760 && !beside(s, H) ? 1 : 2))); let yy = Y + (beside(s, H) ? H * (s.lines.length > 1 ? 0.16 : Y + H > 1700 ? 0.18 : 0.3) : Math.max(H * (s.sayAt ?? 0.04), (look.slant || 0) + 20)); const bs = beside(s, H);
  for (const { l } of last) {
    const u = back((t - l.t0) / 0.2), i = s.actors.findIndex((a) => a.who === l.who), a = s.actors[i], at = a ? (typeof a.at === 'number' ? a.at : { left: 0.27, center: 0.5, right: 0.73 }[a.at] ?? SPOT[n][i]) : 0.5, max = bs ? W * 0.47 : Math.min(W * 0.84, 800 * k + 80), size = (l.kind === 'shout' ? 72 : 52) * Math.max(0.8, k), f = l.kind === 'think' ? 'pen' : l.kind === 'shout' ? 'han' : 'pre', sz = f === 'pen' ? size * 1.28 : size, B = look.bubble;
    const L = p.text(l.text, 0, 0, { f, s: sz, w: 700, max, bal: true, dry: true, lh: f === 'pen' ? 1.1 : 1.26, lines: 3 }), bw = L.w + 64, bh = L.h + 44, bx = clamp(X + W * (bs ? (bs < 0.5 ? 0.7 : 0.3) : at), X + bw / 2 + 22, X + W - bw / 2 - 22), narr = l.kind === 'narr' || !a;
    p.group({ x: bx, y: yy + bh / 2, s: 0.8 + 0.2 * u, a: clamp((t - l.t0) / 0.1) }, () => {
      if (narr) p.rect(-bw / 2, -bh / 2, bw, bh, B.ink); else if (l.kind === 'shout') { const P = [], N = 22; for (let q = 0; q < N * 2; q++) { const an = (q / N) * Math.PI, r = q % 2 ? 1 : 1.16; P.push([Math.cos(an) * (bw / 2 + 34) * r, Math.sin(an) * (bh / 2 + 26) * r]); } p.poly(P, B.fill, { st: B.ink, lw: B.lw, join: 'miter' }); }
      else { const tip = clamp((X + W * (bs || at) - bx), -bw / 2 + 50, bw / 2 - 50); if (l.kind === 'think') { p.rect(-bw / 2, -bh / 2, bw, bh, B.fill, { r: bh / 2, st: B.ink, lw: B.lw }); p.circle(tip, bh / 2 + 24, 13, B.fill, { st: B.ink, lw: B.lw }); p.circle(tip * 0.96, bh / 2 + 52, 7, B.fill, { st: B.ink, lw: B.lw }); } else { p.rect(-bw / 2, -bh / 2, bw, bh, B.fill, { r: B.r ?? 30, st: B.ink, lw: B.lw }); p.poly([[tip - 22, bh / 2 - 5], [tip + 6, bh / 2 + 40], [tip + 22, bh / 2 - 5]], B.fill, { st: B.ink, lw: B.lw, open: true }); p.rect(tip - 19, bh / 2 - 9, 38, 8, B.fill); } }
      p.text(l.text, 0, 0, { f, s: sz, w: 700, max, bal: true, a: 'center', va: 'mid', c: narr ? B.fill : '#141414', hl: look.accent, lh: f === 'pen' ? 1.1 : 1.26, lines: 3 });
    }); yy += bh + (l.kind === 'shout' ? 74 : 52);
  }
  if (s.cap && t >= s.capAt) { const u = back((t - s.capAt) / 0.22), cy = Math.min(1525, Y + H * (bs ? 0.5 : s.capY ?? 0.7)); p.group({ x: X + W * (bs ? (bs < 0.5 ? 0.69 : 0.31) : 0.5), y: cy, s: 0.7 + 0.3 * u, r: s.capTilt ?? -0.025 }, () => p.text(s.cap, 0, 0, { f: look.capFont || 'han', s: (s.capSize || 104) * Math.max(0.7, k), c: s.capColor || look.capFill, hl: look.capHl, stroke: [look.capInk, 13 * Math.max(0.7, k)], a: 'center', va: 'mid', max: W * (bs ? 0.56 : 0.88), bal: true, lines: 3, lh: 1.12 })); }
}

// ---------- pages: one or more shots on screen together, revealed in reading order ----------
const PANELS = { full: [[0, 0, 1, 1]], two: [[0, 0, 1, 0.5, 0.05], [0, 0.5, 1, 0.5]], tall: [[0, 0, 1, 0.6, -0.05], [0, 0.6, 1, 0.4]], cols: [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]], three: [[0, 0, 1, 0.42, 0.04], [0, 0.42, 0.5, 0.58], [0.5, 0.42, 0.5, 0.58]], stack: [[0, 0, 1, 1 / 3, 0.03], [0, 1 / 3, 1, 1 / 3, -0.03], [0, 2 / 3, 1, 1 / 3]], grid: [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]] };
export function planPage(s, t0, outfit) {
  const list = s.panels || [s], layout = s.layout || { 1: 'full', 2: 'two', 3: 'three', 4: 'grid' }[list.length]; if (PANELS[layout]?.length !== list.length) throw new Error(`layout "${layout}" needs ${PANELS[layout]?.length} panels, got ${list.length}`);
  let t = t0; const shots = list.map((q) => { const n = planShot(q, t, outfit); t = n.t1; return n; }); t = r2(t + (s.hold || 0)); for (const n of shots) n.end = t; return { t0: r2(t0), t1: t, layout, shots, wipe: s.wipe };
}
export function drawPage(p, t, page, [X, Y, W, H], look) {
  page.shots.forEach((s, i) => {
    if (t < s.t0) return; const [px, py, pw, ph, sl = 0] = PANELS[page.layout][i], up = page.layout !== 'full' && i > 0 ? PANELS[page.layout][i - 1] : null, slTop = up && up[1] + up[3] - py < 0.01 && py > 0 && up[2] === 1 ? up[4] || 0 : 0;
    const g = page.layout === 'full' ? 0 : look.gutter / 2, x0 = X + px * W + g, x1 = X + (px + pw) * W - g, top = Y + py * H + g, bot = Y + (py + ph) * H - g, d = sl * H / 2, dT = slTop * H / 2, u = page.layout === 'full' ? 1 : out((t - s.t0) / 0.22);
    const P = [[x0, top - dT], [x1, top + dT], [x1, bot + d], [x0, bot - d]], y0 = Math.min(P[0][1], P[1][1]), y1 = Math.max(P[2][1], P[3][1]);
    p.group({ x: (1 - u) * (i % 2 ? 1 : -1) * W * 0.25, a: clamp(u * 1.5), clip: P }, () => drawShot(p, t, s, [x0, y0, x1 - x0, y1 - y0], { ...look, slant: 2 * Math.abs(dT) }));
    if (page.layout !== 'full') p.group({ x: (1 - u) * (i % 2 ? 1 : -1) * W * 0.25, a: clamp(u * 1.5) }, () => p.poly(P, null, { st: look.line || '#141414', lw: look.lw || 9, join: 'miter' }));
  });
}
