// SHORTCUT (Catalyst): large opaque teaching panels beside or above the live performance, plus tags, the invariant row and the
// end title. Every number comes from catalystmath.js. Coordinates are in a 1000-unit wide design space, smallest type 44
// units, so labels stay readable when a portrait frame is shown 360 px wide.
//   panels: [{ t0, t1, kind, side: 'left'|'right', ... }]   tags: [{ t0, t1, en, ko, color }]
import { FONT } from './hud.js';
import { MODEL, energyAt, composition, equilibrium, approachTime, flux, rates, keq, deltaH, deltaG0, yieldEq, cycleAt, particleEvents, particlesAt, peakX, fmt } from './catalystmath.js';

// rose = without catalyst (and A), blue = with catalyst (and B), lilac = the catalyst, navy = ink
const K = { rose: '#D95C7E', blue: '#3F6FD8', paper: '#FBFBFF', lilac: '#C3B2EE', navy: '#2A3556', cat: '#6F56C8', dim: 'rgba(42,53,86,0.72)' };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const out = (x) => 1 - (1 - clamp(x)) ** 3;
export function panelRect(W, H, layout, side = 'left') { // also used by the storyboard test for overlap with subtitles
  if (layout === 'portrait') return { x: W * 0.03, y: H * 0.055, w: W * 0.94, h: H * 0.475 };
  return { x: side === 'left' ? W * 0.025 : W * 0.355, y: H * 0.04, w: W * 0.62, h: H * 0.77 };
}
const T = (g, s, size, x, y, color = K.navy, al = 'left', w = 800) => { g.font = `${w} ${size}px ${FONT}`; g.textAlign = al; g.fillStyle = color; g.fillText(s, x, y); return g.measureText(s).width; };
const TO = (g, s, size, x, y, c, w) => { g.font = `${w} ${size}px ${FONT}`; g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = '#FFFFFF'; g.lineWidth = size * 0.2; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); }; // cream outline: readable over the set
const line = (g, pts, color, w, dash) => { g.save(); g.strokeStyle = color; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; if (dash) g.setLineDash(dash); g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); g.restore(); };
const dot = (g, x, y, r, c, ring) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (ring) { g.strokeStyle = ring; g.lineWidth = r * 0.28; g.stroke(); } };
const arrow = (g, x0, y0, x1, y1, c, w, both) => { const a = Math.atan2(y1 - y0, x1 - x0), h = w * 2.6, hd = (x, y, q) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x - h * Math.cos(q - 0.5), y - h * Math.sin(q - 0.5)); g.lineTo(x - h * Math.cos(q + 0.5), y - h * Math.sin(q + 0.5)); g.fill(); };
  const k = h * 0.7; line(g, [[x0 + (both ? Math.cos(a) * k : 0), y0 + (both ? Math.sin(a) * k : 0)], [x1 - Math.cos(a) * k, y1 - Math.sin(a) * k]], c, w); hd(x1, y1, a); if (both) hd(x0, y0, a + Math.PI); };
const pill = (g, s, size, x, y, bg, fg = '#fff', al = 'left') => { g.font = `800 ${size}px ${FONT}`; const w = g.measureText(s).width + size * 0.9, X = al === 'center' ? x - w / 2 : al === 'right' ? x - w : x; g.fillStyle = bg; g.beginPath(); g.roundRect(X, y - size * 0.98, w, size * 1.36, size * 0.5); g.fill(); T(g, s, size, X + w / 2, y + size * 0.03, fg, 'center'); return w; };
const head = (g, en, num) => { let x = 40; if (num) { dot(g, 84, 78, 50, K.rose); T(g, String(num), 74, 84, 104, '#fff', 'center'); x = 156; } T(g, en, 68, x, 102); };
const equal = (g, x, y, r = 40) => { dot(g, x, y, r, K.lilac); g.fillStyle = K.navy; g.fillRect(x - r * 0.45, y - r * 0.3, r * 0.9, r * 0.2); g.fillRect(x - r * 0.45, y + r * 0.1, r * 0.9, r * 0.2); };

// energy profile frame shared by three panels
function profile(g, h, { cu = 1, cc = 1, labels = true }) {
  const x0 = 120, x1 = 950, yb = h - 86, yt = 150, X = (x) => x0 + 30 + (x1 - x0 - 60) * x, Y = (e) => yb - 34 - (e + 20) / 98 * (yb - yt - 60);
  arrow(g, x0, yb, x0, yt - 6, K.navy, 7); arrow(g, x0, yb, x1 + 14, yb, K.navy, 7); g.save(); g.translate(82, (yb + yt) / 2); g.rotate(-Math.PI / 2); T(g, 'Energy', 46, 0, 0, K.navy, 'center'); g.restore(); T(g, 'Reaction progress', 46, (x0 + x1) / 2, h - 24, K.navy, 'center');
  const pts = (cat, k) => { const p = []; for (let i = 0; i <= 120 * k; i++) p.push([X(i / 120), Y(energyAt(i / 120, cat))]); return p; };
  if (cu > 0) line(g, pts(false, cu), K.rose, 13); if (cc > 0) line(g, pts(true, cc), K.blue, 17);
  if (labels) { dot(g, X(0.05), Y(energyAt(0, false)), 24, K.lilac, K.navy); T(g, 'A', 54, X(0.05), Y(0) + 74, K.navy, 'center'); dot(g, X(0.95), Y(energyAt(1, false)), 24, K.lilac, K.navy); T(g, 'B', 54, X(0.95), Y(energyAt(1, false)) - 40, K.navy, 'center'); }
  return { X, Y, x0, x1, yb };
}
const grid = (g, sp, x, y, r, cols, gap) => sp.forEach((s, i) => dot(g, x + (i % cols) * gap, y + Math.floor(i / cols) * gap, r * (1 + 0.45 * Math.max(0, 1 - s.since / 0.05) * (s.since < 5 ? 1 : 0)), s.species === 'A' ? K.rose : K.blue));
const EV = { u: particleEvents(20, false, 12, 5) };
const count = (sp, k) => sp.filter((s) => s.species === k).length;

const KIND = {
  energy(g, h, lt, o) {
    head(g, 'Lower activation energy'); const a = o.at ?? 0.35, k = out((lt - a) / 0.6), P = profile(g, h, { cu: 1, cc: k });
    const xu = peakX(false), xc = peakX(true); line(g, [[P.X(0.1), P.Y(0)], [P.X(xu) + 10, P.Y(0)]], K.dim, 5, [16, 14]);
    arrow(g, P.X(xu), P.Y(0), P.X(xu), P.Y(energyAt(xu, false)) + 14, K.rose, 9, true); T(g, 'Without', 52, P.X(0.68), P.Y(60), K.rose);
    if (k > 0.5) { g.globalAlpha *= smooth((k - 0.5) * 2); arrow(g, P.X(xc), P.Y(0), P.X(xc), P.Y(energyAt(xc, true)) + 14, K.blue, 9, true); pill(g, 'With catalyst', 48, P.X(-0.01), P.Y(47), K.blue); }
  },
  race(g, h, lt, o) {
    head(g, 'Same start, faster reaction'); const tau = Math.max(0, lt - (o.at ?? 0.1)) * (o.k ?? 0.2), y0 = 140, ph = (h - y0 - 20) / 2;
    [[false, K.rose, 'Without catalyst'], [true, K.blue, 'With catalyst']].forEach(([cat, c, l], i) => { const y = y0 + i * ph, b = composition(tau, cat).B, sp = particlesAt(EV.u, 20, tau * (cat ? MODEL.gain : 1));
      g.fillStyle = cat ? 'rgba(63,111,216,0.14)' : 'rgba(217,92,126,0.13)'; g.beginPath(); g.roundRect(30, y, 940, ph - 18, 30); g.fill(); T(g, l, 52, 62, y + 64, c); T(g, 'B ' + fmt.pct(b), 76, 940, y + 76, c, 'right');
      const bw = 876; g.fillStyle = 'rgba(42,53,86,0.18)'; g.beginPath(); g.roundRect(62, y + ph - 82, bw, 40, 20); g.fill(); g.fillStyle = c; g.beginPath(); g.roundRect(62, y + ph - 82, Math.max(40, bw * b), 40, 20); g.fill(); const xe = 62 + bw * equilibrium(cat).B; g.fillStyle = K.navy; g.fillRect(xe - 4, y + ph - 94, 8, 64);
      const r = Math.min(24, (ph - 200) / 4.2); grid(g, sp, 90, y + 96 + r + (ph - 200 - 4.6 * r) * 0.4, r, 10, Math.min(86, r * 2.6)); });
  },
  equil(g, h, lt, o) {
    head(g, 'Same equilibrium'); const x0 = 130, x1 = 735, yb = h - 86, yt = 160, tm = 1.25, X = (u) => x0 + (x1 - x0) * u / tm, Y = (p) => yb - p * (yb - yt), k = clamp((lt - 0.05) / (o.dur ?? 1.0)) * tm, e = equilibrium(false);
    for (const p of [e.A, e.B]) line(g, [[x0, Y(p)], [x1 + 20, Y(p)]], K.dim, 4, [14, 14]);
    arrow(g, x0, yb, x0, yt - 20, K.navy, 7); arrow(g, x0, yb, x1 + 40, yb, K.navy, 7); T(g, 'Time', 46, (x0 + x1) / 2, h - 24, K.navy, 'center'); g.save(); g.translate(82, (yb + yt) / 2); g.rotate(-Math.PI / 2); T(g, 'Amount', 46, 0, 0, K.navy, 'center'); g.restore();
    for (const [cat, c, w] of [[false, K.rose, 11], [true, K.blue, 15]]) for (const s of ['B', 'A']) { const p = []; for (let i = 0; i <= 90 * k / tm; i++) { const u = i / 90 * tm; p.push([X(u), Y(composition(u, cat)[s])]); } if (p.length > 1) line(g, p, c, s === 'A' ? w * 0.75 : w, s === 'A' ? [22, 18] : null); }
    T(g, 'B ' + fmt.pct(e.B), 64, x1 + 34, Y(e.B) + 12); T(g, 'A ' + fmt.pct(e.A), 64, x1 + 34, Y(e.A) + 42);
    pill(g, 'With', 48, X(0.30), Y(0.76), K.blue, '#fff', 'center'); pill(g, 'Without', 48, X(0.72), Y(0.76), K.rose, '#fff', 'center');
    void flux;
  },
  rev(g, h, lt, o) {
    head(g, 'Both directions speed up'); const on = smooth((lt - (o.at ?? 0.5)) / 0.3), cy = h * 0.56, R = Math.min(112, h * 0.15), a = [160, cy], b = [840, cy], r0 = rates(false), r1 = rates(true);
    const lane = (y, dir, c, kr) => { const x0 = 300, x1 = 700; arrow(g, dir > 0 ? x0 : x1, y, dir > 0 ? x1 : x0, y, c, 24); const v = 170 * (1 + (MODEL.gain - 1) * on), ph = lt < (o.at ?? 0.5) ? lt * 170 : (o.at ?? 0.5) * 170 + (lt - (o.at ?? 0.5)) * v, gap = 400 / kr; // more dots = faster rate constant
      for (let i = 0; i < kr; i++) { const u = ((ph + i * gap) % 400) / 400, x = dir > 0 ? x0 + 400 * u : x1 - 400 * u; dot(g, x, y - dir * 52, 17, dir > 0 ? K.blue : K.rose); } };
    lane(cy - 62, 1, K.blue, MODEL.kf); lane(cy + 62, -1, K.rose, MODEL.kr); dot(g, ...a, R, K.rose, K.navy); dot(g, ...b, R, K.blue, K.navy); T(g, 'A', R * 1.15, a[0], a[1] + R * 0.4, '#fff', 'center'); T(g, 'B', R * 1.15, b[0], b[1] + R * 0.4, '#fff', 'center');
    T(g, 'Forward', 54, 470, cy - 160, K.blue, 'center'); T(g, 'Reverse', 54, 470, cy + 198, K.rose, 'center');
    if (on > 0.02) { g.globalAlpha *= on; pill(g, `×${r1.kf / r0.kf}`, 72, 660, cy - 156, K.blue, '#fff', 'left'); pill(g, `×${r1.kr / r0.kr}`, 72, 660, cy + 204, K.rose, '#fff', 'left'); }
  },
  speed(g, h, lt) {
    head(g, 'Only the speed changes'); const k = out(lt / 0.55), t0 = approachTime(0.99, false), y = 150, hh = (h - 150) / 2;
    T(g, 'Time to equilibrium', 52, 40, y + 52); [[false, K.rose], [true, K.blue]].forEach(([c, col], i) => { const w = 620 * approachTime(0.99, c) / t0 * k, yy = y + 78 + i * (hh * 0.33); g.fillStyle = col; g.beginPath(); g.roundRect(40, yy, Math.max(30, w), hh * 0.27, 18); g.fill(); T(g, c ? `With: ${MODEL.gain}× faster` : 'Without', 50, 40 + w + 22, yy + hh * 0.135 + 18, col); });
    const y2 = y + hh; T(g, 'Final mixture', 52, 40, y2 + 52); [[false, K.rose], [true, K.blue]].forEach(([c, col], i) => { const w = 620, yy = y2 + 78 + i * (hh * 0.33), b = yieldEq(c); g.fillStyle = 'rgba(42,53,86,0.18)'; g.beginPath(); g.roundRect(40, yy, w, hh * 0.27, 18); g.fill(); g.fillStyle = col; g.beginPath(); g.roundRect(40, yy, w * b, hh * 0.27, 18); g.fill(); T(g, 'B ' + fmt.pct(b), 50, 682, yy + hh * 0.135 + 18, col); }); equal(g, 925, y2 + 78 + hh * 0.3, 44);
  },
  inv1(g, h) { head(g, 'ΔH — Same', 1); const P = profile(g, h, { cu: 1, cc: 1 }), ya = P.Y(0), yb = P.Y(deltaH(false)), x = P.X(0.74); line(g, [[P.X(0.1), ya], [x + 60, ya]], K.dim, 5, [16, 14]); line(g, [[x - 60, yb], [P.X(0.95), yb]], K.dim, 5, [16, 14]); g.fillStyle = K.lilac; g.fillRect(x - 13, ya, 26, yb - ya); pill(g, 'ΔH', 70, x - 44, yb - 6, K.lilac, K.navy, 'right'); },
  inv2(g, h) { head(g, 'K — Same', 2); [[false, K.rose, 'Without'], [true, K.blue, 'With']].forEach(([c, col, l], i) => { const x = 255 + i * 490, e = equilibrium(c); g.fillStyle = c ? 'rgba(63,111,216,0.14)' : 'rgba(217,92,126,0.13)'; g.beginPath(); g.roundRect(x - 215, 150, 430, h - 180, 34); g.fill(); const m = 150 + (h - 180) / 2; T(g, l, 56, x, 222, col, 'center'); T(g, `[B] ${fmt.pct(e.B)}`, 62, x, m - 26, K.navy, 'center'); g.fillStyle = K.navy; g.fillRect(x - 130, m, 260, 8); T(g, `[A] ${fmt.pct(e.A)}`, 62, x, m + 70, K.navy, 'center'); T(g, `K = ${fmt.K(keq(c))}`, 88, x, h - 66, col, 'center'); }); equal(g, 500, 150 + (h - 180) / 2, 50); },
  inv3(g, h, lt) { head(g, 'Equilibrium yield — Same', 3); [[false, K.rose, 'Without'], [true, K.blue, 'With']].forEach(([c, col, l], i) => { const x = 255 + i * 490, b = yieldEq(c), y0 = 160, hh = h - 262; g.fillStyle = 'rgba(42,53,86,0.13)'; g.beginPath(); g.roundRect(x - 150, y0, 300, hh, 40); g.fill(); g.save(); g.beginPath(); g.roundRect(x - 150, y0, 300, hh, 40); g.clip(); g.fillStyle = col; g.beginPath(); const yl = y0 + hh * (1 - b); g.moveTo(x - 150, y0 + hh); for (let q = 0; q <= 20; q++) g.lineTo(x - 150 + q * 15, yl + 5 * Math.sin(q * 0.7 + lt * 6)); g.lineTo(x + 150, y0 + hh); g.fill(); g.restore(); g.strokeStyle = K.navy; g.lineWidth = 9; g.beginPath(); g.roundRect(x - 150, y0, 300, hh, 40); g.stroke(); T(g, fmt.yield(b), 104, x, y0 + hh * 0.75, '#fff', 'center'); T(g, l, 56, x, h - 32, col, 'center'); }); equal(g, 500, 160 + (h - 262) * 0.4, 50); },
  inv4(g, h) { head(g, 'ΔG° — Same', 4); const v = deltaG0(false), y0 = 180, y1 = h - 200; [[false, K.rose, 'Without'], [true, K.blue, 'With']].forEach(([c, col, l], i) => { const x = 60 + i * 490; g.fillStyle = K.navy; g.beginPath(); g.roundRect(x, y0, 190, 26, 12); g.fill(); g.beginPath(); g.roundRect(x + 200, y1, 190, 26, 12); g.fill(); T(g, 'A', 58, x + 95, y0 + 88, K.navy, 'center'); T(g, 'B', 58, x + 295, y1 - 22, K.navy, 'center'); arrow(g, x + 215, y0 + 13, x + 215, y1 - 4, col, 16); T(g, fmt.dG(deltaG0(c)), 66, x + 40, (y0 + y1) / 2 + 24, col); T(g, l, 56, x + 195, h - 100, col, 'center'); }); void v; equal(g, 500, (y0 + y1) / 2 - 20, 44); T(g, `kJ/mol, example with K = ${fmt.K(keq(false))}`, 46, 500, h - 28, K.dim, 'center', 700); },
  inv5(g, h, lt, o) {
    head(g, 'Catalyst — Regenerated', 5); const s = cycleAt((lt - 0.05) / (o.dur ?? 1.6)), cy = h * 0.5, S = 128, C = [500, cy], r = Math.min(100, h * 0.13);
    g.fillStyle = s.bound ? 'rgba(195,178,238,0.4)' : 'rgba(42,53,86,0.08)'; g.beginPath(); g.ellipse(...C, 330, r * 1.75, 0, 0, 7); g.fill(); arrow(g, 130, cy + r * 1.95, 870, cy + r * 1.95, K.dim, 9);
    dot(g, ...C, r, K.lilac, K.navy); T(g, 'C', r * 1.2, C[0], C[1] + r * 0.42, K.navy, 'center'); const q = s.substrate, isB = q.species === 'B', px = C[0] + q.x * S * (Math.abs(q.x) < 0.7 ? 1.55 : 1), py = cy - q.y * r * 1.95; dot(g, px, py, r * 0.72, isB ? K.blue : K.rose, K.navy); T(g, q.species, r * 0.85, px, py + r * 0.3, '#fff', 'center');
    const st = ['A + C', 'AC', 'B + C'], x = [180, 500, 820], cur = st.indexOf(s.text), yy = h - 52; st.forEach((u, i) => { if (i === cur) pill(g, u, 72, x[i], yy, K.navy, '#fff', 'center'); else T(g, u, 72, x[i], yy + 2, K.dim, 'center'); }); T(g, '→', 72, 345, yy, K.navy, 'center'); T(g, '→', 72, 655, yy, K.navy, 'center');
  },
};

KIND.cycle = (g, h, lt, o) => KIND.inv5(g, h, lt, o);

const NAMES = { bomi: ['SCIENTIST', 'BOMI', '보미', K.rose], haeon: ['CATALYST', 'HAEON', '하온', K.cat] };
// who is who. sb.roles: [{ t0, t1, big, at: { bomi: [x, y], haeon: [x, y] }, atP }]: big = role titles of the opening split
// screen at fixed places; otherwise a chip that follows each performer's head.
function drawRoles(g, W, H, t, sb, port, heads) {
  const s = Math.min(W, H) / 1080;
  for (const o of sb.roles || []) {
    if (t < o.t0 || t >= o.t1) continue; const a = Math.min(out((t - o.t0) / 0.18), smooth((o.t1 - t) / 0.08 + 0.4));
    if (o.big) { const at = (port && o.atP) || o.at; for (const [id, [x, y, al]] of Object.entries(at)) { const [role, en, ko, c] = NAMES[id], X = x * W + (1 - a) * 40 * s * (al === 'right' ? 1 : -1), Y = y * H; g.save(); g.globalAlpha = a; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.textAlign = al; g.strokeStyle = '#fff'; g.font = `900 ${112 * s}px ${FONT}`; g.lineWidth = 22 * s; g.strokeText(role, X, Y); g.fillStyle = c; g.fillText(role, X, Y); g.font = `800 ${58 * s}px ${FONT}`; g.lineWidth = 14 * s; g.strokeText(`${en}  ${ko}`, X, Y + 74 * s); g.fillStyle = K.navy; g.fillText(`${en}  ${ko}`, X, Y + 74 * s); g.restore(); } continue; }
    for (const [id, p] of heads || []) { if (!p[2] || (o.who && !o.who.includes(id))) continue; const [role, , , c] = NAMES[id], z = (port ? 52 : 44) * s, dx = (o.dx || {})[id] || 0; g.save(); g.globalAlpha = a; g.textBaseline = 'alphabetic'; g.font = `800 ${z}px ${FONT}`; const w = g.measureText(role).width + z * 0.9, x = clamp((p[0] + dx) * W, w / 2 + 14 * s, W - w / 2 - 14 * s), y = clamp(p[1] * H, 80 * s, H); pill(g, role, z, x, y, c, '#fff', 'center'); g.fillStyle = c; g.beginPath(); g.moveTo(x - 13 * s, y + z * 0.36); g.lineTo(x + 13 * s, y + z * 0.36); g.lineTo(x, y + z * 0.72); g.fill(); g.restore(); }
  }
}
// the live race: the same reaction clock in both halves of a split screen, with and without the catalyst
function drawRace(g, W, H, t, sb, port) {
  const s = Math.min(W, H) / 1080;
  for (const o of sb.race || []) {
    if (t < o.t0 || t >= o.t1) continue; const tau = Math.max(0, t - o.at) * o.k, f = smooth((t - o.at) / 0.25);
    [[false, K.rose, 'Without catalyst'], [true, K.blue, 'With catalyst']].forEach(([cat, c, l], i) => {
      const cx = port ? W / 2 : W * (0.25 + 0.5 * i), w = (port ? W * 0.9 : W * 0.44), x = cx - w / 2, y = port ? H * (0.035 + 0.405 * i) : H * 0.05, h = 196 * s, b = composition(tau, cat).B;
      g.save(); g.textBaseline = 'alphabetic'; g.shadowColor = 'rgba(42,53,86,0.3)'; g.shadowBlur = 20 * s; g.fillStyle = K.paper; g.beginPath(); g.roundRect(x, y, w, h, 30 * s); g.fill(); g.shadowColor = 'transparent';
      T(g, l, 58 * s, x + 34 * s, y + 80 * s, c); T(g, 'B ' + fmt.pct(b), 74 * s, x + w - 34 * s, y + 86 * s, c, 'right');
      const bw = w - 68 * s; g.fillStyle = 'rgba(42,53,86,0.16)'; g.beginPath(); g.roundRect(x + 34 * s, y + 118 * s, bw, 44 * s, 22 * s); g.fill(); g.fillStyle = c; g.beginPath(); g.roundRect(x + 34 * s, y + 118 * s, Math.max(44 * s, bw * b), 44 * s, 22 * s); g.fill(); g.fillStyle = K.navy; g.fillRect(x + 34 * s + bw * equilibrium(cat).B - 4 * s, y + 108 * s, 8 * s, 64 * s);
      if (cat && f > 0) { g.globalAlpha = f; const q = 1 + 0.25 * Math.max(0, 1 - (t - o.at) / 0.3), X = port ? W * 0.17 : W * 0.578, Y = port ? H * 0.62 : H * 0.5; TO(g, `${MODEL.gain}×`, 150 * s * q, X, Y, K.blue, 900); TO(g, 'faster', 62 * s, X, Y + 68 * s, K.blue, 800); }
      g.restore(); });
  }
}

export function drawCatalyst(ctx, W, H, t, sb, layout, heads) {
  const port = layout === 'portrait'; drawRoles(ctx, W, H, t, sb, port, heads); drawRace(ctx, W, H, t, sb, port);
  for (const o of sb.panels || []) {
    if (t < o.t0 || t >= o.t1) continue; const lt = t - o.t0, R = panelRect(W, H, layout, o.side), u = R.w / 1000, k = o.cut ? 1 : out(lt / 0.16), g = ctx;
    g.save(); g.globalAlpha = k; g.shadowColor = 'rgba(42,53,86,0.35)'; g.shadowBlur = 26 * u; g.shadowOffsetY = 8 * u; g.fillStyle = K.paper; g.beginPath(); g.roundRect(R.x, R.y, R.w, R.h, 34 * u); g.fill(); g.shadowColor = 'transparent'; g.lineWidth = 7 * u; g.strokeStyle = o.color || K.blue; g.stroke();
    g.translate(R.x, R.y); g.scale(u, u); g.textBaseline = 'alphabetic'; KIND[o.kind](g, R.h / u, lt, o); g.restore();
  }
  const s = port ? W / 1080 * 1.3 : H / 1080;
  for (const o of sb.catTags || []) { // large chip over a live shot
    if (t < o.t0 || t >= o.t1 || (o.only && o.only !== layout)) continue; const a = Math.min(out((t - o.t0) / 0.2), smooth((o.t1 - t) / 0.12)), y = (port ? H * 0.115 : H * 0.125); let size = 62 * s; ctx.save(); ctx.globalAlpha = a; ctx.textBaseline = 'alphabetic';
    ctx.font = `800 ${size}px ${FONT}`; let w = ctx.measureText(o.en).width + size * 0.9; const fit = Math.min(1, W * 0.9 / w); size *= fit; w *= fit; const x = port ? (W - w) / 2 : o.place === 'tr' ? W - 70 * s - w : 70 * s; pill(ctx, o.en, size, x, y, o.color || K.blue, o.fg || '#fff'); ctx.restore();
  }
  const ic = sb.invRow; if (ic && t >= ic.t0 && t < ic.t1) { // five invariants light one after another
    const L = ['ΔH', 'K', 'Yield', 'ΔG°', 'Cat.'], a = Math.min(out((t - ic.t0) / 0.25), smooth((ic.t1 - t) / 0.2)), r = port ? W * 0.076 : H * 0.074, gap = port ? W * 0.186 : H * 0.182; ctx.save(); ctx.globalAlpha = a; ctx.textBaseline = 'alphabetic';
    L.forEach((l, i) => { const k = out((t - ic.at[i]) / 0.22), x = port ? W / 2 + (i - 2) * gap : W * 0.925, y = port ? H * 0.135 : H * 0.5 + (i - 2) * gap; /* landscape: a column beside the dancers, never over their heads */ ctx.save(); ctx.translate(x, y); const q = 1 + 0.18 * Math.max(0, 1 - Math.abs((t - ic.at[i] - 0.12) / 0.16)); ctx.scale(q, q); ctx.shadowColor = 'rgba(42,53,86,0.4)'; ctx.shadowBlur = r * 0.2; dot(ctx, 0, 0, r, k > 0.5 ? [K.rose, K.blue, K.lilac, K.navy, K.blue][i] : K.paper, K.navy); ctx.shadowColor = 'transparent'; T(ctx, l, r * (l.length > 4 ? 0.52 : 0.66), 0, r * 0.2, k > 0.5 && i !== 2 ? '#fff' : K.navy, 'center'); if (k > 0) { ctx.globalAlpha *= k; dot(ctx, r * 0.74, -r * 0.72, r * 0.32, '#fff', K.navy); T(ctx, '=', r * 0.56, r * 0.74, -r * 0.53, K.navy, 'center'); } ctx.restore(); }); ctx.restore();
  }
  const ti = sb.endTitle; if (ti && t >= ti.t0) { const a = out((t - ti.t0) / 0.45), y = port ? H * 0.15 : H * 0.175, z = port ? W / 1080 : H / 1080, big = (port ? 196 : 190) * z; ctx.save(); ctx.globalAlpha = a; ctx.textBaseline = 'alphabetic'; ctx.shadowColor = 'rgba(42,53,86,0.3)'; ctx.shadowBlur = 12 * z; ctx.shadowOffsetY = 4 * z;
    ctx.letterSpacing = `${12 * z}px`; TO(ctx, 'SHORTCUT', 60 * z, W / 2 + 6 * z, y - 118 * z, K.rose, 800); ctx.letterSpacing = `${3 * z}px`; TO(ctx, 'CATALYST', big, W / 2 + 1.5 * z, y + 52 * z, K.navy, 900); ctx.letterSpacing = `${8 * z}px`; TO(ctx, 'STEM POP', 40 * z, W / 2 + 4 * z, y + 116 * z, K.cat, 700); ctx.restore(); }
}
