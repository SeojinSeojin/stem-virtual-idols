// UP & DOWN (삼각함수): crisp 2-D math overlays (docs/SINCOS_DIRECTION.md).
// Everything is drawn into the output canvas at render resolution (sharp at 4K): a tiny typesetter for
// fractions, radicals and exponents, "math cards" (storyboard `mcards`, drawn beside the performers on most
// shots so the formula is always readable) and the full teaching boards (storyboard `inserts`).
// Colour code used everywhere in the MV (props_trig.js uses the same values):
//   높이 / opposite / sin = rose (BOMI)   밑변 / adjacent / cos = sky blue (SEOL)   빗변 / hypotenuse = white
//   tan = gold   angle θ = gold arc
// All values are exact: sin 30° = √1/2 = 1/2, sin 45° = √2/2, sin 60° = √3/2, cos reversed, tan = √3/3, 1, √3.
import { card, COL } from './hud.js';

export const TC = { sin: '#ff8fbf', cos: '#7cc4ff', hyp: '#f4f2ff', tan: '#ffd77a', ang: '#ffd77a', dim: 'rgba(235,232,255,0.62)', ink: '#ffffff' };
const FONT = "Pretendard, 'Noto Sans CJK KR', 'DejaVu Sans', sans-serif";
const MFONT = "'Noto Serif', 'DejaVu Serif', Pretendard, serif";   // θ and variables (italic serif)
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const pop = (t, t0, d = 0.28) => (t0 === undefined ? 1 : ease((t - t0) / d));

// ---------------- typesetter ----------------
// node: string | {t:'row', c:[]} | {t:'frac', n, d} | {t:'sqrt', c} | {t:'sup', b, e} | {t:'st', c, color, a, w, it, glow}
export const R = (...c) => ({ t: 'row', c });
export const Fr = (n, d) => ({ t: 'frac', n, d });
export const Sq = (c) => ({ t: 'sqrt', c });
export const Sup = (b, e) => ({ t: 'sup', b, e });
export const St = (c, o = {}) => ({ t: 'st', c, ...o });
export const G = (w) => ({ t: 'gap', w });
const TH = St('θ', { it: true });

function setFont(ctx, size, st) {
  const it = st.it ? 'italic ' : '';
  ctx.font = `${it}${st.w || 700} ${Math.round(size)}px ${st.it ? MFONT : FONT}`;
}
// returns {w, a, d, draw(x, y)} with y = baseline
export function lay(ctx, node, size, st = { color: '#fff', a: 1, w: 700 }) {
  if (node === null || node === undefined) return { w: 0, a: 0, d: 0, draw() {} };
  if (typeof node === 'string' || typeof node === 'number') {
    const s = String(node); setFont(ctx, size, st); const w = ctx.measureText(s).width;
    return { w, a: size * 0.74, d: size * 0.22, draw(x, y) {
      if (st.a <= 0.002) return;
      ctx.save(); setFont(ctx, size, st); ctx.globalAlpha *= st.a; ctx.fillStyle = st.color; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      if (st.glow) { ctx.shadowColor = st.color; ctx.shadowBlur = size * 0.35 * st.glow; }
      ctx.fillText(s, x, y); ctx.restore();
    } };
  }
  if (node.t === 'st') return lay(ctx, node.c, size, { ...st, ...Object.fromEntries(Object.entries({ color: node.color, w: node.w, it: node.it, glow: node.glow }).filter(([, v]) => v !== undefined)), a: st.a * (node.a ?? 1) });
  if (node.t === 'gap') return { w: node.w * size, a: 0, d: 0, draw() {} };
  if (node.t === 'row') {
    const ch = node.c.map((c) => lay(ctx, c, size, st));
    const w = ch.reduce((s, c) => s + c.w, 0), a = Math.max(0, ...ch.map((c) => c.a)), d = Math.max(0, ...ch.map((c) => c.d));
    return { w, a, d, draw(x, y) { let xx = x; for (const c of ch) { c.draw(xx, y); xx += c.w; } } };
  }
  if (node.t === 'frac') {
    const fs = size * 0.86, n = lay(ctx, node.n, fs, st), d = lay(ctx, node.d, fs, st);
    const pad = size * 0.14, w = Math.max(n.w, d.w) + pad * 2, axis = size * 0.3, gap = size * 0.14, th = Math.max(1.5, size * 0.055);
    return { w: w + size * 0.08, a: axis + gap + n.d + n.a, d: -axis + gap + d.a + d.d + th, draw(x, y) {
      n.draw(x + (w - n.w) / 2, y - axis - gap - n.d);
      d.draw(x + (w - d.w) / 2, y - axis + gap + d.a + th);
      if (st.a > 0.002) { ctx.save(); ctx.globalAlpha *= st.a; ctx.fillStyle = st.color; if (st.glow) { ctx.shadowColor = st.color; ctx.shadowBlur = size * 0.3; } ctx.fillRect(x + size * 0.04, y - axis - th / 2, w, th); ctx.restore(); }
    } };
  }
  if (node.t === 'sqrt') {
    const b = lay(ctx, node.c, size, st), sw = size * 0.52, top = b.a + size * 0.12, th = Math.max(1.5, size * 0.055);
    return { w: sw + b.w + size * 0.06, a: top + th, d: b.d, draw(x, y) {
      if (st.a > 0.002) {
        ctx.save(); ctx.globalAlpha *= st.a; ctx.strokeStyle = st.color; ctx.lineWidth = th; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        if (st.glow) { ctx.shadowColor = st.color; ctx.shadowBlur = size * 0.3; }
        ctx.beginPath(); ctx.moveTo(x + sw * 0.06, y - size * 0.28); ctx.lineTo(x + sw * 0.26, y - size * 0.36); ctx.lineTo(x + sw * 0.52, y + b.d * 0.6);
        ctx.lineTo(x + sw * 0.92, y - top); ctx.lineTo(x + sw + b.w + size * 0.04, y - top); ctx.stroke(); ctx.restore();
      }
      b.draw(x + sw, y);
    } };
  }
  if (node.t === 'sub') {   // subscript (Differentiate Me)
    const b = lay(ctx, node.b, size, st), e = lay(ctx, node.e, size * 0.6, st), drop = size * 0.2;
    return { w: b.w + e.w + size * 0.04, a: b.a, d: Math.max(b.d, drop + e.d), draw(x, y) { b.draw(x, y); e.draw(x + b.w + size * 0.03, y + drop); } };
  }
  if (node.t === 'under') { // operator with an under-script, e.g. lim over "Δx→0"
    const b = lay(ctx, node.b, size, st), u = lay(ctx, node.u, size * 0.5, st), w = Math.max(b.w, u.w), gap = size * 0.12;
    return { w: w + size * 0.12, a: b.a, d: b.d + gap + u.a + u.d, draw(x, y) { b.draw(x + (w - b.w) / 2, y); u.draw(x + (w - u.w) / 2, y + b.d + gap + u.a); } };
  }
  if (node.t === 'sup') {
    const b = lay(ctx, node.b, size, st), e = lay(ctx, node.e, size * 0.6, st), rise = size * 0.42;
    return { w: b.w + e.w + size * 0.04, a: Math.max(b.a, rise + e.a), d: b.d, draw(x, y) { b.draw(x, y); e.draw(x + b.w + size * 0.03, y - rise); } };
  }
  return lay(ctx, String(node), size, st);
}
export function drawMath(ctx, node, x, y, size, st = {}, align = 'left') {
  const L = lay(ctx, node, size, { color: '#fff', a: 1, w: 700, ...st });
  const xx = align === 'center' ? x - L.w / 2 : align === 'right' ? x - L.w : x;
  L.draw(xx, y); return L;
}

// ---------------- building blocks ----------------
const fn = (name, color, a = 1, glow) => St(R(St(name, { w: 800 }), G(0.18), TH), { color, a, glow });
const word = (ko, color, a = 1, glow) => St(ko, { color, a, w: 800, glow });
// exact special-angle values, value(fn, angle) -> node (radical form as sung: √1/2, √2/2, √3/2)
export const SPECIAL = [30, 45, 60];
export function valNode(f, ang) {
  const k = { 30: 1, 45: 2, 60: 3 }[ang];
  if (f === 'sin') return Fr(Sq(String(k)), '2');
  if (f === 'cos') return Fr(Sq(String(4 - k)), '2');
  if (f === 'tan') return ang === 30 ? Fr(Sq('3'), '3') : ang === 45 ? '1' : Sq('3');
  return '';
}
export const VALUE = { // numeric check used by the boards (and by scripts/qa: see docs/SINCOS_DIRECTION.md)
  sin: (a) => Math.sin(a * Math.PI / 180), cos: (a) => Math.cos(a * Math.PI / 180), tan: (a) => Math.tan(a * Math.PI / 180),
};

// mini right triangle icon: θ at bottom-left, right angle bottom-right; hi = { sin|opp, cos|adj, hyp } weights
export function triIcon(ctx, x, y, w, h, s, hi = {}, theta = null, labels = false) {
  const A = [x, y + h], B = [x + w, y + h], C = [x + w, y];
  const side = (p, q, col, k) => { ctx.save(); ctx.strokeStyle = col; ctx.globalAlpha *= 0.35 + 0.65 * k; ctx.lineWidth = (3 + 5 * k) * s; ctx.lineCap = 'round'; if (k > 0.05) { ctx.shadowColor = col; ctx.shadowBlur = 16 * s * k; } ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke(); ctx.restore(); };
  side(A, B, TC.cos, hi.adj ?? 0); side(B, C, TC.sin, hi.opp ?? 0); side(A, C, TC.hyp, hi.hyp ?? 0);
  ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2 * s; const q = Math.min(w, h) * 0.12; ctx.strokeRect(B[0] - q, B[1] - q, q, q);
  const ang = Math.atan2(h, w), r = Math.min(w, h) * 0.42; ctx.strokeStyle = TC.ang; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.arc(A[0], A[1], r, -ang, 0); ctx.stroke();
  ctx.fillStyle = TC.ang; ctx.font = `italic 700 ${Math.round(Math.min(w, h) * 0.22 + 10 * s)}px ${MFONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(theta === null ? 'θ' : `${theta}°`, A[0] + r * 1.08, A[1] - r * 0.24);
  if (labels) {
    ctx.font = `800 ${Math.round(22 * s)}px ${FONT}`; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = TC.cos; ctx.textAlign = 'center'; ctx.fillText('밑변', (A[0] + B[0]) / 2, A[1] + 30 * s);
    ctx.fillStyle = TC.sin; ctx.textAlign = 'left'; ctx.fillText('높이', B[0] + 12 * s, (B[1] + C[1]) / 2 + 8 * s);
    ctx.fillStyle = TC.hyp; ctx.textAlign = 'right'; ctx.fillText('빗변', (A[0] + C[0]) / 2 - 10 * s, (A[1] + C[1]) / 2 - 10 * s);
  }
  ctx.restore();
}

// frosted glass panel for the cards (readable on bright and dark sets)
function glass(ctx, x, y, w, h, s, accent, a, fill = 0.62) {
  ctx.save(); ctx.globalAlpha *= a;
  ctx.fillStyle = `rgba(14,14,38,${fill})`; ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 24 * s;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 26 * s); ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(220,225,255,0.28)'; ctx.lineWidth = 1.6 * s; ctx.stroke();
  if (accent) { const g = ctx.createLinearGradient(x, y, x + w, y); g.addColorStop(0, accent); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.globalAlpha *= 0.9; ctx.fillRect(x + 26 * s, y, w * 0.55, 3 * s); }
  ctx.restore();
}

// ---------------- math cards (storyboard `mcards`) ----------------
// card: { t0, t1, type, side: 'r'|'l'|'c'|'tr'|'tl', p: {side, y} (portrait override), at: {key: time} (reveal times), ...type fields }
const CARDS = {
  // sin θ = 높이 / 빗변  (Korean says the denominator first: "빗변 분의 높이"; den appears first)
  def(ctx, c, t, s) {
    const f = c.fn, col = TC[f], num = f === 'cos' ? '밑변' : '높이', den = f === 'tan' ? '밑변' : '빗변';
    const ncol = num === '높이' ? TC.sin : TC.cos, dcol = den === '빗변' ? TC.hyp : TC.cos;
    const aN = pop(t, c.at?.num), aD = pop(t, c.at?.den), aF = pop(t, c.at?.fn ?? c.t0);
    const gN = Math.exp(-Math.max(0, t - (c.at?.num ?? -9)) * 2.5) * (t >= (c.at?.num ?? 1e9) ? 1 : 0), gD = Math.exp(-Math.max(0, t - (c.at?.den ?? -9)) * 2.5) * (t >= (c.at?.den ?? 1e9) ? 1 : 0);
    const node = R(fn(f, col, aF), G(0.3), St('=', { color: TC.ink, a: aF }), G(0.3), Fr(word(num, ncol, aN, gN * 1.5), word(den, dcol, aD, gD * 1.5)));
    const sz = 64 * s, L = lay(ctx, node, sz, { color: TC.ink, a: 1, w: 700 });
    const iw = 150 * s, ih = 110 * s, pad = 34 * s, w = pad * 3 + iw + L.w, h = Math.max(L.a + L.d, ih) + pad * 2;
    return { w, h, draw(x, y) {
      triIcon(ctx, x + pad, y + (h - ih) / 2, iw, ih, s, { opp: (num === '높이' ? aN : 0) + (f === 'tan' ? 0 : 0), adj: num === '밑변' ? aN : den === '밑변' ? aD : 0, hyp: den === '빗변' ? aD : 0 });
      L.draw(x + pad * 2 + iw, y + h / 2 + (L.a - L.d) / 2);
    } };
  },
  // three definitions stacked (recap)
  trio(ctx, c, t, s) {
    const rows = [['sin', '높이', '빗변'], ['cos', '밑변', '빗변'], ['tan', '높이', '밑변']].map(([f, n, d], i) => {
      const a = pop(t, (c.at?.rows ?? c.t0) + i * 0.12);
      return R(fn(f, TC[f], a), G(0.25), St('=', { color: TC.ink, a }), G(0.25), Fr(word(n, n === '높이' ? TC.sin : TC.cos, a), word(d, d === '빗변' ? TC.hyp : TC.cos, a)));
    });
    const sz = 46 * s, Ls = rows.map((r) => lay(ctx, r, sz)), pad = 30 * s, rh = Math.max(...Ls.map((l) => l.a + l.d)) + 10 * s;
    const iw = 130 * s, gap = 80 * s, w = pad * 3 + iw + gap + Math.max(...Ls.map((l) => l.w)), h = rh * 3 + pad * 2;
    return { w, h, draw(x, y) {
      triIcon(ctx, x + pad, y + h / 2 - 50 * s, iw, 95 * s, s, { opp: 1, adj: 1, hyp: 1 }, null, true);
      Ls.forEach((L, i) => L.draw(x + pad * 2 + iw + gap, y + pad + rh * i + L.a + 5 * s));
    } };
  },
  // special-angle table: header 30° 45° 60°, rows sin (√1 √2 √3) / cos (reversed), optional tan; "/2" appears at at.div
  table(ctx, c, t, s) {
    const rows = c.rows || ['sin', 'cos'];
    const cw = 150 * s, lw = 150 * s, rh = 108 * s, hh = 70 * s, pad = 28 * s, w = lw + cw * 3 + pad * 2, h = hh + rh * rows.length + pad * 2;
    return { w, h, draw(x, y) {
      ctx.save();
      const x0 = x + pad + lw, y0 = y + pad;
      // header
      SPECIAL.forEach((ang, j) => { const a = pop(t, c.at?.[`h${j}`] ?? c.t0); const g = c.at?.[`h${j}`] !== undefined ? Math.exp(-Math.max(0, t - c.at[`h${j}`]) * 3) * (t >= c.at[`h${j}`] ? 1 : 0) : 0;
        drawMath(ctx, St(`${ang}°`, { color: TC.ang, a, glow: g * 1.6 }), x0 + cw * (j + 0.5), y0 + hh * 0.7, 44 * s, { w: 800 }, 'center'); });
      ctx.strokeStyle = 'rgba(220,225,255,0.25)'; ctx.lineWidth = 1.5 * s; ctx.beginPath(); ctx.moveTo(x + pad, y0 + hh); ctx.lineTo(x + w - pad, y0 + hh); ctx.stroke();
      const div = pop(t, c.at?.div ?? -99, 0.35), divG = c.at?.div !== undefined && t >= c.at.div ? Math.exp(-(t - c.at.div) * 2.2) : 0;
      rows.forEach((f, i) => {
        const yy = y0 + hh + rh * (i + 0.5) + 16 * s, ra = pop(t, c.at?.[`${f}`] ?? c.t0);
        drawMath(ctx, fn(f, TC[f], ra), x + pad + 6 * s, yy, 44 * s);
        SPECIAL.forEach((ang, j) => {
          const key = `${f}${j}`, a = pop(t, c.at?.[key] ?? c.at?.[f] ?? c.t0), g = c.at?.[key] !== undefined && t >= c.at[key] ? Math.exp(-(t - c.at[key]) * 3) : 0;
          const k = f === 'sin' ? j + 1 : 3 - j;
          let node;
          if (f === 'tan') node = St(valNode('tan', ang), { color: TC.tan, a, glow: g * 1.5 });
          else node = div > 0.01 ? St(Fr(Sq(String(k)), St('2', { a: div, glow: divG * 2 })), { color: TC[f], a, glow: g * 1.5 }) : St(Sq(String(k)), { color: TC[f], a, glow: g * 1.5 });
          drawMath(ctx, node, x0 + cw * (j + 0.5), yy, 46 * s, { w: 800 }, 'center');
        });
        // reversal arrow under the cos row (rose 1 2 3 → blue 3 2 1)
        if (f === 'cos' && c.at?.rev !== undefined && t >= c.at.rev) {
          const u = ease((t - c.at.rev) / 0.6); ctx.save(); ctx.globalAlpha *= u * (1 - 0.7 * div); ctx.strokeStyle = TC.cos; ctx.lineWidth = 3 * s; ctx.setLineDash([8 * s, 8 * s]);
          const ya = yy + 36 * s; ctx.beginPath(); ctx.moveTo(x0 + cw * 2.6, ya); ctx.lineTo(x0 + cw * (2.6 - 2.2 * u), ya); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = TC.cos; ctx.beginPath(); const ax = x0 + cw * (2.6 - 2.2 * u); ctx.moveTo(ax - 2 * s, ya); ctx.lineTo(ax + 14 * s, ya - 8 * s); ctx.lineTo(ax + 14 * s, ya + 8 * s); ctx.fill(); ctx.restore();
        }
      });
      if (c.note && div > 0.01) { ctx.globalAlpha *= div; drawMath(ctx, St(c.note, { color: TC.dim, w: 600 }), x + w / 2, y + h - 10 * s, 24 * s, {}, 'center'); }
      ctx.restore();
    } };
  },
  // tan θ = sin θ / cos θ
  ratio(ctx, c, t, s) {
    const aS = pop(t, c.at?.sin ?? c.t0), aC = pop(t, c.at?.cos ?? c.t0), aT = pop(t, c.at?.tan ?? c.t0);
    const node = R(fn('tan', TC.tan, aT, aT * Math.exp(-Math.max(0, t - (c.at?.tan ?? 0)) * 2) * 1.5), G(0.3), St('=', { color: TC.ink, a: aT }), G(0.3), Fr(fn('sin', TC.sin, aS), fn('cos', TC.cos, aC)));
    const sub = R(St('= ', { color: TC.dim }), Fr(word('높이', TC.sin, 1), word('밑변', TC.cos, 1)), St('  (빗변은 약분)', { color: TC.dim, w: 600 }));
    const L = lay(ctx, node, 64 * s), L2 = lay(ctx, sub, 34 * s, { color: TC.ink, a: aT, w: 700 }), pad = 34 * s;
    const w = Math.max(L.w, L2.w) + pad * 2, h = L.a + L.d + L2.a + L2.d + pad * 2.6;
    return { w, h, draw(x, y) { L.draw(x + pad, y + pad + L.a); L2.draw(x + pad, y + pad * 1.6 + L.a + L.d + L2.a); } };
  },
  // tan values at 30/45/60 (as sung: √3/3, 1, √3) with sin/cos check
  tanvals(ctx, c, t, s) {
    const cw = 165 * s, pad = 30 * s, w = cw * 3 + pad * 2, h = 250 * s;
    return { w, h, draw(x, y) {
      drawMath(ctx, R(fn('tan', TC.tan, 1), St(' = ', { color: TC.ink }), Fr(fn('sin', TC.sin), fn('cos', TC.cos))), x + pad, y + pad + 40 * s, 34 * s);
      SPECIAL.forEach((ang, j) => {
        const a = pop(t, c.at?.[`v${j}`] ?? c.t0), g = c.at?.[`v${j}`] !== undefined && t >= c.at[`v${j}`] ? Math.exp(-(t - c.at[`v${j}`]) * 2.5) : 0;
        const cx = x + pad + cw * (j + 0.5);
        drawMath(ctx, St(`${ang}°`, { color: TC.ang, a: 0.4 + 0.6 * a }), cx, y + pad + 110 * s, 30 * s, { w: 800 }, 'center');
        drawMath(ctx, St(valNode('tan', ang), { color: TC.tan, a, glow: g * 1.6 }), cx, y + pad + 186 * s, 50 * s, { w: 800 }, 'center');
      });
    } };
  },
  // sin²θ + cos²θ = 1  (Pythagoras on the triangle with 빗변 = 1)
  identity(ctx, c, t, s) {
    const a1 = pop(t, c.at?.sin ?? c.t0), a2 = pop(t, c.at?.plus ?? c.t0), a3 = pop(t, c.at?.cos ?? c.t0), a4 = pop(t, c.at?.one ?? c.t0);
    const g4 = c.at?.one !== undefined && t >= c.at.one ? Math.exp(-(t - c.at.one) * 1.6) : 0;
    const node = R(St(R(Sup(St('sin', { w: 800 }), '2'), G(0.14), TH), { color: TC.sin, a: a1 }), G(0.25), St('+', { color: TC.ink, a: a2 }), G(0.25),
      St(R(Sup(St('cos', { w: 800 }), '2'), G(0.14), TH), { color: TC.cos, a: a3 }), G(0.25), St('=', { color: TC.ink, a: a4 }), G(0.25), St('1', { color: TC.ink, a: a4, w: 800, glow: g4 * 2 }));
    const L = lay(ctx, node, 66 * s), pad = 34 * s, iw = 150 * s, w = L.w + iw + pad * 3, h = Math.max(L.a + L.d, 130 * s) + pad * 2;
    return { w, h, draw(x, y) {
      // unit-hypotenuse triangle: legs sin θ (rose) and cos θ (blue), 빗변 = 1
      const th = (c.theta ?? 36) * Math.PI / 180, R0 = iw * 0.95, ox = x + pad, oy = y + h - pad;
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.arc(ox, oy, R0, -Math.PI / 2, 0); ctx.stroke(); ctx.restore();
      const px = ox + R0 * Math.cos(th), py = oy - R0 * Math.sin(th);
      triIcon(ctx, ox, py, px - ox, oy - py, s, { opp: a1, adj: a3, hyp: a4 });
      ctx.save(); ctx.fillStyle = TC.hyp; ctx.font = `800 ${Math.round(24 * s)}px ${FONT}`; ctx.textAlign = 'right'; ctx.globalAlpha *= a4; ctx.fillText('1', (ox + px) / 2 - 8 * s, (oy + py) / 2 - 8 * s); ctx.restore();
      L.draw(x + pad * 2 + iw, y + h / 2 + (L.a - L.d) / 2);
    } };
  },
  // for acute angles: sin ↑, cos ↓ (graph over 0°..90° with a moving θ marker)
  updown(ctx, c, t, s) {
    const pw = 400 * s, ph = 210 * s, pad = 30 * s, w = pw + pad * 2 + 230 * s, h = ph + pad * 2 + 40 * s;
    const aU = pop(t, c.at?.up ?? c.t0), aD = pop(t, c.at?.down ?? c.t0);
    return { w, h, draw(x, y) {
      const gx = x + pad, gy = y + pad;
      ctx.save(); ctx.strokeStyle = 'rgba(220,225,255,0.35)'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + ph); ctx.lineTo(gx + pw, gy + ph); ctx.stroke();
      ctx.fillStyle = TC.dim; ctx.font = `600 ${Math.round(20 * s)}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('0°', gx, gy + ph + 28 * s); ctx.fillText('45°', gx + pw / 2, gy + ph + 28 * s); ctx.fillText('90°', gx + pw, gy + ph + 28 * s);
      ctx.textAlign = 'right'; ctx.fillText('1', gx - 8 * s, gy + 8 * s); ctx.fillText('0', gx - 8 * s, gy + ph);
      const curve = (f, col, a, grow) => { ctx.save(); ctx.globalAlpha *= a; ctx.strokeStyle = col; ctx.lineWidth = 5 * s; ctx.shadowColor = col; ctx.shadowBlur = 12 * s; ctx.beginPath();
        for (let k = 0; k <= 60 * grow; k++) { const d = 90 * k / 60, X = gx + pw * d / 90, Y = gy + ph * (1 - f(d)); k ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } ctx.stroke(); ctx.restore(); };
      curve(VALUE.sin, TC.sin, aU, ease((t - (c.at?.up ?? c.t0)) / 0.8)); curve(VALUE.cos, TC.cos, aD, ease((t - (c.at?.down ?? c.t0)) / 0.8));
      const th = c.sweep ? clamp((t - c.sweep[0]) / (c.sweep[1] - c.sweep[0])) * 90 : null;
      if (th !== null) { const X = gx + pw * th / 90; ctx.strokeStyle = TC.ang; ctx.lineWidth = 2 * s; ctx.setLineDash([6 * s, 6 * s]); ctx.beginPath(); ctx.moveTo(X, gy); ctx.lineTo(X, gy + ph); ctx.stroke(); ctx.setLineDash([]);
        for (const [f, col] of [[VALUE.sin, TC.sin], [VALUE.cos, TC.cos]]) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X, gy + ph * (1 - f(th)), 8 * s, 0, 7); ctx.fill(); } }
      ctx.restore();
      const tx = gx + pw + 40 * s;
      drawMath(ctx, R(fn('sin', TC.sin, aU), St('  ↑', { color: TC.sin, a: aU, w: 800 })), tx, gy + 70 * s, 46 * s);
      drawMath(ctx, R(fn('cos', TC.cos, aD), St('  ↓', { color: TC.cos, a: aD, w: 800 })), tx, gy + 150 * s, 46 * s);
      drawMath(ctx, St('0° < θ < 90°  예각', { color: TC.dim, w: 600 }), tx, gy + ph + 28 * s, 22 * s);
    } };
  },
};

export function drawTrigCards(ctx, W, H, t, cards, layout) {
  const port = layout === 'portrait';
  const s = (port ? W / 1080 : H / 1080) * (port ? 1.12 : 1.0);
  for (const c of cards || []) {
    if (t < c.t0 || t >= c.t1) continue;
    const fi = clamp((t - c.t0) / 0.3), fo = clamp((c.t1 - t) / 0.3), a = Math.min(fi, fo);
    if (a <= 0.003) continue;
    let sc = s * (c.scale ?? 1) * (port ? (c.p?.scale ?? 1) : 1);
    let k = CARDS[c.type](ctx, c, t, sc);
    let x, y;
    if (c.fit === 'center') {
      // study-first (owner 2026-12-16): the math is the subject. Scale the card to a large centred box above the
      // subtitle band; it may cover the members. Fit is computed at reference scale so it does not pulse with reveals.
      const ref = CARDS[c.type](ctx, { ...c, at: {} }, c.t1, s);
      const bw = W * (port ? 0.92 : 0.7), bh = H * (port ? 0.42 : 0.6);
      sc = s * Math.min(bw / ref.w, bh / ref.h, port ? 2.6 : 2.4);
      k = CARDS[c.type](ctx, c, t, sc);
      x = (W - k.w) / 2; y = H * (port ? 0.4 : 0.43) - k.h / 2;
    } else {
      const side = port ? (c.p?.side ?? 'top') : (c.side ?? 'r');
      const mx = (port ? 50 : 96) * s, yf = port ? (c.p?.y ?? 0.1) : (c.y ?? 0.2);
      if (side === 'r') x = W - mx - k.w; else if (side === 'l') x = mx; else x = (W - k.w) / 2;
      y = H * yf;
      if (side === 'tr') { x = W - mx - k.w; y = H * (c.y ?? 0.08); }
      if (side === 'tl') { x = mx; y = H * (c.y ?? 0.08); }
    }
    const dy = (1 - ease(fi)) * 18 * s - (1 - ease(fo)) * 0;
    ctx.save(); ctx.globalAlpha = a;
    if (fi < 1 || fo < 1) ctx.filter = `blur(${((1 - Math.min(ease(fi), ease(fo))) * 6 * s).toFixed(1)}px)`;
    glass(ctx, x, y + dy, k.w, k.h, sc, c.accent ? TC[c.accent] || c.accent : null, 1, c.fit === 'center' ? 0.84 : 0.62);
    k.draw(x, y + dy);
    ctx.restore();
  }
}

// ---------------- full boards (inserts; presenter beside, PRODUCTION_BIBLE §18) ----------------
export const TRIG_PANELS = {
  // definitions on one triangle (hypotenuse 1): sides as lengths, the three ratios
  trigDefs(ctx, x, y, w, h, s, p, v, tr = {}) {
    card(ctx, x, y, w, h, s, '삼각비 Trigonometric ratios', 'right triangle, angle θ at the left corner');
    const tw = w * 0.42, th = tw * 0.62, tx = x + 60 * s, ty = y + 150 * s;
    triIcon(ctx, tx, ty, tw, th, s * 1.6, { opp: 1, adj: 1, hyp: 1 }, null, true);
    const rx = x + w * 0.56; let ry = y + 200 * s;
    for (const [f, n, d] of [['sin', '높이', '빗변'], ['cos', '밑변', '빗변'], ['tan', '높이', '밑변']]) {
      drawMath(ctx, R(fn(f, TC[f]), G(0.25), St('='), G(0.25), Fr(word(n, n === '높이' ? TC.sin : TC.cos), word(d, d === '빗변' ? TC.hyp : TC.cos))), rx, ry, 48 * s); ry += 130 * s;
    }
  },
  // sin² + cos² = 1 on the unit-hypotenuse triangle, θ sweeping, live numeric check
  trigIdentity(ctx, x, y, w, h, s, p, v, tr = {}) {
    card(ctx, x, y, w, h, s, '빗변 = 1 인 직각삼각형', 'height = sin θ, base = cos θ, so Pythagoras gives sin²θ + cos²θ = 1');
    const R0 = Math.min(w * 0.38, h - 230 * s), ox = x + 70 * s, oy = y + h - 60 * s;
    const th = (tr.theta0 ?? 30) + ((tr.theta1 ?? 60) - (tr.theta0 ?? 30)) * ease(p * 1.1);
    const rad = th * Math.PI / 180, px = ox + R0 * Math.cos(rad), py = oy - R0 * Math.sin(rad);
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2.5 * s; ctx.beginPath(); ctx.arc(ox, oy, R0, -Math.PI / 2, 0); ctx.stroke();
    ctx.restore();
    const thr = Math.round(th) * Math.PI / 180, sn = Math.sin(thr), cs = Math.cos(thr);   // numbers for the angle that is shown (rounded)
    triIcon(ctx, ox, py, px - ox, oy - py, s * 1.4, { opp: 1, adj: 1, hyp: 1 }, Math.round(th));
    const rx = x + w * 0.55, ry = y + 210 * s;
    drawMath(ctx, R(St(R(Sup(St('sin', { w: 800 }), '2'), G(0.14), TH), { color: TC.sin }), St(' + '), St(R(Sup(St('cos', { w: 800 }), '2'), G(0.14), TH), { color: TC.cos }), St(' = 1')), rx, ry, 50 * s);
    const f2 = (v2) => v2.toFixed(3);
    drawMath(ctx, St(`θ = ${th.toFixed(0)}°`, { color: TC.ang, w: 800 }), rx, ry + 90 * s, 34 * s);
    drawMath(ctx, R(St(`${f2(sn * sn)}`, { color: TC.sin }), St(' + '), St(`${f2(cs * cs)}`, { color: TC.cos }), St(` = ${f2(sn * sn + cs * cs)}`)), rx, ry + 150 * s, 36 * s);
    drawMath(ctx, St('(Pythagoras: 높이² + 밑변² = 빗변²)', { color: TC.dim, w: 600 }), rx, ry + 210 * s, 24 * s);
  },
};
