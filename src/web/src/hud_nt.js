// Next Token boards (docs/NEXTTOKEN_DIRECTION.md §4). Presenter layout (idol on the left third, board right).
// Computed values: softmax over an illustrative vocabulary, cross-entropy −log p(target), gradient steps on the
// logits (∂L/∂z = p − onehot), Bradley–Terry preference probability σ(r_B − r_A). Logits/rewards are illustrative
// and labelled so on the boards; every number derived from them is computed here.
import { card, arrow, f, COL } from './hud.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const AMBER = '#ffc36a', RED = '#ff5a6e', SILVER = '#e6ecff';

export function softmax(z) { const m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), s = e.reduce((a, b) => a + b, 0); return e.map((v) => v / s); }
// "the cat sat on the ___": illustrative logits; the true next token in the text is "mat"
export const NT_VOCAB = ['floor', 'mat', 'sofa', 'roof', 'moon'];
export const NT_LOGITS = [2.1, 1.0, 0.7, -0.2, -1.2];
export const NT_TARGET = 1;
export function lossSteps(n = 6, lr = 1.0) {
  const out = []; let z = NT_LOGITS.slice();
  for (let k = 0; k <= n; k++) {
    const p = softmax(z); out.push({ z: z.slice(), p, loss: -Math.log(p[NT_TARGET]) });
    z = z.map((v, i) => v - lr * (p[i] - (i === NT_TARGET ? 1 : 0)));
  }
  return out;
}
const STEPS = lossSteps(6, 1.0);
export const RLHF = { rA: -0.4, rB: 1.3 };
export const pBA = 1 / (1 + Math.exp(-(RLHF.rB - RLHF.rA)));

function chip(ctx, x, y, s, text, col, a = 1, opt = {}) {
  f(ctx, opt.w || 700, s, opt.size || 24); const tw = ctx.measureText(text).width + 28 * s, h = (opt.size || 24) * 2 * s;
  ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = opt.fill || 'rgba(255,255,255,0.06)'; ctx.strokeStyle = col; ctx.lineWidth = (opt.lw || 2) * s;
  ctx.beginPath(); ctx.roundRect(x, y, tw, h, 10 * s); ctx.fill(); ctx.stroke();
  ctx.fillStyle = opt.tc || COL.white; ctx.textAlign = 'center'; ctx.fillText(text, x + tw / 2, y + h * 0.68); ctx.restore();
  return tw;
}
function lines(ctx, x, y, s, arr, size = 22, lh = 32, col = COL.white, w = 600) { f(ctx, w, s, size); ctx.fillStyle = col; ctx.textAlign = 'left'; arr.forEach((l, i) => ctx.fillText(l, x, y + i * lh * s)); }

export const NT_PANELS = {
  // self-supervised next-token objective: every prefix predicts the token that follows it in the same text
  ntPredict(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Next-token prediction   다음 토큰 맞히기', 'the text itself supplies every target: shift by one position');
    const toks = ['the', 'cat', 'sat', 'on', 'the', 'mat'];
    let cx = x + 40 * s; const ty = y + 130 * s, xs = [];
    toks.forEach((tk) => { xs.push(cx); cx += chip(ctx, cx, ty, s, tk, SILVER, 1) + 12 * s; });
    const rows = 5, rh = 66 * s, y0 = y + 225 * s;
    for (let i = 0; i < rows; i++) {
      const a = ease(p * (rows + 2) - i * 1.0 - 0.3); if (a <= 0) continue;
      const yy = y0 + i * rh; ctx.save(); ctx.globalAlpha = a;
      f(ctx, 600, s, 20); ctx.fillStyle = COL.dim; ctx.textAlign = 'left'; ctx.fillText('input', x + 40 * s, yy + 30 * s);
      let px = x + 110 * s;
      for (let k = 0; k <= i; k++) px += chip(ctx, px, yy, s, toks[k], 'rgba(230,236,255,0.6)', 1, { size: 20 }) + 8 * s;
      arrow(ctx, px + 8 * s, yy + 20 * s, px + 64 * s, yy + 20 * s, AMBER, s, 3);
      const hot = p > 0.62; // "self-supervised": targets glow gold
      chip(ctx, px + 74 * s, yy, s, toks[i + 1], hot ? COL.gold : AMBER, 1, { size: 20, fill: hot ? 'rgba(255,207,110,0.22)' : 'rgba(255,195,106,0.08)', lw: hot ? 3 : 2 });
      ctx.restore();
    }
    const fa = ease((p - 0.62) / 0.15);
    if (fa > 0) { ctx.save(); ctx.globalAlpha = fa; f(ctx, 800, s, 26); ctx.fillStyle = COL.gold; ctx.textAlign = 'left'; ctx.fillText('target = the next token of the same text', x + 40 * s, y + h - 76 * s); f(ctx, 600, s, 21); ctx.fillStyle = COL.dim; ctx.fillText('self-supervised: no human label for each prediction (the corpus is still chosen by people)', x + 40 * s, y + h - 40 * s); ctx.restore(); }
  },
  // wrong prediction -> cross-entropy loss -> gradient steps raise p(target)
  ntLoss(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Loss and the update   로스와 경사하강법', '“the cat sat on the ___”   true next token: mat   (illustrative logits)');
    const k = Math.min(STEPS.length - 1, Math.floor(clamp((p - 0.4) / 0.5) * (STEPS.length - 1) + 1e-6) + (p > 0.4 ? 0 : 0));
    const st = p < 0.4 ? STEPS[0] : STEPS[Math.max(0, k)];
    const bx = x + 50 * s, by = y + 150 * s, bw = w * 0.5, bh = h * 0.5, n = NT_VOCAB.length;
    const pred = st.p.indexOf(Math.max(...st.p));
    for (let i = 0; i < n; i++) {
      const v = st.p[i], yy = by + i * (bh / n), barW = v * bw * 1.25;
      f(ctx, 700, s, 24); ctx.textAlign = 'right'; ctx.fillStyle = i === NT_TARGET ? COL.gold : COL.white; ctx.fillText(NT_VOCAB[i], bx + 80 * s, yy + 32 * s);
      ctx.fillStyle = i === NT_TARGET ? 'rgba(255,207,110,0.9)' : (i === pred ? 'rgba(255,90,110,0.85)' : 'rgba(180,190,255,0.45)');
      ctx.fillRect(bx + 96 * s, yy + 10 * s, barW, 30 * s);
      f(ctx, 600, s, 20); ctx.textAlign = 'left'; ctx.fillStyle = COL.white; ctx.fillText(v.toFixed(2), bx + 104 * s + barW, yy + 32 * s);
      if (i === pred && i !== NT_TARGET && p > 0.12) { f(ctx, 800, s, 26); ctx.fillStyle = RED; ctx.fillText('✕ predicted', bx + 170 * s + barW, yy + 33 * s); }
    }
    // loss readout
    const la = ease((p - 0.18) / 0.15);
    ctx.save(); ctx.globalAlpha = la; f(ctx, 800, s, 28); ctx.fillStyle = RED; ctx.textAlign = 'left';
    ctx.fillText(`L = −log p(mat) = −log ${st.p[NT_TARGET].toFixed(2)} = ${st.loss.toFixed(2)}`, x + 50 * s, y + h - 70 * s); ctx.restore();
    // loss curve over update steps
    const gx = x + w * 0.66, gy = y + 150 * s, gw = w * 0.29, gh = h * 0.46, L0 = STEPS[0].loss;
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 1.5 * s; ctx.strokeRect(gx, gy, gw, gh);
    f(ctx, 600, s, 18); ctx.fillStyle = COL.dim; ctx.textAlign = 'center'; ctx.fillText('update step', gx + gw / 2, gy + gh + 28 * s); ctx.save(); ctx.translate(gx - 14 * s, gy + gh / 2); ctx.rotate(-Math.PI / 2); ctx.fillText('loss', 0, 0); ctx.restore();
    const shown = p < 0.4 ? 0 : k;
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 4 * s; ctx.beginPath();
    for (let i = 0; i <= shown; i++) { const px = gx + (i / (STEPS.length - 1)) * gw, py = gy + gh - (STEPS[i].loss / (L0 * 1.1)) * gh; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
    for (let i = 0; i <= shown; i++) { const px = gx + (i / (STEPS.length - 1)) * gw, py = gy + gh - (STEPS[i].loss / (L0 * 1.1)) * gh; ctx.fillStyle = i === shown ? COL.white : COL.gold; ctx.beginPath(); ctx.arc(px, py, 6 * s, 0, 7); ctx.fill(); }
    if (p >= 0.4) { f(ctx, 600, s, 20); ctx.fillStyle = COL.dim; ctx.textAlign = 'left'; ctx.fillText('z ← z − η (p − y),  η = 1', gx, gy + gh + 62 * s); }
  },
  // pretraining vs fine-tuning vs instruction tuning (focus = column being taught)
  ntStages(ctx, x, y, w, h, s, p, v, tr = {}) {
    card(ctx, x, y, w, h, s, 'Three kinds of training data   학습 데이터', 'same next-token objective, different text');
    const cols = [
      ['PRETRAINING', AMBER, ['web pages, books, code…', '“…the rain fell softly on', ' the old library roof…”', '→ predict every next token']],
      ['FINE-TUNING', COL.violet, ['Q: Why is the sky blue?', 'A: Air scatters blue light', '   more than red light.', '→ learn from model answers']],
      ['INSTRUCTION TUNING', COL.cyan, ['Instruction: Summarize', '  in one sentence.', 'Response: (one sentence)', '→ learn to follow instructions']],
    ];
    const cw = (w - 100 * s) / 3, focus = tr.focus ?? -1;
    cols.forEach(([title, col, body], i) => {
      const a = ease(p * 3.2 - i * 0.6 + (focus >= 0 ? (i <= focus ? 3 : 0) : 0)); if (a <= 0) return;
      const cx = x + 40 * s + i * (cw + 10 * s), cy = y + 130 * s, ch = h - 190 * s;
      ctx.save(); ctx.globalAlpha = a * (focus >= 0 && focus !== i ? 0.55 : 1);
      ctx.fillStyle = focus === i ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.04)'; ctx.strokeStyle = col; ctx.lineWidth = (focus === i ? 4 : 2) * s;
      ctx.beginPath(); ctx.roundRect(cx, cy, cw, ch, 16 * s); ctx.fill(); ctx.stroke();
      f(ctx, 800, s, 22); ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.fillText(title, cx + 18 * s, cy + 40 * s);
      lines(ctx, cx + 18 * s, cy + 92 * s, s, body.slice(0, 3), 20, 34);
      f(ctx, 700, s, 20); ctx.fillStyle = col; ctx.fillText(body[3], cx + 18 * s, cy + ch - 26 * s);
      if (i < 2) arrow(ctx, cx + cw - 2 * s, cy + ch / 2, cx + cw + 12 * s, cy + ch / 2, COL.dim, s, 2);
      ctx.restore();
    });
  },
  // RLHF: comparison -> reward model -> policy optimization
  rlhf(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'RLHF   사람 피드백 강화학습', 'prompt: “Explain rain to a child.”   (illustrative reward values)');
    const bx = x + 40 * s, by = y + 128 * s, bw = (w - 120 * s) / 3, bh = h - 200 * s;
    const box = (i, title, col, a) => { const cx = bx + i * (bw + 20 * s); ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.strokeStyle = col; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.roundRect(cx, by, bw, bh, 16 * s); ctx.fill(); ctx.stroke(); f(ctx, 800, s, 22); ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.fillText(title, cx + 16 * s, by + 38 * s); ctx.restore(); return cx; };
    // 1 comparisons
    const a1 = ease(p * 4);
    let cx = box(0, '1  Human comparison', SILVER, a1);
    ctx.save(); ctx.globalAlpha = a1;
    lines(ctx, cx + 16 * s, by + 84 * s, s, ['A: Precipitation forms', '   when vapor condenses.'], 19, 28, COL.dim);
    lines(ctx, cx + 16 * s, by + 170 * s, s, ['B: Clouds are full of tiny', '   drops; when they get', '   heavy, they fall as rain.'], 19, 28, COL.white);
    const pick = ease((p - 0.18) / 0.1);
    if (pick > 0) { ctx.globalAlpha = a1 * pick; f(ctx, 800, s, 24); ctx.fillStyle = COL.gold; ctx.fillText('✓ people prefer B   (A ≺ B)', cx + 16 * s, by + bh - 28 * s); }
    ctx.restore();
    // 2 reward model
    const a2 = ease((p - 0.3) * 4);
    if (a2 > 0) {
      arrow(ctx, bx + bw + 2 * s, by + bh / 2, bx + bw + 18 * s, by + bh / 2, COL.dim, s, 2);
      cx = box(1, '2  Reward model', COL.gold, a2);
      ctx.save(); ctx.globalAlpha = a2;
      lines(ctx, cx + 16 * s, by + 84 * s, s, ['learns r(prompt, answer)', 'so that r(B) > r(A)'], 20, 30);
      f(ctx, 700, s, 22); ctx.fillStyle = COL.dim; ctx.fillText(`r(A) = ${RLHF.rA.toFixed(1)}`, cx + 16 * s, by + 190 * s); ctx.fillStyle = COL.gold; ctx.fillText(`r(B) = ${RLHF.rB.toFixed(1)}`, cx + 16 * s, by + 226 * s);
      f(ctx, 600, s, 19); ctx.fillStyle = COL.white; ctx.fillText(`P(B ≻ A) = σ(r_B − r_A) = ${pBA.toFixed(2)}`, cx + 16 * s, by + bh - 28 * s);
      ctx.restore();
    }
    // 3 policy optimization
    const a3 = ease((p - 0.6) * 4);
    if (a3 > 0) {
      arrow(ctx, bx + 2 * bw + 22 * s, by + bh / 2, bx + 2 * bw + 38 * s, by + bh / 2, COL.dim, s, 2);
      cx = box(2, '3  Policy optimization', COL.cyan, a3);
      ctx.save(); ctx.globalAlpha = a3;
      lines(ctx, cx + 16 * s, by + 84 * s, s, ['update the language model', 'to earn higher reward', '(e.g. PPO), while staying', 'close to the original:'], 19, 30);
      f(ctx, 700, s, 20); ctx.fillStyle = COL.cyan; ctx.fillText('max  E[r] − β·KL(π ‖ π_ref)', cx + 16 * s, by + bh - 28 * s);
      ctx.restore();
    }
  },
  // reasoning: step-by-step, a wrong branch discarded, a verified answer rewarded
  reason(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Reasoning   생각하고 답하기', 'write intermediate steps; check; reward a verified correct answer');
    f(ctx, 800, s, 34); ctx.fillStyle = COL.white; ctx.textAlign = 'left'; ctx.fillText('17 × 24 = ?', x + 40 * s, y + 150 * s);
    const L1 = [['17 × 24 = 17 × 25 − 24', RED], ['= 425 − 24 = 401', RED], ['check: 401 ÷ 24 ≠ 17   ✕ discard', RED]];
    const L2 = [['17 × 24 = 17 × 20 + 17 × 4', COL.cyan], ['= 340 + 68 = 408', COL.cyan], ['check: 408 ÷ 24 = 17   ✓', COL.gold]];
    const col = (arr, cx, t0, dim) => arr.forEach(([txt, c], i) => { const a = ease((p - t0) * 7 - i * 0.9); if (a <= 0) return; ctx.save(); ctx.globalAlpha = a * (dim ? 0.55 : 1); f(ctx, 700, s, 25); ctx.fillStyle = c; ctx.fillText(txt, cx, y + (220 + i * 52) * s); ctx.restore(); });
    f(ctx, 600, s, 20); ctx.fillStyle = COL.dim; ctx.fillText('path 1', x + 40 * s, y + 194 * s); ctx.fillText('path 2', x + w * 0.52, y + 194 * s);
    col(L1, x + 40 * s, 0.05, p > 0.5); col(L2, x + w * 0.52, 0.35, false);
    if (p > 0.45) { ctx.save(); ctx.globalAlpha = ease((p - 0.45) * 6) * 0.8; ctx.strokeStyle = RED; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(x + 36 * s, y + 210 * s); ctx.lineTo(x + w * 0.46, y + 330 * s); ctx.stroke(); ctx.restore(); }
    const ra = ease((p - 0.72) * 5);
    if (ra > 0) { ctx.save(); ctx.globalAlpha = ra; f(ctx, 800, s, 27); ctx.fillStyle = COL.gold; ctx.fillText('reward = 1 for the verified correct final answer, 0 otherwise', x + 40 * s, y + h - 84 * s); f(ctx, 600, s, 20); ctx.fillStyle = COL.dim; ctx.fillText('reinforcement learning then makes good step-by-step solutions more likely (structured problem solving in text)', x + 40 * s, y + h - 46 * s); ctx.restore(); }
  },
};
