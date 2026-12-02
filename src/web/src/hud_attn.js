// Science panels for song #2 (Attention). All values come from attn.js (live computation).
// Colour language: query = cyan, key = magenta, value = gold, attention weight = white/violet heat.
import { card, arrow, f, COL } from './hud.js';
import { TOKENS, D, pe, X, attention, example, layerNorm, blockExample, NEXT, nextProbs, POLY, EMBED2D, TOKENIZE, softmax, QI, KI } from './attn.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const fx = (v, n = 2) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(n);
function chip(ctx, x, y, w, h, s, text, col, a = 1, fill = 'rgba(255,255,255,0.06)') {
  ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = fill; ctx.strokeStyle = col; ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10 * s); ctx.fill(); ctx.stroke();
  ctx.fillStyle = COL.white; ctx.textAlign = 'center'; ctx.fillText(text, x + w / 2, y + h * 0.66); ctx.restore();
}
function heat(v) { const a = clamp(v); return `rgba(${Math.round(120 + 135 * a)},${Math.round(90 + 120 * a)},255,${0.08 + 0.85 * a})`; }
function matrix(ctx, x, y, cell, s, A, opt = {}) {
  const n = A.length;
  f(ctx, 600, s, 17); ctx.textAlign = 'right'; ctx.fillStyle = COL.dim;
  for (let i = 0; i < n; i++) { ctx.fillStyle = i === opt.row ? COL.cyan : COL.dim; ctx.fillText(TOKENS[i], x - 10 * s, y + (i + 0.65) * cell); }
  ctx.save(); ctx.textAlign = 'left';
  for (let j = 0; j < n; j++) { ctx.save(); ctx.translate(x + (j + 0.6) * cell, y - 10 * s); ctx.rotate(-0.7); ctx.fillStyle = j === opt.col ? COL.mag : COL.dim; ctx.fillText(TOKENS[j], 0, 0); ctx.restore(); }
  ctx.restore();
  const shown = opt.reveal ?? n * n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const k = i * n + j; if (k >= shown) continue;
    const v = A[i][j], masked = opt.mask && j > i;
    ctx.fillStyle = masked ? 'rgba(40,30,60,0.9)' : heat(v);
    ctx.fillRect(x + j * cell + 1.5 * s, y + i * cell + 1.5 * s, cell - 3 * s, cell - 3 * s);
    if (opt.nums && !masked) { f(ctx, 600, s, cell > 46 * s ? 15 : 12); ctx.fillStyle = v > 0.5 ? '#160c2c' : 'rgba(240,236,255,0.8)'; ctx.textAlign = 'center'; ctx.fillText(v.toFixed(2), x + (j + 0.5) * cell, y + (i + 0.62) * cell); }
    if (masked) { f(ctx, 600, s, 15); ctx.fillStyle = 'rgba(255,120,170,0.6)'; ctx.textAlign = 'center'; ctx.fillText('−∞', x + (j + 0.5) * cell, y + (i + 0.62) * cell); }
  }
  if (opt.row !== undefined) { ctx.strokeStyle = COL.cyan; ctx.lineWidth = 3 * s; ctx.strokeRect(x, y + opt.row * cell, n * cell, cell); }
}
function bars(ctx, x, y, w, h, s, vals, labels, col, opt = {}) {
  const n = vals.length, bw = w / n, mx = opt.max ?? Math.max(...vals.map(Math.abs), 1e-6);
  for (let i = 0; i < n; i++) {
    const v = vals[i] * (opt.grow ?? 1), bh = (Math.abs(v) / mx) * h * 0.82;
    ctx.fillStyle = (opt.colors && opt.colors[i]) || col; ctx.globalAlpha = opt.hi === undefined || opt.hi === i ? 1 : 0.55;
    ctx.fillRect(x + i * bw + bw * 0.18, y + h - bh, bw * 0.64, bh); ctx.globalAlpha = 1;
    f(ctx, 700, s, 18); ctx.fillStyle = COL.white; ctx.textAlign = 'center'; ctx.fillText(opt.fmt ? opt.fmt(vals[i]) : vals[i].toFixed(2), x + (i + 0.5) * bw, y + h - bh - 10 * s);
    f(ctx, 600, s, 18); ctx.fillStyle = opt.hi === i ? COL.white : COL.dim; ctx.fillText(labels[i], x + (i + 0.5) * bw, y + h + 26 * s);
  }
}
function vec(ctx, x, y, s, v, col, label, cw = 74) {
  f(ctx, 700, s, 22); ctx.fillStyle = col; ctx.textAlign = 'right'; ctx.fillText(label, x - 14 * s, y + 30 * s);
  ctx.textAlign = 'center';
  v.forEach((q, i) => { ctx.strokeStyle = col; ctx.lineWidth = 2 * s; ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.beginPath(); ctx.roundRect(x + i * cw * s, y, (cw - 8) * s, 44 * s, 8 * s); ctx.fill(); ctx.stroke(); f(ctx, 700, s, 20); ctx.fillStyle = COL.white; ctx.fillText(fx(q), x + i * cw * s + (cw - 8) * s / 2, y + 30 * s); });
}
const H1 = attention(), H2c = attention({ head: 2, causal: true }), H1c = attention({ causal: true }), EX = example();

export const ATTN_PANELS = {
  tokens(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Tokenization   토큰화', 'text is split into tokens; each token gets an id (illustrative subword split)');
    f(ctx, 700, s, 24); ctx.fillStyle = COL.dim; ctx.textAlign = 'left'; ctx.fillText(`“${TOKENIZE.text}”`, x + 40 * s, y + 150 * s);
    let cx = x + 40 * s; const n = TOKENIZE.pieces.length;
    TOKENIZE.pieces.forEach((pc, i) => { const a = ease(p * (n + 2) - i - 0.5); f(ctx, 700, s, 24); const tw = ctx.measureText(pc).width + 30 * s; chip(ctx, cx, y + 190 * s + (1 - a) * 20 * s, tw, 52 * s, s, pc.replace(' ', '␣'), COL.cyan, a); f(ctx, 600, s, 17); ctx.globalAlpha = a; ctx.fillStyle = COL.gold; ctx.textAlign = 'center'; ctx.fillText(String(TOKENIZE.ids[i]), cx + tw / 2, y + 270 * s); ctx.globalAlpha = 1; cx += tw + 12 * s; });
    f(ctx, 600, s, 21); ctx.fillStyle = COL.dim; ctx.textAlign = 'left'; ctx.fillText('our sentence:', x + 40 * s, y + 340 * s);
    cx = x + 40 * s; f(ctx, 700, s, 24);
    TOKENS.forEach((tk, i) => { const a = ease(p * 3 - 1 - i * 0.15); const tw = ctx.measureText(tk).width + 28 * s; chip(ctx, cx, y + 360 * s, tw, 50 * s, s, tk, COL.white, a); cx += tw + 10 * s; });
  },
  embed(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Embedding   임베딩', 'each token becomes a vector; similar meanings sit close together (illustrative 2-D map)');
    const cx = x + w * 0.38, cy = y + h * 0.58, R = Math.min(w * 0.3, h * 0.33);
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 1.5 * s; ctx.beginPath(); ctx.moveTo(cx - R * 1.1, cy); ctx.lineTo(cx + R * 1.1, cy); ctx.moveTo(cx, cy - R * 1.05); ctx.lineTo(cx, cy + R * 1.05); ctx.stroke();
    EMBED2D.forEach(([wd, ex, ey], i) => { const a = ease(p * 2.2 - i * 0.08); ctx.globalAlpha = a; const px = cx + ex * R, py = cy - ey * R; ctx.fillStyle = ['cat', 'dog', 'kitten'].includes(wd) ? COL.gold : ['tired', 'sleepy', 'happy'].includes(wd) ? COL.mag : ['sat', 'ran', 'walked'].includes(wd) ? COL.cyan : COL.white; ctx.beginPath(); ctx.arc(px, py, 7 * s, 0, 7); ctx.fill(); f(ctx, 600, s, 19); ctx.textAlign = 'left'; ctx.fillText(wd, px + 11 * s, py + 6 * s); ctx.globalAlpha = 1; });
    const ve = X[1].map((v, i) => v - 0.25 * pe(1)[i]); // pure embedding of "cat"
    f(ctx, 700, s, 22); ctx.fillStyle = COL.gold; ctx.textAlign = 'left'; ctx.fillText('“cat” →', x + w * 0.72, y + h * 0.42);
    f(ctx, 600, s, 21); ctx.fillStyle = COL.white; ve.forEach((v, i) => ctx.fillText(fx(v), x + w * 0.72 + 6 * s, y + h * 0.42 + (34 + i * 30) * s));
    f(ctx, 600, s, 16); ctx.fillStyle = COL.dim; ctx.fillText('d = 4 (real models: 768+)', x + w * 0.72, y + h * 0.42 + 170 * s);
  },
  posenc(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Positional encoding   위치 인코딩', 'PE(p, 2i) = sin(p / 10000^(2i/d)),  PE(p, 2i+1) = cos(p / 10000^(2i/d))');
    const n = TOKENS.length, cell = Math.min(62 * s, (w * 0.5) / n), x0 = x + 150 * s, y0 = y + 150 * s;
    for (let pp = 0; pp < n; pp++) {
      const a = ease(p * 2 - pp * 0.12); ctx.globalAlpha = a;
      f(ctx, 600, s, 18); ctx.fillStyle = COL.dim; ctx.textAlign = 'right'; ctx.fillText(`${pp} ${TOKENS[pp]}`, x0 - 12 * s, y0 + (pp + 0.62) * cell * 0.8);
      pe(pp).forEach((v, i) => { ctx.fillStyle = v >= 0 ? `rgba(95,227,255,${0.15 + 0.75 * v})` : `rgba(255,95,162,${0.15 - 0.75 * v})`; ctx.fillRect(x0 + i * cell, y0 + pp * cell * 0.8, cell - 3 * s, cell * 0.8 - 3 * s); f(ctx, 600, s, 14); ctx.fillStyle = COL.white; ctx.textAlign = 'center'; ctx.fillText(fx(v), x0 + (i + 0.5) * cell, y0 + (pp + 0.62) * cell * 0.8); });
      ctx.globalAlpha = 1;
    }
    f(ctx, 600, s, 18); ctx.fillStyle = COL.dim; ctx.textAlign = 'center'; ['sin₀', 'cos₀', 'sin₁', 'cos₁'].forEach((l, i) => ctx.fillText(l, x0 + (i + 0.5) * cell, y0 - 10 * s));
    const gx = x0 + 4 * cell + 60 * s, gw = x + w - gx - 40 * s, gy = y0 + 20 * s, gh = n * cell * 0.8 - 40 * s;
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 1.5 * s; ctx.beginPath(); ctx.moveTo(gx, gy + gh / 2); ctx.lineTo(gx + gw, gy + gh / 2); ctx.stroke();
    for (const [k, col] of [[0, COL.cyan], [2, COL.mag]]) { ctx.strokeStyle = col; ctx.lineWidth = 3 * s; ctx.beginPath(); for (let i = 0; i <= 80; i++) { const pp = (i / 80) * 6.5 * ease(p * 1.5); const v = pe(pp)[k]; const px = gx + (pp / 6.5) * gw, py = gy + gh / 2 - v * gh * 0.45; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
    f(ctx, 600, s, 17); ctx.fillStyle = COL.dim; ctx.textAlign = 'left'; ctx.fillText('X = embedding + 0.25 · PE', gx, gy + gh + 34 * s);
  },
  context(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Same word, different meaning   문맥', '“bank” attends to its neighbours; softmax of similarity scores (illustrative)');
    POLY.forEach((sen, r) => {
      const wts = softmax(sen.scores), y0 = y + (170 + r * 170) * s, a = ease(p * 2 - r * 0.5);
      ctx.globalAlpha = a; let cx = x + 60 * s; const pos = [];
      sen.words.forEach((wd, i) => { f(ctx, 700, s, 26); const tw = ctx.measureText(wd).width + 30 * s; chip(ctx, cx, y0, tw, 54 * s, s, wd, i === 2 ? COL.cyan : COL.white); pos.push(cx + tw / 2); cx += tw + 26 * s; });
      for (let i = 0; i < 2; i++) { const lw = 2 + 10 * wts[i]; ctx.strokeStyle = `rgba(255,255,255,${0.25 + 0.7 * wts[i]})`; ctx.lineWidth = lw * s; ctx.beginPath(); ctx.moveTo(pos[2], y0 - 4 * s); ctx.quadraticCurveTo((pos[2] + pos[i]) / 2, y0 - (60 + 20 * (2 - i)) * s, pos[i], y0 - 4 * s); ctx.stroke(); f(ctx, 700, s, 18); ctx.fillStyle = COL.gold; ctx.textAlign = 'center'; ctx.fillText(wts[i].toFixed(2), (pos[2] + pos[i]) / 2, y0 - (52 + 20 * (2 - i)) * s); }
      f(ctx, 700, s, 24); ctx.fillStyle = COL.gold; ctx.textAlign = 'left'; ctx.fillText('→  ' + sen.meaning, cx + 20 * s, y0 + 36 * s);
      ctx.globalAlpha = 1;
    });
  },
  qk(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Query and key   쿼리와 키', 'Q = X·W_Q (what I look for),  K = X·W_K (what I offer)   ·  d = 4, illustrative weights');
    vec(ctx, x + 250 * s, y + 140 * s, s, EX.q, COL.cyan, `q(“${TOKENS[QI]}”)`);
    const a = ease(p * 1.6);
    H1.K.forEach((k, j) => { ctx.globalAlpha = j === KI ? 1 : 0.35 + 0.3 * a; vec(ctx, x + 250 * s, y + (220 + j * 52) * s, s, k, j === KI ? COL.mag : 'rgba(255,95,162,0.6)', `k(“${TOKENS[j]}”)`, 74); ctx.globalAlpha = 1; });
  },
  dot(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Dot product   내적', `score = q · k / √d   for query “${TOKENS[QI]}” and key “${TOKENS[KI]}”`);
    const x0 = x + 230 * s;
    vec(ctx, x0, y + 150 * s, s, EX.q, COL.cyan, 'q');
    vec(ctx, x0, y + 215 * s, s, EX.k, COL.mag, 'k');
    const a = ease(p * 2 - 0.3); ctx.globalAlpha = a;
    vec(ctx, x0, y + 300 * s, s, EX.prod, COL.white, 'q ⊙ k');
    f(ctx, 800, s, 34); ctx.fillStyle = COL.white; ctx.textAlign = 'left';
    const b = ease(p * 2 - 0.9); ctx.globalAlpha = b;
    ctx.fillText(`Σ = ${EX.qk.toFixed(2)}`, x0, y + 410 * s);
    ctx.fillStyle = COL.gold; ctx.fillText(`÷ √${D} = ${EX.score.toFixed(2)}`, x0 + 230 * s, y + 410 * s);
    f(ctx, 600, s, 20); ctx.fillStyle = COL.dim; ctx.fillText('large score = query and key point the same way (similar)', x0, y + 455 * s);
    ctx.globalAlpha = 1;
  },
  softmax(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Softmax   소프트맥스', 'weights = exp(score) / Σ exp(score)  →  positive, they add up to 1');
    const bw = w - 120 * s, y0 = y + 130 * s, bh = (h - 250 * s) / 2;
    f(ctx, 700, s, 20); ctx.fillStyle = COL.dim; ctx.textAlign = 'left'; ctx.fillText(`scores (query “${TOKENS[QI]}”)`, x + 60 * s, y0);
    bars(ctx, x + 60 * s, y0 + 10 * s, bw, bh * 0.85, s, EX.scores, TOKENS, COL.violet, { hi: KI, fmt: (v) => fx(v) });
    const g = ease(p * 1.8 - 0.4);
    ctx.globalAlpha = 0.3 + 0.7 * g; f(ctx, 700, s, 20); ctx.fillStyle = COL.dim; ctx.textAlign = 'left'; ctx.fillText('softmax weights   Σ = 1.00', x + 60 * s, y0 + bh + 40 * s);
    bars(ctx, x + 60 * s, y0 + bh + 50 * s, bw, bh * 0.85, s, EX.weights, TOKENS, COL.gold, { hi: KI, max: 1, grow: g });
    ctx.globalAlpha = 1;
  },
  matrix(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Self-attention   셀프 어텐션', 'every token looks at every token: A = softmax(QKᵀ/√d)  ·  rows sum to 1');
    const cell = Math.min(54 * s, (h - 190 * s) / 7);
    matrix(ctx, x + 190 * s, y + 160 * s, cell, s, H1.A, { row: QI, col: KI, nums: true, reveal: Math.floor(ease(p * 1.4) * 49) + 1 });
    f(ctx, 700, s, 22); ctx.fillStyle = COL.cyan; ctx.textAlign = 'left';
    ctx.fillText(`“${TOKENS[QI]}” → “${TOKENS[KI]}”  ${H1.A[QI][KI].toFixed(2)}`, x + 190 * s + 7 * cell + 40 * s, y + 160 * s + (QI + 0.65) * cell);
    f(ctx, 600, s, 18); ctx.fillStyle = COL.dim; ctx.fillText('the pronoun finds what it refers to', x + 190 * s + 7 * cell + 40 * s, y + 160 * s + (QI + 1.4) * cell);
  },
  wsum(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Weighted sum   가중합', `output(“${TOKENS[QI]}”) = Σⱼ aⱼ · vⱼ    (V = X·W_V)`);
    const x0 = x + 70 * s, y0 = y + 140 * s, rh = 36 * s;
    TOKENS.forEach((tk, j) => {
      const a = EX.weights[j], g = ease(p * 2 - j * 0.1);
      ctx.globalAlpha = 0.25 + 0.75 * Math.min(1, a * 3) * g;
      f(ctx, 600, s, 18); ctx.fillStyle = COL.white; ctx.textAlign = 'left'; ctx.fillText(`${a.toFixed(2)} ×`, x0, y0 + j * rh + 22 * s);
      ctx.fillStyle = COL.gold; ctx.fillText(`v(${tk})`, x0 + 76 * s, y0 + j * rh + 22 * s);
      EX.V[j].forEach((v, c) => { ctx.fillStyle = `rgba(255,207,110,${0.2 + 0.6 * Math.abs(v)})`; ctx.fillRect(x0 + 200 * s + c * 52 * s, y0 + j * rh + 4 * s, 46 * s * Math.min(1, Math.abs(v)), 24 * s); });
      ctx.globalAlpha = 1;
    });
    const g2 = ease(p * 2 - 1.0); ctx.globalAlpha = g2;
    arrow(ctx, x0 + 420 * s, y0 + 3.5 * rh, x0 + 500 * s, y0 + 3.5 * rh, COL.white, s, 3);
    vec(ctx, x0 + 610 * s, y0 + 3 * rh, s, EX.out, COL.gold, 'out', 70);
    f(ctx, 600, s, 18); ctx.fillStyle = COL.dim; ctx.textAlign = 'left'; ctx.fillText('mostly the meaning of “cat” (weight 0.92)', x0 + 520 * s, y0 + 5 * rh);
    ctx.globalAlpha = 1;
  },
  multihead(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Multi-head attention   멀티헤드', 'several heads with their own W_Q, W_K, W_V look for different relations (causal, decoder-style)');
    const cell = Math.min(44 * s, (w * 0.36) / 7), y0 = y + 175 * s;
    matrix(ctx, x + 140 * s, y0, cell, s, H1c.A, { row: QI, reveal: Math.floor(ease(p * 1.5) * 49) + 1, mask: true });
    matrix(ctx, x + w * 0.56, y0, cell, s, H2c.A, { reveal: Math.floor(ease(p * 1.5 - 0.3) * 49) + 1, mask: true });
    f(ctx, 700, s, 21); ctx.textAlign = 'left'; ctx.fillStyle = COL.cyan; ctx.fillText('head 1: who does “it” mean?', x + 140 * s, y0 + 7 * cell + 40 * s);
    ctx.fillStyle = COL.mag; ctx.fillText('head 2: the previous word', x + w * 0.56, y0 + 7 * cell + 40 * s);
  },
  block(ctx, x, y, w, h, s, p, _v, tr) {
    const focus = (tr && tr.focus) || 'res';
    card(ctx, x, y, w, h, s, 'Transformer block   트랜스포머 블록', 'attention → add & norm → feed-forward → add & norm, stacked N times');
    const bx = x + 60 * s, by = y + 130 * s, bw = 300 * s, bh = 48 * s;
    const boxes = [['Multi-head attention', 'attn', COL.cyan], ['Add & LayerNorm', 'ln', COL.white], ['Feed-forward network', 'ffn', COL.gold], ['Add & LayerNorm', 'ln', COL.white]];
    const yy = (i) => by + h * 0.62 - i * (bh + 26 * s) - 40 * s;
    f(ctx, 700, s, 19);
    boxes.forEach(([lbl, key, col], i) => { const on = key === focus || (focus === 'stack'); ctx.globalAlpha = on ? 1 : 0.45; chip(ctx, bx + 40 * s, yy(i), bw, bh, s, lbl, col, 1, on ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.04)'); ctx.globalAlpha = 1; if (i) arrow(ctx, bx + 40 * s + bw / 2, yy(i - 1), bx + 40 * s + bw / 2, yy(i) + bh + 2 * s, COL.dim, s, 2); });
    // residual skips
    for (const [a, b] of [[0, 1], [2, 3]]) { const on = focus === 'res'; ctx.strokeStyle = on ? COL.mag : 'rgba(255,95,162,0.35)'; ctx.lineWidth = (on ? 4 : 2) * s; ctx.beginPath(); ctx.moveTo(bx + 40 * s, yy(a) + bh + 12 * s); ctx.lineTo(bx + 10 * s, yy(a) + bh + 12 * s); ctx.lineTo(bx + 10 * s, yy(b) + bh / 2); ctx.lineTo(bx + 36 * s, yy(b) + bh / 2); ctx.stroke(); }
    f(ctx, 700, s, 18); ctx.fillStyle = focus === 'res' ? COL.mag : COL.dim; ctx.textAlign = 'left'; ctx.fillText('residual: x + f(x)', bx - 20 * s, yy(0) + bh + 40 * s);
    // right side: the computed example for the focus
    const rx = x + w * 0.5, ry = y + 150 * s; const B = blockExample();
    f(ctx, 700, s, 22); ctx.textAlign = 'left';
    if (focus === 'res') { ctx.fillStyle = COL.white; ctx.fillText('x  (token “it”)', rx, ry); vec(ctx, rx + 40 * s, ry + 14 * s, s, B.x, COL.white, '', 74); ctx.fillText('+ attention(x)', rx, ry + 100 * s); vec(ctx, rx + 40 * s, ry + 114 * s, s, B.a, COL.cyan, '', 74); ctx.fillStyle = COL.mag; ctx.fillText('= x + attention(x)   (memory kept)', rx, ry + 200 * s); vec(ctx, rx + 40 * s, ry + 214 * s, s, B.r, COL.mag, '', 74); }
    else if (focus === 'ln') { const L = B.ln; ctx.fillStyle = COL.white; ctx.fillText(`before: mean ${L.mean.toFixed(2)}, variance ${L.variance.toFixed(2)}`, rx, ry); vec(ctx, rx + 40 * s, ry + 14 * s, s, B.r, COL.white, '', 74); const m2 = L.y.reduce((a, b) => a + b, 0) / 4, v2 = L.y.reduce((a, b) => a + (b - m2) ** 2, 0) / 4; ctx.fillStyle = COL.gold; ctx.fillText(`after (x − μ)/σ: mean ${Math.abs(m2).toFixed(2)}, variance ${v2.toFixed(2)}`, rx, ry + 120 * s); vec(ctx, rx + 40 * s, ry + 134 * s, s, L.y, COL.gold, '', 74); f(ctx, 600, s, 18); ctx.fillStyle = COL.dim; ctx.fillText('(learned scale γ and shift β omitted)', rx, ry + 230 * s); }
    else if (focus === 'ffn') { ctx.fillStyle = COL.gold; ctx.fillText('FFN(x) = W₂ · ReLU(W₁x + b₁) + b₂', rx, ry); f(ctx, 600, s, 19); ctx.fillStyle = COL.white; ctx.fillText('applied to every token separately', rx, ry + 40 * s); ctx.fillText('hidden width is usually 4 × d', rx, ry + 74 * s);
      const n1 = 4, n2 = 8; for (let i = 0; i < n1; i++) for (let j = 0; j < n2; j++) { ctx.strokeStyle = 'rgba(255,207,110,0.25)'; ctx.lineWidth = 1.5 * s; ctx.beginPath(); ctx.moveTo(rx + 40 * s, ry + (130 + i * 40) * s + 20 * s); ctx.lineTo(rx + 200 * s, ry + (110 + j * 22) * s); ctx.stroke(); ctx.beginPath(); ctx.moveTo(rx + 200 * s, ry + (110 + j * 22) * s); ctx.lineTo(rx + 360 * s, ry + (130 + i * 40) * s + 20 * s); ctx.stroke(); }
      for (let i = 0; i < n1; i++) { ctx.fillStyle = COL.white; ctx.beginPath(); ctx.arc(rx + 40 * s, ry + (150 + i * 40) * s, 8 * s, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(rx + 360 * s, ry + (150 + i * 40) * s, 8 * s, 0, 7); ctx.fill(); }
      for (let j = 0; j < n2; j++) { ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(rx + 200 * s, ry + (110 + j * 22) * s, 6 * s, 0, 7); ctx.fill(); } }
    else { ctx.fillStyle = COL.white; ctx.fillText('N identical blocks, stacked', rx, ry); f(ctx, 600, s, 19); ctx.fillStyle = COL.dim; ctx.fillText('each layer refines every token’s vector', rx, ry + 36 * s); ctx.fillText('(GPT-2 small: 12 layers, BERT-base: 12)', rx, ry + 68 * s);
      for (let i = 0; i < 6; i++) { const a = ease(p * 2.5 - i * 0.25); ctx.globalAlpha = a; chip(ctx, rx + 40 * s + i * 14 * s, ry + (300 - i * 34) * s, 260 * s, 40 * s, s, `layer ${i + 1}`, i % 2 ? COL.cyan : COL.violet); ctx.globalAlpha = 1; } }
  },
  mask(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Causal mask   인과 마스크', 'future positions get −∞ before softmax, so a token only sees the past');
    const cell = Math.min(54 * s, (h - 190 * s) / 7);
    matrix(ctx, x + 190 * s, y + 160 * s, cell, s, H1c.A, { mask: true, nums: true, row: QI, reveal: Math.floor(ease(p * 1.4) * 49) + 1 });
    f(ctx, 700, s, 20); ctx.fillStyle = COL.white; ctx.textAlign = 'left';
    ctx.fillText(`row “${TOKENS[QI]}”: sees ${TOKENS.slice(0, QI + 1).join(' ')}`, x + 190 * s + 7 * cell + 40 * s, y + 160 * s + (QI + 0.65) * cell);
    f(ctx, 600, s, 18); ctx.fillStyle = COL.dim; ctx.fillText('upper triangle hidden: the future is masked', x + 190 * s + 7 * cell + 40 * s, y + 160 * s + 1.0 * cell);
  },
  next(ctx, x, y, w, h, s, p) {
    const P = nextProbs();
    card(ctx, x, y, w, h, s, 'Next-token prediction   다음 토큰', 'softmax over the vocabulary gives a probability for every possible next token (illustrative logits)');
    f(ctx, 700, s, 26); ctx.textAlign = 'left'; let cx = x + 50 * s;
    NEXT.context.forEach((tk) => { const tw = ctx.measureText(tk).width + 26 * s; chip(ctx, cx, y + 130 * s, tw, 50 * s, s, tk, COL.white); cx += tw + 10 * s; });
    const pick = ease(p * 2.2 - 1.2);
    chip(ctx, cx, y + 130 * s, 120 * s, 50 * s, s, pick > 0.5 ? NEXT.cands[0] : '?', pick > 0.5 ? COL.gold : COL.dim, 1, pick > 0.5 ? 'rgba(255,207,110,0.18)' : 'rgba(255,255,255,0.04)');
    bars(ctx, x + 60 * s, y + 220 * s, w - 140 * s, h - 330 * s, s, P, NEXT.cands, COL.gold, { max: 1, grow: ease(p * 2), hi: 0, colors: [COL.gold, COL.violet, COL.violet, COL.violet, COL.violet] });
    f(ctx, 600, s, 18); ctx.fillStyle = COL.dim; ctx.textAlign = 'left'; ctx.fillText('pick one, append it, repeat: one word at a time (autoregressive)', x + 60 * s, y + h - 30 * s);
  },
};

// panels with spare room draw their content larger (keeps the card frame; content scales from the card origin)
for (const [k, m] of Object.entries({ dot: 1.3, context: 1.22, tokens: 1.12, block: 1.08, qk: 1.15 })) {
  const fn = ATTN_PANELS[k];
  ATTN_PANELS[k] = (ctx, x, y, w, h, s, ...rest) => fn(ctx, x, y, w, h, s * m, ...rest);
}
