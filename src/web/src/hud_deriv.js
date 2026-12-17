// Differentiate Me (미분계수): crisp 2-D math cards drawn at render resolution (docs/DIFFERENTIATE_DIRECTION.md).
// One curve carries the whole video:  f(x) = −x³/3 + x + 1,  f′(x) = 1 − x²
//   * P = (a, f(a)) with a = 0 is SEOL's point (sky blue); Q = (a + Δx, f(a + Δx)) is BOMI's point (rose).
//   * secant slope Δy/Δx = (f(Δx) − f(0))/Δx = 1 − Δx²/3 → 1 = f′(0) as Δx → 0 (tangent, gold).
//   * interior local max at x = 1 (f′ = 0, horizontal tangent), local min at x = −1.
// props_deriv.js draws the same curve in 3-D; both read Δx from the same storyboard keys (hAt), so the card's
// numbers always match the picture. src/storyboard/check_deriv_math.py checks every value shown.
import { lay, drawMath, R, Fr, Sup, St, G } from './hud_trig.js';

export const DC = { P: '#8fd0ff', Q: '#ff9ccb', sec: '#ece6ff', tan: '#ffd77a', dx: '#8ff0c8', dy: '#ffbf8f', f: '#ff9ccb', g: '#8fd0ff', ink: '#ffffff', dim: 'rgba(236,232,255,0.66)', curve: '#d9d2ff' };
export const F = (x) => -x * x * x / 3 + x + 1;
export const DF = (x) => 1 - x * x;
export const A0 = 0;            // P's x (SEOL)
export const XMAX = 1;          // interior local max (f′ = 0)
const FONT = "Pretendard, 'Noto Sans CJK KR', 'DejaVu Sans', sans-serif";
const MFONT = "'Noto Serif', 'DejaVu Serif', Pretendard, serif";
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const pop = (t, t0, d = 0.3) => (t0 === undefined ? 1 : ease((t - t0) / d));
const glowAt = (t, t0, k = 2.4) => (t0 !== undefined && t >= t0 ? Math.exp(-(t - t0) * k) : 0);

// Δx keys shared with the 3-D curve: [[t, h, dur], ...]; before the first key h = keys[0][1]
export function hAt(keys, t) {
  if (!keys || !keys.length) return 1;
  let h = keys[0][1];
  for (let i = 1; i < keys.length; i++) { const [ts, hv, d = 0.6] = keys[i]; if (t >= ts) h = h + (hv - h) * ease((t - ts) / d); }
  return h;
}
// Q = (a − Δx, f(a − Δx)) sits LEFT of P (BOMI climbs the curve toward SEOL); Δx > 0 is the horizontal distance
export const secSlope = (a, h) => (Math.abs(h) < 1e-6 ? DF(a) : (F(a) - F(a - h)) / h);

// ---------------- notation helpers ----------------
const it = (c, o = {}) => St(c, { it: true, ...o });                 // italic variable
const pr = (c, o = {}) => R(it(c, o), St('′', { ...o, w: 700 }));     // f′
const fx = (n, arg, o = {}) => R(it(n, o), St('(', o), arg, St(')', o));
const X = (o = {}) => it('x', o);
const DX = (o = {}) => R(St('Δ', { w: 700, ...o }), it('x', o));
const DY = (o = {}) => R(St('Δ', { w: 700, ...o }), it('y', o));
const lim = (sub, o = {}) => ({ t: 'under', b: St('lim', { w: 600, ...o }), u: sub });
const ko = (s, color, a = 1, size) => St(s, { color, a, w: 700, ...(size ? {} : {}) });

// ---------------- mini graph of f ----------------
// o: { h (Δx), pts, sec, tan, legs, ext, tanAt (x of a horizontal-tangent highlight), labels }
export function miniGraph(ctx, x, y, w, h, s, o = {}) {
  const X0 = -2.15, X1 = 2.35, Y0 = -0.55, Y1 = 2.05;
  const k = Math.min(w / (X1 - X0), h / (Y1 - Y0));   // equal scale on both axes: slopes are drawn honestly
  const ox = x + (w - k * (X1 - X0)) / 2 - k * X0, oy = y + (h - k * (Y1 - Y0)) / 2 + k * Y1;
  const P = (u, v) => [ox + u * k, oy - v * k];
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // axes
  ctx.strokeStyle = 'rgba(220,225,255,0.32)'; ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.moveTo(...P(X0, 0)); ctx.lineTo(...P(X1, 0)); ctx.moveTo(...P(0, Y0)); ctx.lineTo(...P(0, Y1)); ctx.stroke();
  ctx.fillStyle = 'rgba(220,225,255,0.5)'; ctx.font = `italic 600 ${Math.round(20 * s)}px ${MFONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('x', ...P(X1 - 0.05, -0.18)); ctx.fillText('y', ...P(0.08, Y1 - 0.08));
  // curve
  ctx.strokeStyle = DC.curve; ctx.lineWidth = 4.5 * s; ctx.shadowColor = DC.curve; ctx.shadowBlur = 10 * s;
  ctx.beginPath(); for (let i = 0; i <= 120; i++) { const u = -2 + 4.2 * i / 120, [px, py] = P(u, F(u)); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke();
  ctx.shadowBlur = 0;
  const a = o.a ?? A0, dh = o.h ?? 1, b = a - dh, ya = F(a), yb = F(b), m = secSlope(a, dh);
  const line = (x0, y0, slope, col, alpha, wid, ext = 1.4) => { if (alpha <= 0.003) return; ctx.save(); ctx.globalAlpha *= alpha; ctx.strokeStyle = col; ctx.lineWidth = wid * s; ctx.shadowColor = col; ctx.shadowBlur = 14 * s;
    const ux = ext / Math.sqrt(1 + slope * slope); ctx.beginPath(); ctx.moveTo(...P(x0 - ux, y0 - slope * ux)); ctx.lineTo(...P(x0 + ux + Math.max(0, dh) * (o.secFull ? 1 : 0), y0 + slope * (ux + Math.max(0, dh) * (o.secFull ? 1 : 0)))); ctx.stroke(); ctx.restore(); };
  // Δx / Δy legs
  if ((o.legs ?? 0) > 0.003 && Math.abs(dh) > 0.02) {
    ctx.save(); ctx.globalAlpha *= o.legs; ctx.lineWidth = 3.5 * s; ctx.setLineDash([9 * s, 7 * s]);
    ctx.strokeStyle = DC.dx; ctx.beginPath(); ctx.moveTo(...P(b, yb)); ctx.lineTo(...P(a, yb)); ctx.stroke();
    ctx.strokeStyle = DC.dy; ctx.beginPath(); ctx.moveTo(...P(a, yb)); ctx.lineTo(...P(a, ya)); ctx.stroke(); ctx.setLineDash([]);
    ctx.font = `700 ${Math.round(26 * s)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillStyle = DC.dx; const [mx, my] = P((a + b) / 2, yb); ctx.fillText('Δx', mx, my + 6 * s);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = DC.dy; const [nx, ny] = P(a, (ya + yb) / 2); ctx.fillText('Δy', nx + 8 * s, ny);
    ctx.restore();
  }
  // secant (white → gold as Δx → 0) and tangent
  const near = 1 - clamp(Math.abs(dh) / 0.6);
  if ((o.sec ?? 0) > 0.003) {
    const ext = 0.9 + Math.abs(dh) * 0.5, cx = a - dh / 2, cy = (ya + yb) / 2;
    ctx.save(); ctx.globalAlpha *= o.sec; ctx.strokeStyle = near > 0.98 ? DC.tan : DC.sec; ctx.lineWidth = 4 * s; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 14 * s;
    const half = Math.abs(dh) / 2 + 0.75, ux = half / Math.sqrt(1 + m * m);
    ctx.beginPath(); ctx.moveTo(...P(cx - ux, cy - m * ux)); ctx.lineTo(...P(cx + ux, cy + m * ux)); ctx.stroke(); ctx.restore();
    void ext;
  }
  line(a, ya, DF(a), DC.tan, o.tan ?? 0, 5, 1.25);
  if (o.tanAt !== undefined) line(o.tanAt, F(o.tanAt), 0, DC.tan, o.ext ?? 1, 5, 0.85);
  // points
  const dot = (u, v, col, r, alpha = 1) => { if (alpha <= 0.003) return; ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 16 * s; ctx.beginPath(); ctx.arc(...P(u, v), r * s, 0, 7); ctx.fill(); ctx.restore(); };
  if ((o.pts ?? 1) > 0) { dot(b, yb, DC.Q, 9, (o.pts ?? 1) * (1 - near * 0.6)); dot(a, ya, DC.P, 9, o.pts ?? 1); }
  if (o.tanAt !== undefined) dot(o.tanAt, F(o.tanAt), DC.tan, 10, o.ext ?? 1);
  if (o.labels) {
    ctx.font = `italic 700 ${Math.round(24 * s)}px ${MFONT}`; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = DC.P; ctx.textAlign = 'left'; ctx.fillText('P', P(a, ya)[0] + 12 * s, P(a, ya)[1] - 14 * s);
    if (Math.abs(dh) > 0.12) { ctx.fillStyle = DC.Q; ctx.textAlign = 'right'; ctx.fillText('Q', P(b, yb)[0] - 12 * s, P(b, yb)[1] - 10 * s); }
  }
  ctx.restore();
  return { P, k };
}

// frosted glass panel (same language as the trig cards)
function glass(ctx, x, y, w, h, s, accent, fill = 0.7) {
  ctx.save();
  ctx.fillStyle = `rgba(18,14,42,${fill})`; ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 24 * s;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 28 * s); ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(230,225,255,0.3)'; ctx.lineWidth = 1.6 * s; ctx.stroke();
  if (accent) { const g = ctx.createLinearGradient(x, y, x + w, y); g.addColorStop(0, accent); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.globalAlpha *= 0.9; ctx.fillRect(x + 28 * s, y, w * 0.55, 3 * s); }
  ctx.restore();
}
const text = (ctx, s, str, x, y, size, color, align = 'left', w = 700) => { ctx.save(); ctx.font = `${w} ${Math.round(size * s)}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(str, x, y); ctx.restore(); };

// ---------------- cards (storyboard `mcards`, world 'deriv') ----------------
// common fields: t0, t1, type, side 'l'|'r'|'c', y (top as a fraction of H), scale, fit ('center' = large centred
// box, may cover the members: graph shots only), p {side, y, scale} portrait overrides, at {key: reveal time}
const CARDS = {
  // f′(a) = 순간의 변화율 (= 접선의 기울기)
  inst(ctx, c, t, s) {
    const a1 = pop(t, c.at?.lhs ?? c.t0), a2 = pop(t, c.at?.rhs ?? c.t0), a3 = pop(t, c.at?.sub ?? 1e9), g2 = glowAt(t, c.at?.rhs);
    const node = R(St(fx('f′', it('a')), { color: DC.tan, a: a1 }), G(0.3), St('=', { color: DC.ink, a: a2 }), G(0.3), St('순간의 변화율', { color: DC.ink, a: a2, w: 800, glow: g2 * 1.4 }));
    const sub = R(St('= 접선의 기울기', { color: DC.tan, w: 700 }), St('   instantaneous rate of change', { color: DC.dim, w: 600 }));
    const L = lay(ctx, node, 66 * s), L2 = lay(ctx, sub, 30 * s, { color: '#fff', a: a3, w: 700 }), pad = 36 * s;
    const w = Math.max(L.w, L2.w) + pad * 2, h = L.a + L.d + L2.a + L2.d + pad * 2.6;
    return { w, h, draw(x, y) { L.draw(x + pad, y + pad + L.a); L2.draw(x + pad, y + pad * 1.6 + L.a + L.d + L2.a); } };
  },
  // hook: two points draw closer, the secant turns into the tangent
  reveal(ctx, c, t, s) {
    const gw = 520 * s, gh = 300 * s, pad = 30 * s, w = gw + pad * 2, h = gh + pad * 2 + 70 * s;
    const hv = hAt(c.hk, t);
    return { w, h, draw(x, y) {
      miniGraph(ctx, x + pad, y + pad, gw, gh, s, { h: hv, sec: pop(t, c.at?.sec ?? c.t0), legs: 0, tan: ease((0.25 - Math.abs(hv)) / 0.2), labels: true });
      const node = R(DX({ color: DC.dx }), St(' → 0   ', { color: DC.ink }), St('할선 → 접선', { color: DC.tan, w: 800 }));
      lay(ctx, node, 34 * s).draw(x + pad, y + h - pad * 0.9);
    } };
  },
  // Δy ÷ Δx (rise over run)
  ratio(ctx, c, t, s) {
    const aY = pop(t, c.at?.dy ?? c.t0), aD = pop(t, c.at?.div ?? c.t0), aX = pop(t, c.at?.dx ?? c.t0);
    const gw = 360 * s, gh = 240 * s, pad = 34 * s;
    const node = Fr(St(DY({ color: DC.dy }), { a: aY, glow: glowAt(t, c.at?.dy) * 1.5 }), St(DX({ color: DC.dx }), { a: aX, glow: glowAt(t, c.at?.dx) * 1.5 }));
    const L = lay(ctx, node, 92 * s, { color: '#fff', a: Math.max(aD, 0.0001) > 0 ? 1 : 1, w: 700 });
    const L2 = lay(ctx, St('rise ÷ run', { color: DC.dim, w: 600 }), 28 * s, { color: '#fff', a: aD, w: 600 });
    const w = pad * 3 + gw + L.w, h = Math.max(gh, L.a + L.d + 60 * s) + pad * 2;
    return { w, h, draw(x, y) {
      miniGraph(ctx, x + pad, y + (h - gh) / 2, gw, gh, s, { h: hAt(c.hk, t), sec: 0.6 * aD, legs: Math.max(aY, aX), labels: true });
      L.draw(x + pad * 2 + gw, y + h / 2 + (L.a - L.d) / 2 - 14 * s); L2.draw(x + pad * 2 + gw + (L.w - L2.w) / 2, y + h - pad);
    } };
  },
  // 평균 변화율 = Δy/Δx = (f(b) − f(a))/(b − a) = 할선의 기울기
  avg(ctx, c, t, s) {
    const a1 = pop(t, c.at?.avg ?? c.t0), a2 = pop(t, c.at?.frac ?? c.t0), a3 = pop(t, c.at?.sec ?? c.t0);
    const node = R(St('평균 변화율', { color: DC.ink, a: a1, w: 800, glow: glowAt(t, c.at?.avg) * 1.3 }), G(0.3), St('=', { color: DC.ink, a: a2 }), G(0.3),
      St(Fr(DY({ color: DC.dy }), DX({ color: DC.dx })), { a: a2 }), G(0.3), St('=', { color: DC.ink, a: a2 }), G(0.3),
      St(Fr(R(fx('f', it('b')), St(' − '), fx('f', it('a'))), R(it('b'), St(' − '), it('a'))), { color: DC.ink, a: a2 }));
    const sub = St('= 두 점 P, Q를 잇는 할선의 기울기  (slope of the secant)', { color: DC.sec, w: 700 });
    const L = lay(ctx, node, 56 * s), L2 = lay(ctx, sub, 30 * s, { color: '#fff', a: a3, w: 700 }), pad = 36 * s;
    const w = Math.max(L.w, L2.w) + pad * 2, h = L.a + L.d + L2.a + L2.d + pad * 2.8;
    return { w, h, draw(x, y) { L.draw(x + pad, y + pad + L.a); L2.draw(x + pad, y + pad * 1.8 + L.a + L.d + L2.a); } };
  },
  // f′(a) = lim_{Δx→0} Δy/Δx, with the live secant slope for the Δx on screen
  limit(ctx, c, t, s) {
    const a1 = pop(t, c.at?.lim ?? c.t0), a2 = pop(t, c.at?.name ?? 1e9), hv = hAt(c.hk, t), m = secSlope(A0, hv);
    const node = R(St(R(fx('f′', it('a')), G(0.25), St('=')), { color: DC.tan, a: a2, glow: glowAt(t, c.at?.name) * 1.5 }), G(a2 > 0.01 ? 0.3 : 0),
      St(lim(R(DX({ color: DC.dx }), St('→0'))), { color: DC.ink, a: a1 }), G(0.2), St(Fr(DY({ color: DC.dy }), DX({ color: DC.dx })), { a: a1 }));
    const name = St('미분계수 (derivative at a)', { color: DC.tan, w: 800 });
    const L = lay(ctx, node, 64 * s), Ln = lay(ctx, name, 30 * s, { color: '#fff', a: a2, w: 800 }), pad = 34 * s;
    const gw = 330 * s, gh = 230 * s, tw = 340 * s;
    const w = pad * 3 + gw + Math.max(L.w, tw), h = Math.max(gh, L.a + L.d + 170 * s) + pad * 2;
    return { w, h, draw(x, y) {
      miniGraph(ctx, x + pad, y + (h - gh) / 2, gw, gh, s, { h: hv, sec: a1, legs: a1 * 0.8, tan: ease((0.2 - Math.abs(hv)) / 0.15), labels: true });
      const tx = x + pad * 2 + gw; L.draw(tx, y + pad + L.a + 10 * s);
      const zero = Math.abs(hv) < 0.004;
      const row = zero ? R(DX({ color: DC.dx }), St(' → 0 :  ', { color: DC.ink }), St('기울기 = 1', { color: DC.tan, w: 800 }))
        : R(DX({ color: DC.dx }), St(` = ${hv.toFixed(2)}   `, { color: DC.ink }), St(Fr(DY({ color: DC.dy }), DX({ color: DC.dx })), {}), St(` = ${secSlope(A0, +hv.toFixed(2)).toFixed(3)}`, { color: DC.sec, w: 700 }));
      const Lr = lay(ctx, row, 32 * s, { color: '#fff', a: a1, w: 700 }); Lr.draw(tx, y + pad + L.a + L.d + 60 * s);
      Ln.draw(tx, y + h - pad);
      text(ctx, s, 'f(x) = −x³/3 + x + 1,  a = 0', tx, y + pad + L.a + L.d + 112 * s, 20, DC.dim, 'left', 600);
    } };
  },
  // (xⁿ)′ = n xⁿ⁻¹ ; example (x³)′ = 3x²
  power(ctx, c, t, s) {
    const a1 = pop(t, c.at?.lhs ?? c.t0), a2 = pop(t, c.at?.n ?? c.t0), a3 = pop(t, c.at?.rhs ?? c.t0), a4 = pop(t, c.at?.ex ?? 1e9);
    const node = R(St(R(St('('), Sup(X(), it('n')), St(')′')), { color: DC.ink, a: a1 }), G(0.3), St('=', { color: DC.ink, a: a2 }), G(0.3),
      St(it('n'), { color: DC.tan, a: a2, glow: glowAt(t, c.at?.n) * 1.6 }), G(0.12), St(Sup(X(), R(it('n'), St('−1'))), { color: DC.ink, a: a3, glow: glowAt(t, c.at?.rhs) * 1.2 }));
    const ex = R(St('예: ', { color: DC.dim, w: 600 }), St(R(St('('), Sup(X(), '3'), St(')′')), { color: DC.ink }), St('  =  ', { color: DC.ink }), St('3', { color: DC.tan, w: 800 }), Sup(X(), '2'),
      St('      ', {}), St(R(St('('), Sup(X(), '2'), St(')′')), { color: DC.ink }), St('  =  ', { color: DC.ink }), St('2', { color: DC.tan, w: 800 }), X());
    const L = lay(ctx, node, 92 * s), L2 = lay(ctx, ex, 40 * s, { color: '#fff', a: a4, w: 700 }), pad = 40 * s;
    const w = Math.max(L.w, L2.w) + pad * 2, h = L.a + L.d + L2.a + L2.d + pad * 2.8;
    return { w, h, draw(x, y) { text(ctx, s, '거듭제곱의 미분  power rule', x + pad, y + pad + 8 * s, 24, DC.dim, 'left', 600); L.draw(x + (w - L.w) / 2, y + pad * 1.6 + L.a); L2.draw(x + (w - L2.w) / 2, y + pad * 2.2 + L.a + L.d + L2.a); } };
  },
  // {f(x)g(x)}′ = f′(x)g(x) + f(x)g′(x): 앞 미분 뒤 + 앞 뒤 미분
  product(ctx, c, t, s) {
    const a1 = pop(t, c.at?.lhs ?? c.t0), a2 = pop(t, c.at?.t1 ?? c.t0), a3 = pop(t, c.at?.plus ?? c.t0), a4 = pop(t, c.at?.t2 ?? c.t0);
    const f = () => St(fx('f', X()), { color: DC.f }), g = () => St(fx('g', X()), { color: DC.g });
    const fp = () => St(R(pr('f'), St('('), X(), St(')')), { color: DC.f });
    const gp = () => St(R(pr('g'), St('('), X(), St(')')), { color: DC.g });
    const T1 = R(fp(), g()), T2 = R(f(), gp());
    const node = R(St(R(St('{'), f(), g(), St('}′')), { a: a1 }), G(0.3), St('=', { a: a2 }), G(0.3), St(T1, { a: a2, glow: glowAt(t, c.at?.t1) * 1.2 }), G(0.3), St('+', { a: a3 }), G(0.3), St(T2, { a: a4, glow: glowAt(t, c.at?.t2) * 1.2 }));
    const sz = 64 * s, L = lay(ctx, node, sz, { color: DC.ink, a: 1, w: 700 });
    const lhsW = lay(ctx, R(St('{'), f(), g(), St('}′')), sz).w + lay(ctx, R(G(0.3), St('='), G(0.3)), sz).w;
    const t1W = lay(ctx, T1, sz).w, plusW = lay(ctx, R(G(0.3), St('+'), G(0.3)), sz).w, t2W = lay(ctx, T2, sz).w;
    const pad = 40 * s, w = L.w + pad * 2, h = L.a + L.d + 150 * s + pad * 1.6;
    return { w, h, draw(x, y) {
      text(ctx, s, '곱의 미분  product rule', x + pad, y + pad + 8 * s, 24, DC.dim, 'left', 600);
      const bx = x + pad, by = y + pad * 1.4 + L.a + 20 * s; L.draw(bx, by);
      const lab = (cx, str, a, col) => { ctx.save(); ctx.globalAlpha *= a; text(ctx, s, str, cx, by + L.d + 62 * s, 32, col, 'center', 800); ctx.strokeStyle = col; ctx.lineWidth = 2.5 * s; ctx.beginPath(); ctx.moveTo(cx - 70 * s, by + L.d + 16 * s); ctx.lineTo(cx + 70 * s, by + L.d + 16 * s); ctx.stroke(); ctx.restore(); };
      lab(bx + lhsW + t1W / 2, '앞 미분 · 뒤', a2, DC.f); lab(bx + lhsW + t1W + plusW + t2W / 2, '앞 · 뒤 미분', a4, DC.g);
    } };
  },
  // {f(g(x))}′ = f′(g(x)) · g′(x): 겉의 미분 × 속의 미분 (nested frames: outer f rose, inner g blue)
  chain(ctx, c, t, s) {
    const a1 = pop(t, c.at?.lhs ?? c.t0), a2 = pop(t, c.at?.outer ?? c.t0), a3 = pop(t, c.at?.times ?? c.t0), a4 = pop(t, c.at?.inner ?? c.t0);
    const inner = () => St(fx('g', X()), { color: DC.g });
    const outer = St(R(pr('f'), St('('), inner(), St(')')), { color: DC.f });
    const ip = St(R(pr('g'), St('('), X(), St(')')), { color: DC.g });
    const lhs = R(Fr(St('d', { it: true }), R(St('d', { it: true }), X())), G(0.12), St(R(it('f'), St('('), inner(), St(')')), { color: DC.f }));
    const node = R(St(lhs, { a: a1 }), G(0.3), St('=', { a: a2 }), G(0.3), St(outer, { a: a2, glow: glowAt(t, c.at?.outer) * 1.2 }), G(0.25), St('×', { a: a3 }), G(0.25), St(ip, { a: a4, glow: glowAt(t, c.at?.inner) * 1.2 }));
    const sz = 64 * s, L = lay(ctx, node, sz, { color: DC.ink, a: 1, w: 700 });
    const lw = lay(ctx, R(lhs, G(0.3), St('='), G(0.3)), sz).w, ow = lay(ctx, outer, sz).w, tw = lay(ctx, R(G(0.25), St('×'), G(0.25)), sz).w, iw = lay(ctx, ip, sz).w;
    const pad = 40 * s, w = L.w + pad * 2, h = L.a + L.d + 150 * s + pad * 1.6;
    return { w, h, draw(x, y) {
      text(ctx, s, '합성함수의 미분  chain rule', x + pad, y + pad + 8 * s, 24, DC.dim, 'left', 600);
      const bx = x + pad, by = y + pad * 1.4 + L.a + 20 * s; L.draw(bx, by);
      const lab = (cx, str, a, col) => { ctx.save(); ctx.globalAlpha *= a; text(ctx, s, str, cx, by + L.d + 62 * s, 32, col, 'center', 800); ctx.strokeStyle = col; ctx.lineWidth = 2.5 * s; ctx.beginPath(); ctx.moveTo(cx - 70 * s, by + L.d + 16 * s); ctx.lineTo(cx + 70 * s, by + L.d + 16 * s); ctx.stroke(); ctx.restore(); };
      lab(bx + lw + ow / 2, '겉의 미분', a2, DC.f); lab(bx + lw + ow + tw + iw / 2, '속의 미분', a4, DC.g);
    } };
  },
  // interior local extremum of a differentiable f: f′(c) = 0 (horizontal tangent at the top of the curve)
  ext(ctx, c, t, s) {
    const a1 = pop(t, c.at?.graph ?? c.t0), a2 = pop(t, c.at?.ext ?? c.t0), a3 = pop(t, c.at?.zero ?? c.t0);
    const gw = 420 * s, gh = 270 * s, pad = 34 * s;
    const node = R(St(R(fx('f′', it('c')), G(0.25), St('='), G(0.25)), { color: DC.tan, a: a3 }), St('0', { color: DC.tan, a: a3, w: 800, glow: glowAt(t, c.at?.zero, 1.6) * 2 }));
    const L = lay(ctx, node, 80 * s), tw = 420 * s;
    const w = pad * 3 + gw + Math.max(L.w, tw), h = gh + pad * 2;
    return { w, h, draw(x, y) {
      ctx.save(); ctx.globalAlpha *= a1; miniGraph(ctx, x + pad, y + pad, gw, gh, s, { h: 0.0001, pts: 0, sec: 0, tanAt: XMAX, ext: a2 }); ctx.restore();
      const tx = x + pad * 2 + gw;
      ctx.save(); ctx.globalAlpha *= a2; text(ctx, s, '미분 가능한 내부 극값', tx, y + pad + 44 * s, 38, DC.ink, 'left', 800);
      text(ctx, s, 'interior local max / min, f differentiable', tx, y + pad + 84 * s, 22, DC.dim, 'left', 600); ctx.restore();
      L.draw(tx, y + pad + 84 * s + 30 * s + L.a);
      ctx.save(); ctx.globalAlpha *= a3; text(ctx, s, '접선이 수평: 기울기 0', tx, y + h - pad, 28, DC.tan, 'left', 700); ctx.restore();
    } };
  },
  // final hook: secant → tangent, large
  sectan(ctx, c, t, s) {
    const gw = 640 * s, gh = 380 * s, pad = 32 * s, w = gw + pad * 2, h = gh + pad * 2 + 80 * s, hv = hAt(c.hk, t), m = secSlope(A0, hv);
    return { w, h, draw(x, y) {
      miniGraph(ctx, x + pad, y + pad, gw, gh, s, { h: hv, sec: 1, legs: 0.7 * clamp(Math.abs(hv) / 0.3), tan: ease((0.12 - Math.abs(hv)) / 0.1), labels: true });
      const zero = Math.abs(hv) < 0.004;
      const node = zero ? R(St('접선', { color: DC.tan, w: 800 }), St('  기울기 ', { color: DC.ink }), St(fx('f′', '0'), { color: DC.tan }), St(' = 1', { color: DC.tan, w: 800 }))
        : R(St('할선', { color: DC.sec, w: 800 }), St('  기울기 ', { color: DC.ink }), St(Fr(DY({ color: DC.dy }), DX({ color: DC.dx })), {}), St(` = ${m.toFixed(2)}`, { color: DC.sec, w: 700 }));
      lay(ctx, node, 38 * s).draw(x + pad, y + h - pad * 0.9);
    } };
  },
  // f′(a) = lim_{h→0} {f(a+h) − f(a)}/h = 순간의 변화율
  final(ctx, c, t, s) {
    const a1 = pop(t, c.at?.lhs ?? c.t0), a2 = pop(t, c.at?.rhs ?? c.t0);
    const node = R(St(fx('f′', it('a')), { color: DC.tan, a: a1 }), G(0.3), St('=', { a: a1 }), G(0.3), St(lim(R(it('h'), St('→0'))), { a: a1 }), G(0.2),
      St(Fr(R(fx('f', R(it('a'), St(' + '), it('h'))), St(' − '), fx('f', it('a'))), it('h')), { a: a1 }));
    const sub = R(St('= ', { color: DC.ink }), St('순간의 변화율', { color: DC.tan, w: 800, glow: glowAt(t, c.at?.rhs) * 1.5 }));
    const L = lay(ctx, node, 62 * s, { color: DC.ink, a: 1, w: 700 }), L2 = lay(ctx, sub, 46 * s, { color: '#fff', a: a2, w: 700 }), pad = 36 * s;
    const w = Math.max(L.w, L2.w) + pad * 2, h = L.a + L.d + L2.a + L2.d + pad * 2.8;
    return { w, h, draw(x, y) { L.draw(x + pad, y + pad + L.a); L2.draw(x + pad, y + pad * 1.8 + L.a + L.d + L2.a); } };
  },
};

// the closing "blackboard" summary: secant -> tangent graph + the five results of the song, revealed row by row
CARDS.summary = function summary(ctx, c, t, s) {
  const A = c.at || {}, hv = hAt(c.hk || [[0, 1.4]], t);
  const fpx = (n, arg, col) => St(R(pr(n), St('('), arg, St(')')), { color: col });
  const gx = () => St(fx('g', X()), { color: DC.g });
  const rowsSpec = [
    [R(St(fx('f′', it('a')), { color: DC.tan }), G(0.3), St('='), G(0.3), lim(R(it('h'), St('→0'))), G(0.2), Fr(R(fx('f', R(it('a'), St(' + '), it('h'))), St(' − '), fx('f', it('a'))), it('h'))), A.r1],
    [R(St('=  '), St('순간의 변화율  =  접선의 기울기', { color: DC.tan, w: 800 })), A.r1b ?? A.r1],
    [R(St(R(St('('), Sup(X(), it('n')), St(')′'))), G(0.3), St('='), G(0.3), St(it('n'), { color: DC.tan }), G(0.1), Sup(X(), R(it('n'), St('−1')))), A.r2],
    [R(St('{'), St(fx('f', X()), { color: DC.f }), gx(), St('}′'), G(0.25), St('='), G(0.25), fpx('f', X(), DC.f), gx(), G(0.2), St('+'), G(0.2), St(fx('f', X()), { color: DC.f }), fpx('g', X(), DC.g)), A.r3],
    [R(St('{'), St(R(it('f'), St('('), gx(), St(')')), { color: DC.f }), St('}′'), G(0.25), St('='), G(0.25), St(R(pr('f'), St('('), gx(), St(')')), { color: DC.f }), G(0.15), St('·'), G(0.15), fpx('g', X(), DC.g)), A.r4],
    [R(St('미분 가능한 내부 극값:   ', { w: 700 }), St(fx('f′', it('c')), { color: DC.tan }), St('  =  0', { color: DC.tan, w: 800 })), A.r5],
  ];
  const fs = 50 * s, rows = rowsSpec.map(([n, t0]) => [lay(ctx, n, fs, { color: DC.ink, a: pop(t, t0, 0.45), w: 700 }), t0]);
  const title = lay(ctx, St('미분계수 한 장 정리', { color: DC.tan, w: 800 }), 46 * s, { color: DC.tan, a: pop(t, A.title ?? c.t0), w: 800 });
  const cap = lay(ctx, R(St('할선 → 접선   ', { w: 800, color: DC.tan }), St('(', {}), DX({ color: DC.dx }), St(' → 0)')), 34 * s, { color: DC.ink, a: pop(t, A.graph ?? c.t0), w: 700 });
  const gw = 560 * s, gh = 400 * s, pad = 44 * s, gap = 26 * s;
  const rw = Math.max(...rows.map(([L]) => L.w)), rh = rows.reduce((acc, [L]) => acc + L.a + L.d + gap, -gap);
  const w = pad * 3 + gw + rw, h = pad * 2 + title.a + title.d + 30 * s + Math.max(gh + cap.a + cap.d + 20 * s, rh);
  return { w, h, draw(x, y) {
    title.draw(x + pad, y + pad + title.a);
    const top = y + pad + title.a + title.d + 30 * s;
    ctx.save(); ctx.globalAlpha *= pop(t, A.graph ?? c.t0, 0.5);
    miniGraph(ctx, x + pad, top, gw, gh, s, { h: hv, sec: 1, legs: 0, tan: ease((0.12 - Math.abs(hv)) / 0.1), labels: true });
    ctx.restore();
    cap.draw(x + pad + (gw - cap.w) / 2, top + gh + 20 * s + cap.a);
    let yy = top; const rx = x + pad * 2 + gw;
    for (const [L] of rows) { L.draw(rx, yy + L.a); yy += L.a + L.d + gap; }
  } };
};
// draw a card with no glass panel, fitted into a W x H canvas (the 3-D blackboard in props_deriv.js)
export function drawCardOn(ctx, W, H, t, c) {
  const ref = CARDS[c.type](ctx, { ...c, at: {} }, c.t1 - 1e-3, 1);
  const sc = Math.min(W * 0.94 / ref.w, H * 0.9 / ref.h);
  const k = CARDS[c.type](ctx, c, t, sc);
  k.draw((W - k.w) / 2, (H - k.h) / 2);
}
export function drawDerivCards(ctx, W, H, t, cards, layout, topMin = 0) {
  const port = layout === 'portrait';
  const s = (port ? W / 1080 : H / 1080) * (port ? 1.1 : 1.0);
  for (const c of cards || []) {
    if (t < c.t0 || t >= c.t1) continue;
    if (c.only && c.only !== (port ? 'portrait' : 'landscape')) continue;
    const fi = clamp((t - c.t0) / 0.35), fo = clamp((c.t1 - t) / 0.35), a = Math.min(fi, fo);
    if (a <= 0.003) continue;
    // size is fixed per card (computed with every element revealed) so reveals never resize the panel
    const ref = CARDS[c.type](ctx, { ...c, at: {} }, c.t1 - 1e-3, s);
    const P = port ? { ...c, ...(c.p || {}) } : c;
    let sc;
    if (P.fit === 'center') sc = s * Math.min(W * (port ? 0.92 : 0.66) / ref.w, H * (port ? 0.4 : 0.56) / ref.h, port ? 2.4 : 2.2);
    else sc = s * Math.min((P.scale ?? 1.25), W * (port ? 0.92 : 0.46) / ref.w * s / s, H * (port ? 0.34 : 0.5) / ref.h);
    const k = CARDS[c.type](ctx, c, t, sc);
    let x, y;
    const side = port ? (P.side === 'l' || P.side === 'r' ? 'c' : P.side ?? 'c') : (P.side ?? 'r');
    const mx = (port ? 48 : 90) * s;
    if (P.fit === 'center' || side === 'c') x = (W - k.w) / 2; else if (side === 'l') x = mx; else x = W - mx - k.w;
    if (P.fit === 'center') y = H * (port ? 0.38 : 0.42) - k.h / 2; else y = H * (P.y ?? (port ? 0.08 : 0.1));
    if (port && topMin) y = Math.max(y, H * topMin);   // Shorts: keep cards below the burned-in header
    const dy = (1 - ease(fi)) * 16 * s;
    ctx.save(); ctx.globalAlpha = a;
    if (fi < 1 || fo < 1) ctx.filter = `blur(${((1 - Math.min(ease(fi), ease(fo))) * 6 * s).toFixed(1)}px)`;
    glass(ctx, x, y + dy, k.w, k.h, sc, c.accent ? DC[c.accent] || c.accent : null, P.fit === 'center' ? 0.82 : 0.72);
    k.draw(x, y + dy);
    ctx.restore();
  }
}
void Sup; void ko; void drawMath;
