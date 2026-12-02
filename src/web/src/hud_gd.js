// Gradient Descent boards (docs/GRADIENTDESCENT_DIRECTION.md §4). Every path, step and value is computed in
// gdmath.js by running the actual update rules. Colours: gradient = magenta (uphill), update = gold.
import { card, arrow, f, COL } from './hud.js';
import * as G from './gdmath.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const GOLD = '#ffd77a', MAG = '#ff5fa2', TEAL = '#4fe0c0', CORAL = '#ff8f7a', EMER = '#4fdc9a', BLUE = '#6fb8ff';

// cached contour image of fn over [x0,x1]x[y0,y1]
const cimg = new Map();
function contourImage(key, fn, x0, x1, y0, y1, levels, pal = 'gd') {
  if (cimg.has(key)) return cimg.get(key);
  const W = 360, H = 300, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const im = g.createImageData(W, H); let lo = Infinity, hi = -Infinity; const vals = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const v = fn(x0 + (x1 - x0) * i / (W - 1), y1 - (y1 - y0) * j / (H - 1)); vals[j * W + i] = v; lo = Math.min(lo, v); hi = Math.max(hi, v); }
  for (let k = 0; k < W * H; k++) {
    const u = (vals[k] - lo) / (hi - lo + 1e-9), band = Math.abs(((u * levels) % 1) - 0.5) > 0.46;
    const c = [Math.round(18 + 30 * u), Math.round(60 + 90 * (1 - u) * 0.8 + 30 * u), Math.round(70 + 120 * (1 - u))];
    im.data.set(band ? [255, 215, 140, 255] : [...c, 255], k * 4);
  }
  g.putImageData(im, 0, 0); cimg.set(key, cv); return cv;
}
function plotFrame(ctx, x, y, w, h, s) { ctx.strokeStyle = 'rgba(200,220,255,0.3)'; ctx.lineWidth = 1.5 * s; ctx.strokeRect(x, y, w, h); }
function path(ctx, pts, map, col, s, n, wdt = 3, dots = true) {
  ctx.strokeStyle = col; ctx.lineWidth = wdt * s; ctx.beginPath();
  for (let i = 0; i <= Math.min(n, pts.length - 1); i++) { const [px, py] = map(pts[i]); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
  ctx.stroke();
  if (dots) for (let i = 0; i <= Math.min(n, pts.length - 1); i++) { const [px, py] = map(pts[i]); ctx.fillStyle = i === Math.min(n, pts.length - 1) ? '#ffffff' : col; ctx.beginPath(); ctx.arc(px, py, (i === Math.min(n, pts.length - 1) ? 7 : 4) * s, 0, 7); ctx.fill(); }
}
function txt(ctx, s, w, size, col, t, x, y, align = 'left') { f(ctx, w, s, size); ctx.fillStyle = col; ctx.textAlign = align; ctx.fillText(t, x, y); }
const fx = (v, n = 2) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(n);

// quadratic used by the Adam comparison: L = ½(6 x² + 0.6 y²)
const QA = [6.0, 0.6];
function runQuad(kind, n = 30) {
  let th = [-1.6, 1.8]; const P = [th.slice()]; let m = [0, 0], v = [0, 0];
  for (let t = 1; t <= n; t++) {
    const g = th.map((x, i) => QA[i] * x);
    if (kind === 'gd') th = th.map((x, i) => x - 0.3 * g[i]);
    else { m = m.map((mi, i) => 0.9 * mi + 0.1 * g[i]); v = v.map((vi, i) => 0.999 * vi + 0.001 * g[i] * g[i]); th = th.map((x, i) => x - 0.25 * (m[i] / (1 - 0.9 ** t)) / (Math.sqrt(v[i] / (1 - 0.999 ** t)) + 1e-8)); }
    P.push(th.slice());
  }
  return P;
}
const QGD = runQuad('gd'), QADAM = runQuad('adam');

export const GD_PANELS = {
  // gradient (uphill, magenta) and the update rule (gold) with term highlights following the lyric
  gdRule(ctx, x, y, w, h, s, p, v, tr = {}) {
    const upd = tr.phase === 'update';
    card(ctx, x, y, w, h, s, upd ? 'One step the other way   반대로 한 걸음' : 'The gradient points uphill   기울기는 오르막', 'illustrative loss L(θ₁, θ₂); one gradient-descent step');
    const mx = x + 36 * s, my = y + 120 * s, mw = w * 0.46, mh = h - 170 * s;
    ctx.drawImage(contourImage('L2', G.L2, -4, 4, -4, 4, 14), mx, my, mw, mh); plotFrame(ctx, mx, my, mw, mh, s);
    const map = ([a, b]) => [mx + (a + 4) / 8 * mw, my + (4 - b) / 8 * mh];
    const k = upd ? 1 + Math.floor(ease((p - 0.55) / 0.3) * 0.999) : 0, P = G.ATLAS_PATH, th = P[k];
    path(ctx, P, map, GOLD, s, k, 3);
    const [gx, gy] = G.grad2(...th), gn = Math.hypot(gx, gy), [cx, cy] = map(th);
    const ga = ease(p * 3), L = 90 * s;
    if (ga > 0) { ctx.globalAlpha = ga; arrow(ctx, cx, cy, cx + gx / gn * L, cy - gy / gn * L, MAG, s, 5); txt(ctx, s, 800, 22, MAG, '∇L  (uphill)', cx + gx / gn * L + 8 * s, cy - gy / gn * L - 8 * s); ctx.globalAlpha = 1; }
    if (upd && p > 0.3) { const a2 = ease((p - 0.3) * 4); ctx.globalAlpha = a2; arrow(ctx, cx, cy, cx - gx / gn * L * 0.9, cy + gy / gn * L * 0.9, GOLD, s, 5); txt(ctx, s, 800, 22, GOLD, '−α∇L', cx - gx / gn * L - 30 * s, cy + gy / gn * L + 30 * s); ctx.globalAlpha = 1; }
    // right: partial derivatives or the update rule with highlighted terms
    const rx = x + w * 0.54, ry = y + 170 * s;
    if (!upd) {
      txt(ctx, s, 800, 30, MAG, '∇L = ( ∂L/∂θ₁ , ∂L/∂θ₂ )', rx, ry);
      txt(ctx, s, 700, 26, COL.white, `at θ = (${fx(th[0])}, ${fx(th[1])})`, rx, ry + 60 * s);
      txt(ctx, s, 700, 26, MAG, `∇L = (${fx(gx)}, ${fx(gy)})`, rx, ry + 104 * s);
      txt(ctx, s, 600, 22, COL.dim, 'direction of steepest increase', rx, ry + 160 * s);
      txt(ctx, s, 600, 22, COL.dim, '(from differentiation 미분)', rx, ry + 194 * s);
    } else {
      const t = (tr.t0 ?? 0) + p * ((tr.t1 ?? 1) - (tr.t0 ?? 0));
      let hi = -1; for (const [tt, idx] of tr.terms || []) if (t >= tt) hi = idx;
      const parts = [['θₜ₊₁ = ', -9], ['θₜ', 0], [' − ', 1], ['α', 2], [' · ', 3], ['∇L(θₜ)', 4]];
      f(ctx, 800, s, 40); let px = rx;
      for (const [tx, idx] of parts) { const on = idx === hi; ctx.fillStyle = on ? GOLD : (idx === 4 ? MAG : COL.white); if (on) { ctx.save(); ctx.shadowColor = GOLD; ctx.shadowBlur = 18 * s; } ctx.textAlign = 'left'; ctx.fillText(tx, px, ry + 10 * s); if (on) ctx.restore(); px += ctx.measureText(tx).width; }
      const nt = P[Math.min(1, k + 1)], a = 0.9;
      txt(ctx, s, 600, 23, COL.dim, `α = ${a} (learning rate)`, rx, ry + 80 * s);
      txt(ctx, s, 700, 24, COL.white, `θ: (${fx(P[0][0])}, ${fx(P[0][1])}) → (${fx(P[1][0])}, ${fx(P[1][1])})`, rx, ry + 126 * s);
      txt(ctx, s, 700, 24, GOLD, `L: ${G.L2(...P[0]).toFixed(2)} → ${G.L2(...P[1]).toFixed(2)}`, rx, ry + 168 * s);
      txt(ctx, s, 600, 21, COL.dim, 'gradient (magenta) is computed first,', rx, ry + 226 * s);
      txt(ctx, s, 600, 21, COL.dim, 'then the update (gold) moves θ', rx, ry + 256 * s);
      void nt;
    }
  },
  // learning rate triptych on L = θ²
  gdLr(ctx, x, y, w, h, s, p, v, tr = {}) {
    card(ctx, x, y, w, h, s, 'Learning rate α   러닝 레이트', 'L(θ) = θ²,  θ ← θ − α·2θ  (thresholds hold for this function only)');
    const pw = (w - 100 * s) / 3, ph = h - 220 * s, focus = tr.focus ?? -1;
    G.LR_CASES.forEach((c, i) => {
      const px = x + 40 * s + i * (pw + 10 * s), py = y + 130 * s;
      const a = focus < 0 ? 1 : (i === focus ? 1 : 0.45); ctx.save(); ctx.globalAlpha = a;
      plotFrame(ctx, px, py, pw, ph, s);
      const R = 2.3, mapX = (t) => px + (t + R) / (2 * R) * pw, mapY = (l) => py + ph - (l / (R * R)) * ph * 0.95;
      ctx.strokeStyle = 'rgba(200,220,255,0.6)'; ctx.lineWidth = 2 * s; ctx.beginPath(); for (let k = 0; k <= 60; k++) { const t = -R + 2 * R * k / 60; k ? ctx.lineTo(mapX(t), mapY(t * t)) : ctx.moveTo(mapX(t), mapY(t * t)); } ctx.stroke();
      const P = G.lrPath(c.alpha, 1.0, 8), n = Math.floor(ease(p * 1.4 - i * 0.12) * 8);
      ctx.strokeStyle = c.col; ctx.lineWidth = 3 * s; ctx.beginPath(); for (let k = 0; k <= n; k++) { const t = Math.max(-R, Math.min(R, P[k])); k ? ctx.lineTo(mapX(t), mapY(t * t)) : ctx.moveTo(mapX(t), mapY(t * t)); } ctx.stroke();
      for (let k = 0; k <= n; k++) { const t = Math.max(-R, Math.min(R, P[k])); ctx.fillStyle = k === n ? '#fff' : c.col; ctx.beginPath(); ctx.arc(mapX(t), mapY(t * t), 5 * s, 0, 7); ctx.fill(); }
      txt(ctx, s, 800, 24, c.col, `α = ${c.alpha}`, px + 12 * s, py + 34 * s);
      txt(ctx, s, 700, 21, COL.white, c.label, px + pw / 2, py + ph + 36 * s, 'center');
      txt(ctx, s, 600, 19, COL.dim, `θ₈ = ${fx(P[8])}   |1−2α| = ${Math.abs(1 - 2 * c.alpha).toFixed(2)}`, px + pw / 2, py + ph + 66 * s, 'center');
      ctx.restore();
    });
  },
  // SGD: full-batch vs mini-batch (4 of 32 points) on a real least-squares loss
  sgd(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'SGD: mini-batches   미니배치', 'each step uses 4 random examples of 32: noisy, but each step is 8× cheaper');
    const mx = x + 40 * s, my = y + 120 * s, mw = w * 0.56, mh = h - 170 * s;
    const fn = (a, b) => G.sgdLoss(a, b);
    ctx.drawImage(contourImage('sgd', fn, -3.4, 3.0, -2.4, 2.6, 12), mx, my, mw, mh); plotFrame(ctx, mx, my, mw, mh, s);
    const map = ([a, b]) => [mx + (a + 3.4) / 6.4 * mw, my + (2.6 - b) / 5.0 * mh];
    const n = Math.floor(ease(p * 1.2) * 24);
    path(ctx, G.SGD_FULL, map, 'rgba(255,255,255,0.85)', s, n, 3, false);
    path(ctx, G.SGD_MINI, map, GOLD, s, n, 3);
    const [ox, oy] = map(G.SGD_OPT); ctx.strokeStyle = EMER; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.arc(ox, oy, 12 * s, 0, 7); ctx.stroke();
    const rx = x + w * 0.62, ry = y + 180 * s;
    txt(ctx, s, 700, 24, '#ffffff', '— full batch (all 32)', rx, ry);
    txt(ctx, s, 800, 24, GOLD, '— mini-batch of 4 (SGD)', rx, ry + 44 * s);
    txt(ctx, s, 700, 24, EMER, '○ lowest loss', rx, ry + 88 * s);
    txt(ctx, s, 600, 22, COL.dim, 'g ≈ average gradient over', rx, ry + 150 * s);
    txt(ctx, s, 600, 22, COL.dim, 'a random mini-batch', rx, ry + 180 * s);
    txt(ctx, s, 700, 22, COL.white, `after ${n} steps: L = ${G.sgdLoss(...G.SGD_MINI[n]).toFixed(2)}`, rx, ry + 236 * s);
  },
  // momentum on the 1-D profile: plain GD stops in the shallow dip, momentum rolls through
  momentum(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Momentum   모멘텀', 'v ← βv − α∇L,  θ ← θ + v    (β = 0.9, α = 0.15; illustrative 1-D loss)');
    const px = x + 40 * s, py = y + 130 * s, pw = w - 80 * s, ph = h - 230 * s;
    plotFrame(ctx, px, py, pw, ph, s);
    const mapX = (t) => px + t / 7 * pw, mapY = (l) => py + ph - (l + 1.1) / 2.5 * ph;
    ctx.strokeStyle = 'rgba(200,230,255,0.75)'; ctx.lineWidth = 3 * s; ctx.beginPath(); for (let k = 0; k <= 140; k++) { const t = 7 * k / 140; k ? ctx.lineTo(mapX(t), mapY(G.f1(t))) : ctx.moveTo(mapX(t), mapY(G.f1(t))); } ctx.stroke();
    txt(ctx, s, 600, 20, COL.dim, 'shallow dip', mapX(1.7), mapY(G.f1(1.7)) + 40 * s, 'center'); txt(ctx, s, 600, 20, COL.dim, 'deeper valley', mapX(5.4), mapY(G.f1(5.4)) + 40 * s, 'center');
    const n = Math.floor(ease(p * 1.15) * G.MOM.n);
    const ball = (P, col, r) => { const q = P[Math.min(n, P.length - 1)]; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(mapX(q.x), mapY(G.f1(q.x)) - r, r, 0, 7); ctx.fill(); return q; };
    for (let k = Math.max(0, n - 8); k < n; k++) { const q = G.MOM_PATH[k], a = 0.15 + 0.6 * (k - n + 8) / 8; ctx.globalAlpha = a; ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(mapX(q.x), mapY(G.f1(q.x)) - 10 * s, 6 * s, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
    const qg = ball(G.GD1_PATH, BLUE, 11 * s), qm = ball(G.MOM_PATH, GOLD, 13 * s);
    if (Math.abs(qm.v) > 0.01) arrow(ctx, mapX(qm.x), mapY(G.f1(qm.x)) - 40 * s, mapX(qm.x + qm.v * 2.2), mapY(G.f1(qm.x)) - 40 * s, CORAL, s, 4);
    txt(ctx, s, 700, 22, BLUE, `plain GD: θ = ${G.GD1_PATH[Math.min(n, G.MOM.n)].x.toFixed(2)}${n >= G.MOM.n ? ' (stuck in the dip)' : ''}`, px + 10 * s, py + ph + 40 * s);
    txt(ctx, s, 800, 22, GOLD, `momentum: θ = ${qm.x.toFixed(2)},  v = ${fx(qm.v)}`, px + pw * 0.5, py + ph + 40 * s);
    txt(ctx, s, 600, 19, COL.dim, 'accumulated velocity can carry it past a shallow dip (not guaranteed; it can also overshoot)', px + 10 * s, py + ph + 74 * s);
  },
  // AdaGrad: accumulated squared gradients shrink the step of busy parameters
  adagrad(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'AdaGrad   아다그라드', 'G ← G + g²,  θ ← θ − α g / √(G + ε)   per parameter (α = 0.6)');
    const R = G.ADAGRAD_RUN, k = Math.min(R.length - 1, Math.floor(ease(p * 1.1) * (R.length - 1)));
    const names = ['θ₁ (big gradients)', 'θ₂ (small)', 'θ₃ (medium)'], cols = [CORAL, TEAL, GOLD];
    const bx = x + 60 * s, by = y + 150 * s, bw = w - 120 * s;
    const maxG = Math.max(...R[R.length - 1].G), maxS = Math.max(...R[0].lrEff);
    names.forEach((nm, i) => {
      const yy = by + i * 120 * s;
      txt(ctx, s, 700, 22, cols[i], nm, bx, yy);
      const gw = Math.sqrt(R[k].G[i] / maxG) * bw * 0.42;
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(bx, yy + 14 * s, bw * 0.42, 26 * s); ctx.fillStyle = cols[i]; ctx.globalAlpha = 0.55; ctx.fillRect(bx, yy + 14 * s, gw, 26 * s); ctx.globalAlpha = 1;
      txt(ctx, s, 600, 19, COL.dim, `G = ${R[k].G[i].toFixed(1)}`, bx, yy + 66 * s);
      // footprints sized by the effective step
      const fx0 = bx + bw * 0.5;
      for (let j = 0; j <= k; j++) { const sz = 6 + 26 * (R[j].lrEff[i] / maxS); ctx.fillStyle = cols[i]; ctx.globalAlpha = 0.35 + 0.65 * (j / Math.max(1, k)); ctx.beginPath(); ctx.ellipse(fx0 + j * (bw * 0.5 / R.length), yy + 26 * s, sz * s * 0.55, sz * s, 0, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1; txt(ctx, s, 700, 19, COL.white, `step α/√G = ${R[k].lrEff[i].toFixed(3)}`, fx0, yy + 66 * s);
    });
    txt(ctx, s, 600, 20, COL.dim, 'G only grows, so steps keep shrinking (they can become too small late in training)', bx, y + h - 40 * s);
  },
  // RMSProp: exponentially fading memory of squared gradients
  rmsprop(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'RMSProp   알엠에스프롭', 's ← ρ s + (1 − ρ) g²,  θ ← θ − α g / √(s + ε)    ρ = 0.9');
    const K = 12, bx = x + 60 * s, by = y + 150 * s, bw = w * 0.5, bh = h * 0.42;
    plotFrame(ctx, bx, by, bw, bh, s);
    const sh = Math.floor(ease(p * 1.2) * K);
    for (let k = 0; k < K; k++) { // bar k = gradient k steps ago, weight (1 − ρ) ρ^k
      const wgt = (1 - G.RHO) * G.RHO ** k, a = k < sh ? 1 : 0.15, hb = wgt / (1 - G.RHO) * bh * 0.9;
      const xx = bx + bw - (k + 1) * (bw / K);
      ctx.fillStyle = TEAL; ctx.globalAlpha = a * (0.25 + 0.75 * G.RHO ** k); ctx.fillRect(xx + 4 * s, by + bh - hb, bw / K - 8 * s, hb); ctx.globalAlpha = 1;
    }
    txt(ctx, s, 600, 19, COL.dim, '← older', bx, by + bh + 30 * s); txt(ctx, s, 700, 19, COL.white, 'newest →', bx + bw, by + bh + 30 * s, 'right');
    txt(ctx, s, 600, 19, COL.dim, 'weight of a squared gradient k steps ago: (1 − ρ) ρᵏ', bx, by + bh + 62 * s);
    const rx = x + w * 0.62, R1 = G.ADAGRAD_RUN, R2 = G.RMSPROP_RUN, k = Math.min(13, Math.floor(ease(p * 1.1) * 13));
    txt(ctx, s, 800, 23, COL.white, 'step size for θ₁', rx, by + 20 * s);
    txt(ctx, s, 700, 22, CORAL, `AdaGrad  ${R1[0].lrEff[0].toFixed(3)} → ${R1[k].lrEff[0].toFixed(3)}`, rx, by + 70 * s);
    txt(ctx, s, 800, 22, TEAL, `RMSProp  ${R2[0].lrEff[0].toFixed(3)} → ${R2[k].lrEff[0].toFixed(3)}`, rx, by + 112 * s);
    txt(ctx, s, 600, 20, COL.dim, 'old gradients fade, so the', rx, by + 170 * s); txt(ctx, s, 600, 20, COL.dim, 'step adapts to recent ones', rx, by + 200 * s);
  },
  // Adam: momentum-like first moment + RMSProp-like second moment, bias-corrected
  adam(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Adam = Momentum + RMSProp   아담', 'β₁ = 0.9, β₂ = 0.999, bias-corrected moments');
    const lx = x + 44 * s, ly = y + 156 * s;
    const a1 = ease(p * 4), a2 = ease((p - 0.2) * 4), a3 = ease((p - 0.45) * 4);
    ctx.globalAlpha = a1; txt(ctx, s, 800, 26, GOLD, 'm ← β₁m + (1 − β₁) g', lx, ly); txt(ctx, s, 600, 20, COL.dim, 'first moment (momentum)', lx, ly + 32 * s);
    ctx.globalAlpha = a2; txt(ctx, s, 800, 26, TEAL, 'v ← β₂v + (1 − β₂) g²', lx, ly + 90 * s); txt(ctx, s, 600, 20, COL.dim, 'second moment (RMSProp)', lx, ly + 122 * s);
    ctx.globalAlpha = a3; txt(ctx, s, 800, 28, '#ffffff', 'θ ← θ − α m̂ / (√v̂ + ε)', lx, ly + 190 * s); txt(ctx, s, 600, 20, COL.dim, 'm̂ = m/(1−β₁ᵗ),  v̂ = v/(1−β₂ᵗ)', lx, ly + 224 * s);
    ctx.globalAlpha = 1;
    const mx = x + w * 0.55, my = y + 120 * s, mw = w * 0.41, mh = h - 170 * s;
    ctx.drawImage(contourImage('qa', (a, b) => 0.5 * (QA[0] * a * a + QA[1] * b * b), -2, 2, -2.2, 2.2, 10), mx, my, mw, mh); plotFrame(ctx, mx, my, mw, mh, s);
    const map = ([a, b]) => [mx + (a + 2) / 4 * mw, my + (2.2 - b) / 4.4 * mh], n = Math.floor(ease(p * 1.2) * 30);
    path(ctx, QGD, map, BLUE, s, n, 2.5, false); path(ctx, QADAM, map, '#ffffff', s, n, 3);
    txt(ctx, s, 700, 19, BLUE, 'plain GD (α = 0.3): zigzag', mx, my + mh + 30 * s); txt(ctx, s, 700, 19, '#ffffff', 'Adam: balanced per-parameter steps', mx, my + mh + 56 * s);
  },
  // the loss can rise for a while on the way to a lower region (values from the momentum run)
  uphill(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Up for a while is not a retreat   잠깐의 오르막', 'loss per step of the momentum run above (illustrative 1-D loss)');
    const P = G.MOM_PATH.map((q) => G.f1(q.x)), n = Math.floor(ease(p * 1.15) * (P.length - 1));
    const px = x + 60 * s, py = y + 130 * s, pw = w - 120 * s, ph = h - 230 * s; plotFrame(ctx, px, py, pw, ph, s);
    const mapX = (k) => px + k / (P.length - 1) * pw, mapY = (l) => py + ph - (l + 1.0) / 2.4 * ph;
    ctx.strokeStyle = GOLD; ctx.lineWidth = 4 * s; ctx.beginPath(); for (let k = 0; k <= n; k++) k ? ctx.lineTo(mapX(k), mapY(P[k])) : ctx.moveTo(mapX(k), mapY(P[k])); ctx.stroke();
    let kmax = 11; for (let k = 11; k < 20; k++) if (P[k] > P[kmax]) kmax = k;
    if (n > kmax) { ctx.strokeStyle = CORAL; ctx.lineWidth = 3 * s; ctx.strokeRect(mapX(10) - 8 * s, mapY(P[kmax]) - 16 * s, mapX(kmax + 3) - mapX(10) + 16 * s, 40 * s); txt(ctx, s, 700, 20, CORAL, 'loss rises (climbing out of the dip)', mapX(10), mapY(P[kmax]) - 26 * s); }
    txt(ctx, s, 600, 19, COL.dim, 'step', px + pw / 2, py + ph + 30 * s, 'center');
    txt(ctx, s, 600, 20, COL.dim, 'gradient descent does not guarantee the global minimum; this path is one illustration', px, py + ph + 70 * s);
  },
};
