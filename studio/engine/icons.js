// Small flat objects for observation games, each in a 100x100 box centred on 0,0. c = main colour. turn: looks different after a quarter turn
const K = '#14182B', L = '#FFFDF4', o = (lw = 6) => ({ st: K, lw });
export const ICON = {
  apple: { name: '사과', turn: true, f: (p, c) => { p.path('M0 -18 C-40 -40 -48 8 -26 34 C-14 48 -6 40 0 38 C6 40 14 48 26 34 C48 8 40 -40 0 -18 Z', c, o()); p.line(0, -18, 6, -40, K, 7); p.path('M8 -30 Q26 -48 38 -34 Q24 -22 8 -30 Z', '#2C9A6B', o(5)); } },
  star: { name: '별', f: (p, c) => p.poly(Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 20 : 46; return [r * Math.cos(a), r * Math.sin(a)]; }), c, o()) },
  flask: { name: '플라스크', turn: true, f: (p, c) => { p.path('M-13 -44 L-13 -12 L-40 34 Q-44 44 -32 44 L32 44 Q44 44 40 34 L13 -12 L13 -44 Z', L, o()); p.path('M-26 12 L-40 36 Q-43 44 -32 44 L32 44 Q43 44 40 36 L26 12 Z', c); p.path('M-13 -44 L-13 -12 L-40 34 Q-44 44 -32 44 L32 44 Q44 44 40 34 L13 -12 L13 -44 Z', null, o()); p.line(-20, -44, 20, -44, K, 8); } },
  note: { name: '음표', turn: true, f: (p, c) => { p.circle(-22, 30, 16, c, { ry: 12, ...o(6) }); p.circle(24, 22, 16, c, { ry: 12, ...o(6) }); p.poly([[-8, 28], [-8, -34], [38, -44], [38, 20]], null, { st: K, lw: 8, open: true }); p.line(-8, -22, 38, -32, K, 10); } },
  key: { name: '열쇠', turn: true, f: (p, c) => { p.line(0, -4, 0, 44, K, 20); p.line(0, 40, 22, 40, K, 16); p.line(0, 22, 18, 22, K, 16); p.line(0, -4, 0, 42, c, 9); p.line(0, 40, 20, 40, c, 6); p.line(0, 22, 16, 22, c, 6); p.circle(0, -24, 22, c, o()); p.circle(0, -24, 8, L, o(5)); } },
  cup: { name: '컵', turn: true, f: (p, c) => { p.circle(30, 0, 17, null, { st: K, lw: 15 }); p.circle(30, 0, 17, null, { st: c, lw: 6 }); p.rect(-38, -30, 62, 66, c, { r: [4, 4, 18, 18], ...o() }); p.rect(-38, -8, 62, 14, L); p.rect(-38, -30, 62, 66, null, { r: [4, 4, 18, 18], ...o() }); } },
  book: { name: '책', turn: true, f: (p, c) => { p.rect(-32, -42, 64, 84, c, { r: 4, ...o() }); p.rect(-20, -28, 40, 22, L, o(4)); p.line(-22, -42, -22, 42, K, 5); } },
  planet: { name: '행성', turn: true, f: (p, c) => { p.circle(0, 0, 30, c, o()); p.circle(0, 0, 50, null, { ry: 13, rot: -0.35, st: K, lw: 11 }); p.circle(0, 0, 50, null, { ry: 13, rot: -0.35, st: L, lw: 4 }); p.g.save(); p.g.beginPath(); p.g.rect(-60, -60, 120, 54); p.g.clip(); p.circle(0, 0, 30, c, o()); p.g.restore(); } },
  bulb: { name: '전구', turn: true, f: (p, c) => { p.path('M-16 18 C-46 -6 -32 -46 0 -46 C32 -46 46 -6 16 18 Z', c, o()); p.rect(-15, 18, 30, 24, '#B8BCC9', { r: 5, ...o() }); p.line(-15, 30, 15, 30, K, 4); } },
  fish: { name: '물고기', turn: true, f: (p, c) => { p.poly([[22, 0], [46, -24], [46, 24]], c, o()); p.circle(-8, 0, 36, c, { ry: 24, ...o() }); p.circle(-26, -5, 5, K); } },
  leaf: { name: '잎', turn: true, f: (p, c) => { p.path('M-34 36 C-46 -20 -6 -46 40 -42 C44 6 16 44 -34 36 Z', c, o()); p.line(-42, 44, 18, -20, K, 5); } },
  umbrella: { name: '우산', turn: true, f: (p, c) => { p.line(0, -34, 0, 34, K, 7); p.circle(10, 34, 10, null, { a0: 0, a1: Math.PI, st: K, lw: 7 }); p.path('M-46 -4 C-40 -56 40 -56 46 -4 Q34 -14 23 -4 Q12 -14 0 -4 Q-12 -14 -23 -4 Q-34 -14 -46 -4 Z', c, o()); } },
  gift: { name: '선물', turn: true, f: (p, c) => { p.rect(-38, -14, 76, 56, c, o()); p.rect(-9, -14, 18, 56, L, o(4)); p.rect(-44, -28, 88, 20, c, o()); p.path('M0 -28 C-34 -58 -34 -26 0 -28 C34 -58 34 -26 0 -28', L, o(5)); } },
  heart: { name: '하트', turn: true, f: (p, c) => p.path('M0 42 C-60 0 -40 -46 -4 -26 L0 -22 L4 -26 C40 -46 60 0 0 42 Z', c, o()) },
};
export const COLORS = { red: '#E8364F', blue: '#2F6BE4', green: '#2C9A6B', gold: '#F6A81C', white: '#FFFDF4' };
export const icon = (p, id, x, y, s, c, r = 0) => p.group({ x, y, s: s / 100, r }, () => ICON[id].f(p, COLORS[c] || c));
