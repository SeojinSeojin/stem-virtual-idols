// Episode-specific drawings for mystery panels: name(p, age, W, H, options, look)
import { clamp, out, ramp, smooth } from './core.js';
const INK = '#141414', PAPER = '#FFFDF3';
function face(p, x, y, r, time, c) { const [h, m] = time.split(':').map(Number); p.circle(x, y, r, PAPER, { st: INK, lw: 12 }); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; p.line(x + r * 0.8 * Math.sin(a), y - r * 0.8 * Math.cos(a), x + r * 0.9 * Math.sin(a), y - r * 0.9 * Math.cos(a), INK, i % 3 ? 5 : 12); } const ha = (h % 12 + m / 60) * Math.PI / 6, ma = m * Math.PI / 30; p.line(x, y, x + r * 0.48 * Math.sin(ha), y - r * 0.48 * Math.cos(ha), INK, 17); p.line(x, y, x + r * 0.74 * Math.sin(ma), y - r * 0.74 * Math.cos(ma), c, 11); p.circle(x, y, 13, INK); }
export const mirrorOf = (s) => { const [h, m] = s.split(':').map(Number), v = (720 - ((h % 12) * 60 + m) + 720) % 720, H = Math.floor(v / 60) || 12; return `${H}:${String(v % 60).padStart(2, '0')}`; };
function cup(p, x, y, s, turn) { // turn 0 = upside down, 1 = upright
  p.group({ x, y, r: (1 - turn) * Math.PI, s }, () => { p.poly([[-52, -66], [52, -66], [38, 66], [-38, 66]], PAPER, { st: INK, lw: 9 }); p.circle(0, -66, 52, turn > 0.5 ? '#BDB9AE' : PAPER, { ry: 13, st: INK, lw: 8 }); p.line(-46, 10, 46, 10, INK, 6); }); }
export const SKETCH = {
  mirrorClock(p, age, W, H, o, look) {
    const cy = H * 0.6, r = Math.min(H * 0.27, 220); if (!o.solve) { p.rect(W * 0.5 - 330, cy - r - 60, 660, 2 * r + 120, '#FFFFFF', { st: INK, lw: 16 }); p.rect(W * 0.5 - 300, cy - r - 30, 600, 2 * r + 60, '#DEDBD2'); p.poly([[W * 0.5 - 300, cy + r + 30], [W * 0.5 - 60, cy - r - 30], [W * 0.5 + 40, cy - r - 30], [W * 0.5 - 200, cy + r + 30]], '#EDEBE4'); face(p, W * 0.5, cy, r * 0.9, o.seen, look.accent); return; }
    const u = ramp(age, 0.8, 1.6); p.line(W / 2, cy - r - 40, W / 2, cy + r + 70, look.accent, 7, { dash: [22, 16] }); face(p, W * 0.26, cy, r * 0.86, o.seen, look.accent); p.text('거울 속', W * 0.26, cy + r * 0.86 + 14, { f: 'do', s: 48, a: 'center' }); p.group({ a: u, x: (1 - u) * -W * 0.2 }, () => { face(p, W * 0.74, cy, r * 0.86, mirrorOf(o.seen), look.accent); p.text('실제', W * 0.74, cy + r * 0.86 + 14, { f: 'do', s: 48, a: 'center', c: look.accent }); });
  },
  cups(p, age, W, H, o) {
    const n = o.up.length, s = Math.min(1, W / 1080) * 1.02, y = H * (o.y || 0.6); p.rect(0, y + 72 * s, W, H, '#BDB9AE'); p.line(0, y + 72 * s, W, y + 72 * s, INK, 8);
    o.up.forEach((v, i) => { let turn = v; (o.moves || []).forEach((m, j) => { if (m.includes(i)) turn = Math.abs(turn - smooth((age - 1.0 - j * 0.85) / 0.4)); }); const lift = turn > 0 && turn < 1 ? Math.sin(turn * Math.PI) * 60 : 0; cup(p, W * (0.5 + (i - (n - 1) / 2) * 0.13), y - lift, s, turn); });
    const done = (o.moves || []).filter((_, j) => age > 1.4 + j * 0.85).length; if (o.moves) p.text(`바로 선 컵 ${done * 2}개`, W / 2, H * 0.78, { f: 'do', s: 66, a: 'center', max: W * 0.9 });
  },
  cupsRule(p, age, W, H, o, look) {
    const R = [['둘 다 엎어진 컵', [0, 0], [1, 1], '+2'], ['하나씩 섞인 컵', [1, 0], [0, 1], '0'], ['둘 다 바로 선 컵', [1, 1], [0, 0], '−2']]; R.forEach(([t, a, b, d], i) => { const u = clamp((age - 0.2 - i * 0.9) / 0.3); if (!u) return; p.group({ a: u, x: (1 - out(u)) * 60 }, () => { const y = H * (0.18 + i * 0.28); p.text(t, 56, y, { f: 'do', s: 50, va: 'mid', max: 320 }); a.forEach((v, j) => cup(p, 430 + j * 88, y, 0.66, v)); p.arrow(576, y, 652, y, INK, 9, 28); b.forEach((v, j) => cup(p, 708 + j * 88, y, 0.66, v)); p.text(d, W - 34, y, { f: 'gas', s: 58, c: look.accent, a: 'right', va: 'mid' }); }); });
  },
};
