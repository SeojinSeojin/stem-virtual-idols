// Flat printed backgrounds for comedy and webcomic panels. Each set is drawn in a 1000-wide local space; `P` is the skin's palette, so the
// same room can be a colour print or black-and-white manga. P: { wall, wall2, floor, line, a, b, c, dark, light }
import { rng, hash } from './core.js';
const S = {
  classroom(p, H, P) {
    p.rect(0, 0, 1000, H, P.wall); p.rect(0, H * 0.7, 1000, H * 0.3, P.floor); p.line(0, H * 0.7, 1000, H * 0.7, P.line, 6);
    p.rect(90, H * 0.12, 620, H * 0.4, P.a, { st: P.line, lw: 14 }); p.line(130, H * 0.2, 420, H * 0.2, P.light, 6); p.line(130, H * 0.27, 540, H * 0.27, P.light, 6); p.poly([[470, H * 0.44], [560, H * 0.33], [650, H * 0.44]], null, { st: P.light, lw: 6 });
    p.rect(130, H * 0.52, 540, 16, P.line); p.rect(780, H * 0.08, 170, H * 0.42, P.b, { st: P.line, lw: 10 }); p.line(865, H * 0.08, 865, H * 0.5, P.line, 8); p.line(780, H * 0.28, 950, H * 0.28, P.line, 8);
    for (const x of [60, 390, 720]) { p.poly([[x, H * 0.84], [x + 230, H * 0.84], [x + 250, H * 0.9], [x - 20, H * 0.9]], P.wall2, { st: P.line, lw: 6 }); p.line(x + 10, H * 0.9, x + 10, H, P.line, 8); p.line(x + 220, H * 0.9, x + 220, H, P.line, 8); }
  },
  room(p, H, P) {
    p.rect(0, 0, 1000, H, P.wall); p.rect(0, H * 0.76, 1000, H * 0.24, P.floor); p.line(0, H * 0.76, 1000, H * 0.76, P.line, 6);
    p.rect(600, H * 0.1, 300, H * 0.34, P.dark, { st: P.line, lw: 12 }); p.circle(810, H * 0.19, 34, P.light); for (const [x, y] of [[650, 0.17], [700, 0.32], [860, 0.36], [740, 0.22]]) p.circle(x, H * y, 5, P.light); p.line(750, H * 0.1, 750, H * 0.44, P.line, 8);
    p.rect(80, H * 0.18, 330, 18, P.line); [[96, 34, 0.11, P.a], [134, 28, 0.13, P.b], [166, 40, 0.1, P.c], [210, 26, 0.12, P.a], [330, 60, 0.07, P.b]].forEach(([x, w, h, c]) => p.rect(x, H * (0.18 - h), w, H * h, c, { st: P.line, lw: 5 }));
    p.rect(40, H * 0.64, 620, 24, P.wall2, { st: P.line, lw: 6 }); p.line(80, H * 0.64 + 24, 80, H, P.line, 12); p.line(620, H * 0.64 + 24, 620, H, P.line, 12);
    p.poly([[110, H * 0.5], [190, H * 0.44], [240, H * 0.5]], P.c, { st: P.line, lw: 6 }); p.line(180, H * 0.5, 180, H * 0.64, P.line, 8); p.rect(330, H * 0.5, 230, H * 0.13, P.dark, { st: P.line, lw: 8, r: 8 });
  },
  practice(p, H, P) {
    p.rect(0, 0, 1000, H, P.wall); p.poly([[0, H * 0.72], [1000, H * 0.72], [1000, H], [0, H]], P.floor); for (let i = -4; i <= 12; i++) p.line(500 + (i - 4) * 130, H * 0.72, 500 + (i - 4) * 260, H, P.line, 3);
    for (let i = 0; i < 4; i++) { p.rect(30 + i * 240, H * 0.12, 226, H * 0.56, P.b, { st: P.line, lw: 7 }); p.poly([[60 + i * 240, H * 0.6], [170 + i * 240, H * 0.16], [215 + i * 240, H * 0.16], [105 + i * 240, H * 0.6]], P.light); }
    p.line(0, H * 0.48, 1000, H * 0.48, P.line, 12); p.rect(0, H * 0.04, 1000, 22, P.a); for (let i = 0; i < 5; i++) p.rect(70 + i * 200, H * 0.04, 90, 34, P.c, { st: P.line, lw: 5 });
  },
  hall(p, H, P) {
    p.rect(0, 0, 1000, H, P.wall); p.poly([[0, H], [360, H * 0.6], [640, H * 0.6], [1000, H]], P.floor); p.rect(360, H * 0.26, 280, H * 0.34, P.light, { st: P.line, lw: 6 });
    for (const s of [1, -1]) { const X = (u) => 500 + s * u; p.line(X(500), 0, X(140), H * 0.26, P.line, 6); p.line(X(500), H, X(140), H * 0.6, P.line, 6); p.poly([[X(450), H * 0.18], [X(330), H * 0.24], [X(330), H * 0.8], [X(450), H * 0.94]], P.a, { st: P.line, lw: 7 }); p.poly([[X(270), H * 0.28], [X(205), H * 0.31], [X(205), H * 0.67], [X(270), H * 0.74]], P.b, { st: P.line, lw: 6 }); }
    p.rect(470, H * 0.33, 60, H * 0.27, P.c, { st: P.line, lw: 6 });
  },
  cafe(p, H, P) {
    p.rect(0, 0, 1000, H, P.wall); p.rect(0, H * 0.72, 1000, H * 0.28, P.floor); p.rect(60, H * 0.12, 420, H * 0.42, P.b, { st: P.line, lw: 12 }); p.line(270, H * 0.12, 270, H * 0.54, P.line, 8); p.circle(180, H * 0.44, 60, P.a); p.circle(370, H * 0.4, 80, P.a);
    p.poly([[40, H * 0.1], [500, H * 0.1], [540, H * 0.19], [0, H * 0.19]], P.c, { st: P.line, lw: 7 }); for (let i = 0; i < 6; i++) p.poly([[45 + i * 76, H * 0.1], [83 + i * 76, H * 0.1], [84 + i * 88 - 40, H * 0.19], [40 + i * 88 - 40, H * 0.19]], P.light);
    p.rect(580, H * 0.14, 360, H * 0.3, P.dark, { st: P.line, lw: 10 }); [0.2, 0.26, 0.32, 0.38].forEach((y, i) => { p.line(620, H * y, 760 - i * 14, H * y, P.light, 6); p.line(850, H * y, 900, H * y, P.c, 6); });
    for (const x of [650, 850]) { p.line(x, 0, x, H * 0.05, P.line, 5); p.circle(x, H * 0.07, 30, P.c, { st: P.line, lw: 5 }); } p.rect(0, H * 0.8, 1000, 26, P.wall2, { st: P.line, lw: 6 });
  },
  street(p, H, P) {
    p.rect(0, 0, 1000, H, P.dark); const R = rng(5); for (let i = 0; i < 7; i++) { const x = i * 150 - 20, h = H * (0.32 + 0.24 * R()); p.rect(x, H * 0.72 - h, 142, h, i % 2 ? P.a : P.wall2, { st: P.line, lw: 6 }); for (let a = 0; a < 3; a++) for (let b = 0; b < 7; b++) if (R() > 0.45 && b * 62 + 40 < h) p.rect(x + 18 + a * 40, H * 0.72 - h + 24 + b * 62, 26, 34, P.win || P.light); }
    p.rect(0, H * 0.72, 1000, H * 0.28, P.floor); p.line(0, H * 0.72, 1000, H * 0.72, P.line, 7); for (let i = 0; i < 5; i++) p.rect(60 + i * 210, H * 0.86, 120, 16, P.light); p.circle(840, H * 0.12, 56, P.c); p.line(120, H * 0.3, 120, H * 0.86, P.line, 14); p.line(120, H * 0.3, 210, H * 0.3, P.line, 12); p.poly([[180, H * 0.3], [250, H * 0.3], [235, H * 0.33], [195, H * 0.33]], P.c);
  },
  store(p, H, P) {
    p.rect(0, 0, 1000, H, P.light); p.rect(0, 0, 1000, H * 0.09, P.a); p.rect(0, H * 0.09, 1000, H * 0.03, P.c); p.rect(0, H * 0.8, 1000, H * 0.2, P.floor); const R = rng(9), C = [P.a, P.b, P.c, P.wall2];
    for (let r = 0; r < 4; r++) { const y = H * (0.3 + r * 0.155); for (let x = 30; x < 960;) { const w = 34 + 44 * R(), h = H * (0.06 + 0.05 * R()); p.rect(x, y - h, w, h, C[Math.floor(R() * 4)], { st: P.line, lw: 4, r: R() > 0.5 ? 10 : 0 }); x += w + 12; } p.rect(0, y, 1000, 18, P.wall2, { st: P.line, lw: 5 }); }
  },
  library(p, H, P) {
    p.rect(0, 0, 1000, H, P.wall); p.rect(0, H * 0.78, 1000, H * 0.22, P.floor); const R = rng(3), C = [P.a, P.b, P.c, P.wall2, P.dark];
    for (const x0 of [30, 520]) { p.rect(x0, H * 0.06, 450, H * 0.74, P.wall2, { st: P.line, lw: 12 }); for (let r = 0; r < 4; r++) { const y = H * (0.24 + r * 0.18); for (let x = x0 + 16; x < x0 + 410;) { const w = 20 + 24 * R(), h = H * (0.1 + 0.045 * R()); p.rect(x, y - h, w, h, C[Math.floor(R() * 5)], { st: P.line, lw: 3 }); x += w + 2; } p.rect(x0, y, 450, 12, P.line); } }
  },
  stage(p, H, P) {
    p.rect(0, 0, 1000, H, P.dark); for (const [x, c, d] of [[150, P.a, 160], [500, P.c, 0], [850, P.b, -160]]) p.group({ a: 0.55 }, () => p.poly([[x - 20, 0], [x + 20, 0], [x + d + 190, H * 0.8], [x + d - 190, H * 0.8]], c)); p.rect(0, H * 0.78, 1000, H * 0.22, P.floor); p.line(0, H * 0.78, 1000, H * 0.78, P.light, 8);
    for (let i = 0; i < 11; i++) p.circle(i * 100, H * 0.99, 60, P.line); p.rect(0, 0, 1000, H * 0.05, P.line); for (let i = 0; i < 9; i++) p.circle(60 + i * 110, H * 0.055, 22, P.light, { st: P.line, lw: 6 });
  },
  roof(p, H, P) {
    p.rect(0, 0, 1000, H, P.b); for (const [x, y, s] of [[180, 0.16, 1], [700, 0.1, 1.3], [480, 0.3, 0.8]]) for (const [dx, dy, r] of [[0, 0, 60], [60, -20, 70], [130, 4, 54]]) p.circle(x + dx * s, H * y + dy * s, r * s, P.light); p.rect(0, H * 0.74, 1000, H * 0.26, P.floor);
    for (let x = 0; x <= 1000; x += 62) p.line(x, H * 0.5, x, H * 0.74, P.line, 6); p.line(0, H * 0.5, 1000, H * 0.5, P.line, 12); p.line(0, H * 0.62, 1000, H * 0.62, P.line, 6); p.line(0, H * 0.74, 1000, H * 0.74, P.line, 9);
  },
  // emotion backdrops
  burst(p, H, P) { p.rect(0, 0, 1000, H, P.c); const R = rng(hash('burst')), cx = 500, cy = H * 0.5, L = 1000 + H; for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, w = 0.05 + 0.05 * R(); p.poly([[cx, cy], [cx + L * Math.cos(a - w), cy + L * Math.sin(a - w)], [cx + L * Math.cos(a + w), cy + L * Math.sin(a + w)]], P.light); } },
  speed(p, H, P) { p.rect(0, 0, 1000, H, P.light); const R = rng(77); for (let i = 0; i < 90; i++) { const a = R() * 7, r0 = 330 + 190 * R(), L = 1000 + H, w = 0.004 + 0.012 * R(); p.poly([[500 + r0 * Math.cos(a), H * 0.5 + r0 * 1.2 * Math.sin(a)], [500 + L * Math.cos(a - w), H * 0.5 + L * Math.sin(a - w)], [500 + L * Math.cos(a + w), H * 0.5 + L * Math.sin(a + w)]], P.line); } },
  gloom(p, H, P) { p.rect(0, 0, 1000, H, P.dark); for (let i = 0; i < 26; i++) p.line(20 + i * 40, 0, 20 + i * 40, H * (0.25 + 0.2 * ((i * 7) % 5) / 5), P.wall2, 5); },
  flat(p, H, P) { p.rect(0, 0, 1000, H, P.a); },
  tone(p, H, P) { p.rect(0, 0, 1000, H, P.light); p.dots(0, 0, 1000, H, P.b, { gap: 34, r0: 2, r1: 12 }); },
};
export const SET_NAMES = Object.keys(S);
export function drawSet(p, name, x, y, w, h, P) { if (!S[name]) throw new Error(`unknown set "${name}"`); const s = w / 1000; p.group({ x, y, s, clip: [0, 0, 1000, h / s] }, () => S[name](p, h / s, P)); }
export const SKIN = {
  pop: { wall: '#FFF3DC', wall2: '#F2C879', floor: '#E8A35B', line: '#1B1B1F', a: '#2F8F83', b: '#BFE3EE', c: '#E8364F', dark: '#23305E', light: '#FFFFFF' },
  ink: { wall: '#F3F1EA', wall2: '#D9D6CC', floor: '#BDB9AE', line: '#141414', a: '#8E8B83', b: '#DEDBD2', c: '#A9A59A', dark: '#2A2A2C', light: '#FFFFFF' },
};
