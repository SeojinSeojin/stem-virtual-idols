// 강화학습 boards (docs/REINFORCEMENT_DIRECTION.md §2). Every number comes from rlmath.js (value iteration on the
// lesson gridworld, γ = 0.9, and the worked examples). Colours: state = cyan, action = hot pink, reward = gold,
// value = lime, policy/Bellman = electric blue, unexplored = purple, the −1 door = red.
import { card, arrow, f, COL } from './hud.js';
import * as R from './rlmath.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const CY = '#5fe3ff', PK = '#ff4fb0', GD = '#ffd25e', LM = '#b6f25a', EB = '#4f8bff', PU = '#a77bff', RD = '#ff5a6e';
function txt(ctx, s, w, size, col, t, x, y, align = 'left') { f(ctx, w, s, size); ctx.fillStyle = col; ctx.textAlign = align; ctx.fillText(t, x, y); ctx.textAlign = 'left'; }
function pill(ctx, x, y, w, h, s, col, label, on = 1) {
  ctx.save(); ctx.globalAlpha = 0.35 + 0.65 * on; ctx.fillStyle = 'rgba(12,10,36,0.9)'; ctx.strokeStyle = col; ctx.lineWidth = 3 * s;
  ctx.shadowColor = col; ctx.shadowBlur = 16 * s * on; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); ctx.fill(); ctx.stroke(); ctx.restore();
  txt(ctx, s, 800, 26, col, label, x, y + 9 * s, 'center');
}
const fx = (v, n = 1) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(n);
// heat colour purple (low) -> cyan -> lime (high)
function heat(u) { const a = [167, 123, 255], b = [95, 227, 255], c = [182, 242, 90]; const m = u < 0.5 ? [a, b, u * 2] : [b, c, (u - 0.5) * 2]; return `rgb(${m[0].map((v, i) => Math.round(v + (m[1][i] - v) * m[2])).join(',')})`; }

// the gridworld drawn as a board (value heat, policy arrows, vault, door); n = cells revealed (sweep from the vault)
function grid(ctx, gx, gy, cw, s, { values = 1, arrows = 0, nums = 1, hl = null, path = null } = {}) {
  for (let z = 0; z < R.NZ; z++) for (let x = 0; x < R.NX; x++) {
    const X = gx + x * cw, Y = gy + z * cw, vault = R.isVaultCell(x, z), door = x === R.DOOR[0] && z === R.DOOR[1];
    const d = (R.NX - 1 - x) + z, vis = clamp(values * 11 - d);
    ctx.fillStyle = 'rgba(20,16,50,0.9)'; ctx.fillRect(X + 2 * s, Y + 2 * s, cw - 4 * s, cw - 4 * s);
    if (!vault && vis > 0) { ctx.globalAlpha = 0.85 * vis; ctx.fillStyle = heat((R.vAt(x, z) - R.VMIN) / (R.VMAX - R.VMIN)); ctx.fillRect(X + 2 * s, Y + 2 * s, cw - 4 * s, cw - 4 * s); ctx.globalAlpha = 1; }
    if (vault) { ctx.fillStyle = GD; ctx.shadowColor = GD; ctx.shadowBlur = 20 * s; ctx.fillRect(X + 6 * s, Y + 6 * s, cw - 12 * s, cw - 12 * s); ctx.shadowBlur = 0; txt(ctx, s, 900, 22, '#2a1a00', '+10', X + cw / 2, Y + cw / 2 + 8 * s, 'center'); continue; }
    if (door) { ctx.strokeStyle = RD; ctx.lineWidth = 4 * s; ctx.strokeRect(X + 6 * s, Y + 6 * s, cw - 12 * s, cw - 12 * s); txt(ctx, s, 800, 17, RD, '−1', X + cw - 10 * s, Y + 24 * s, 'right'); }
    if (nums && vis > 0.5) txt(ctx, s, 800, 19, '#10102a', R.vAt(x, z).toFixed(1), X + 8 * s, Y + cw - 10 * s);
    if (arrows > 0 && clamp(arrows * 11 - d) > 0) {
      const a = R.ACTIONS[R.policy(x, z)], cx = X + cw / 2, cy = Y + cw / 2 - 6 * s;
      ctx.globalAlpha = clamp(arrows * 11 - d); arrow(ctx, cx - a[0] * cw * 0.22, cy - a[1] * cw * 0.22, cx + a[0] * cw * 0.26, cy + a[1] * cw * 0.26, EB, s, 4); ctx.globalAlpha = 1;
    }
    if (hl && hl[0] === x && hl[1] === z) { ctx.strokeStyle = PK; ctx.lineWidth = 5 * s; ctx.strokeRect(X + 3 * s, Y + 3 * s, cw - 6 * s, cw - 6 * s); }
  }
  if (path) { ctx.strokeStyle = GD; ctx.lineWidth = 5 * s; ctx.beginPath(); path.forEach(([x, z], i) => { const X = gx + (x + 0.5) * cw, Y = gy + (z + 0.5) * cw; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.stroke(); }
}

export const RL_PANELS = {
  // the agent-environment loop, lit in order with the lyric (tr.phase: 'act' | 'env')
  rlLoop(ctx, x, y, w, h, s, p, v, tr = {}) {
    card(ctx, x, y, w, h, s, 'Agent ↔ Environment   에이전트와 환경', 'one step: the agent acts, the environment answers');
    const ax = x + w * 0.24, ex = x + w * 0.76, cy = y + h * 0.55;
    const u1 = ease((p - 0.05) / 0.3), u2 = ease((p - 0.4) / 0.3), u3 = ease((p - 0.72) / 0.2);
    pill(ctx, ax, cy, 230 * s, 70 * s, s, CY, 'Agent', 1); pill(ctx, ex, cy, 280 * s, 70 * s, s, PU, 'Environment', 1);
    txt(ctx, s, 700, 22, CY, 'sees state sₜ', ax, cy + 70 * s, 'center');
    ctx.globalAlpha = 0.25 + 0.75 * u1; arrow(ctx, ax + 60 * s, cy - 60 * s, ex - 60 * s, cy - 60 * s, PK, s, 5); txt(ctx, s, 800, 26, PK, 'action aₜ', (ax + ex) / 2, cy - 78 * s, 'center');
    ctx.globalAlpha = 0.25 + 0.75 * u2; arrow(ctx, ex - 60 * s, cy + 110 * s, ax + 60 * s, cy + 110 * s, GD, s, 5); txt(ctx, s, 800, 26, GD, 'reward rₜ₊₁ ,  next state sₜ₊₁', (ax + ex) / 2, cy + 150 * s, 'center');
    ctx.globalAlpha = 1;
    if (u3 > 0) { ctx.globalAlpha = u3; txt(ctx, s, 600, 21, COL.dim, 'then the agent looks at sₜ₊₁ and chooses again', x + 34 * s, y + h - 30 * s); ctx.globalAlpha = 1; }
  },
  // policy: a rule state -> action, shown as arrows on every cell
  rlPolicy(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Policy π(a | s)   정책', 'the rule that picks an action in each state');
    const cw = Math.min((w * 0.56) / R.NX, (h - 160 * s) / R.NZ), gx = x + 40 * s, gy = y + 125 * s;
    grid(ctx, gx, gy, cw, s, { values: 0, arrows: ease(p * 1.4), nums: 0 });
    const rx = gx + R.NX * cw + 40 * s;
    txt(ctx, s, 700, 24, EB, '→ ↑  one arrow per state', rx, y + 170 * s);
    txt(ctx, s, 600, 21, COL.dim, 'deterministic here: π(s) = an action', rx, y + 214 * s);
    txt(ctx, s, 600, 21, COL.dim, 'in general: probabilities π(a | s)', rx, y + 248 * s);
    txt(ctx, s, 700, 21, RD, '□ −1 door: the policy steps around it', rx, y + 300 * s);
  },
  // return: rewards dropping into the discounted sum
  rlReturn(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Return G   리턴 = 보상의 합', 'the goal: maximize the (discounted) sum of rewards');
    txt(ctx, s, 800, 34, GD, 'G = r₁ + γ r₂ + γ² r₃ + …', x + 40 * s, y + 160 * s);
    const rs = R.ROUTE_B.rewards, n = Math.min(rs.length, Math.floor(ease(p * 1.3) * (rs.length + 0.99)));
    let acc = 0;
    for (let k = 0; k < rs.length; k++) {
      const on = k < n, term = rs[k] * R.GAMMA ** k; if (on) acc += term;
      const cx = x + 90 * s + k * 200 * s, cyy = y + h * 0.62;
      ctx.globalAlpha = on ? 1 : 0.2; ctx.fillStyle = rs[k] < 0 ? RD : GD; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 18 * s; ctx.beginPath(); ctx.arc(cx, cyy, 34 * s, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
      txt(ctx, s, 900, 24, '#1a1030', (rs[k] > 0 ? '+' : rs[k] < 0 ? '−' : '') + Math.abs(rs[k]), cx, cyy + 9 * s, 'center');
      txt(ctx, s, 700, 20, COL.white, `γ${'⁰¹²³'[k]} × ${fx(rs[k], 0)} = ${fx(term, 2)}`, cx, cyy + 70 * s, 'center'); ctx.globalAlpha = 1;
    }
    txt(ctx, s, 900, 30, LM, `G = ${fx(acc, 2)}`, x + w - 40 * s, y + h - 40 * s, 'right');
    txt(ctx, s, 600, 20, COL.dim, 'γ = 0.9', x + 40 * s, y + h - 40 * s);
  },
  // gamma: the same +10 reward, k steps away
  rlGamma(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Discount γ   할인율 감마', 'a reward k steps later counts γᵏ times as much   (γ = 0.9)');
    const D = R.DISCOUNT_ROW, n = Math.floor(ease(p * 1.25) * (D.length + 0.99));
    D.forEach((d, k) => {
      const on = k < n, cx = x + 110 * s + k * (w - 200 * s) / 3, cyy = y + h * 0.56, rad = 54 * s * Math.sqrt(d.value / 10);
      ctx.globalAlpha = on ? 0.35 + 0.65 * (d.value / 10) ** 2 : 0.12; ctx.fillStyle = GD; ctx.shadowColor = GD; ctx.shadowBlur = 26 * s * d.value / 10; ctx.beginPath(); ctx.arc(cx, cyy, rad, 0, 7); ctx.fill(); ctx.shadowBlur = 0; ctx.globalAlpha = on ? 1 : 0.3;
      txt(ctx, s, 800, 22, COL.white, k === 0 ? 'now' : `${k} step${k > 1 ? 's' : ''} later`, cx, cyy - 80 * s, 'center');
      txt(ctx, s, 900, 28, GD, `10 × 0.9${'⁰¹²³'[k]} = ${d.value.toFixed(2)}`, cx, cyy + 100 * s, 'center'); ctx.globalAlpha = 1;
    });
  },
  // value function: heatmap of V*(s) from value iteration
  rlValue(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Value V(s)   가치 함수', 'expected return from this state: how good it is to be here');
    const cw = Math.min((w * 0.58) / R.NX, (h - 160 * s) / R.NZ), gx = x + 40 * s, gy = y + 125 * s;
    grid(ctx, gx, gy, cw, s, { values: ease(p * 1.3), nums: 1 });
    const rx = gx + R.NX * cw + 40 * s;
    txt(ctx, s, 700, 22, LM, 'lime = high value', rx, y + 170 * s); txt(ctx, s, 700, 22, PU, 'purple = low value', rx, y + 206 * s);
    txt(ctx, s, 600, 20, COL.dim, 'computed by value iteration:', rx, y + 262 * s);
    txt(ctx, s, 700, 20, COL.white, 'V(s) = maxₐ [ r + γ V(s′) ]', rx, y + 294 * s);
    txt(ctx, s, 600, 20, COL.dim, 'one step from the vault: 10', rx, y + 340 * s); txt(ctx, s, 600, 20, COL.dim, 'each step further: × 0.9', rx, y + 370 * s);
  },
  // Q values at the members' node; the argmax row glows
  rlQ(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Q(s, a)   큐 = 이 상태에서 이 행동의 가치', 'expected return after taking action a in state s   (example node)');
    const rows = R.Q_CARD, best = rows.reduce((b, r, i) => (r.q > rows[b].q ? i : b), 0), n = Math.floor(ease(p * 1.4) * (rows.length + 0.99));
    rows.forEach((r, i) => {
      const yy = y + 170 * s + i * 76 * s, on = i < n, win = on && i === best && p > 0.6;
      ctx.globalAlpha = on ? 1 : 0.2;
      txt(ctx, s, 800, 30, PK, `Q(s, ${r.a})`, x + 60 * s, yy);
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x + 260 * s, yy - 26 * s, w * 0.5, 32 * s);
      ctx.fillStyle = win ? GD : CY; ctx.fillRect(x + 260 * s, yy - 26 * s, w * 0.5 * r.q / 10, 32 * s);
      txt(ctx, s, 900, 28, win ? GD : COL.white, r.q.toFixed(1), x + 280 * s + w * 0.5, yy, 'left');
      if (win) txt(ctx, s, 800, 22, GD, '← best action (argmax)', x + 360 * s + w * 0.5, yy);
      ctx.globalAlpha = 1;
    });
  },
  // Bellman: Q(s,a) = r + γ max Q(s',a'), terms lit as pointed at (tr.lit: 0..3)
  rlBellman(ctx, x, y, w, h, s, p, v, tr = {}) {
    card(ctx, x, y, w, h, s, 'Bellman equation   벨만 방정식', 'the Q-learning target (in expectation over next states)');
    const lit = tr.lit ?? Math.floor(clamp(p * 1.25) * 4);
    const cy = y + h * 0.48, parts = [['Q(s,a)', COL.white], [' = ', COL.white], ['r', GD], [' + ', COL.white], ['γ', CY], [' · ', COL.white], ["max Q(s′, a′)", EB]];
    f(ctx, 900, s, 46); let cx = x + 60 * s;
    parts.forEach(([t, c], i) => { const k = i === 2 ? 1 : i === 4 ? 2 : i === 6 ? 3 : 0; ctx.globalAlpha = k === 0 || lit >= k ? 1 : 0.3; ctx.fillStyle = c; if (k && lit === k) { ctx.shadowColor = c; ctx.shadowBlur = 24 * s; } ctx.fillText(t, cx, cy); ctx.shadowBlur = 0; cx += ctx.measureText(t).width; });
    ctx.globalAlpha = 1;
    txt(ctx, s, 600, 21, GD, 'reward now', x + 330 * s, cy + 40 * s); txt(ctx, s, 600, 21, EB, 'best action from the next state', x + 560 * s, cy + 40 * s);
    if (lit >= 3) { const u = ease((p - 0.75) / 0.2); ctx.globalAlpha = u; txt(ctx, s, 900, 40, LM, `example:  ${R.BELLMAN.r} + ${R.GAMMA} × ${R.BELLMAN.maxQnext} = ${R.BELLMAN.q.toFixed(1)}`, x + 60 * s, y + h - 50 * s); ctx.globalAlpha = 1; }
  },
  // ε-greedy: 10 decisions, one random
  rlEps(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'ε-greedy   엡실론 탐욕', `with probability ε = ${R.EPS} a random action, otherwise the best-known one`);
    const n = Math.floor(ease(p * 1.2) * (R.EPS_TRACE.length + 0.99));
    R.EPS_TRACE.forEach((d, i) => {
      const cx = x + 80 * s + i * (w - 160 * s) / 9, cyy = y + h * 0.55, on = i < n, rnd = d === 'random';
      ctx.globalAlpha = on ? 1 : 0.15; ctx.fillStyle = rnd ? PK : GD; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = rnd ? 22 * s : 8 * s;
      ctx.beginPath(); ctx.roundRect(cx - 30 * s, cyy - 30 * s, 60 * s, 60 * s, 12 * s); ctx.fill(); ctx.shadowBlur = 0;
      txt(ctx, s, 900, 26, '#1a1030', rnd ? '?' : '★', cx, cyy + 10 * s, 'center'); ctx.globalAlpha = 1;
    });
    txt(ctx, s, 700, 22, GD, '★ exploit: argmaxₐ Q(s, a)   (probability 1 − ε)', x + 40 * s, y + h - 76 * s);
    txt(ctx, s, 700, 22, PK, '? explore: a random action   (probability ε)', x + 40 * s, y + h - 40 * s);
  },
  // delayed reward: route A vs route B
  rlDelay(ctx, x, y, w, h, s, p) {
    card(ctx, x, y, w, h, s, 'Delayed reward   늦게 오는 보상', 'compare the discounted returns, not the first reward   (γ = 0.9)');
    const row = (yy, name, rs, G, col, u) => {
      txt(ctx, s, 800, 26, col, name, x + 40 * s, yy);
      rs.forEach((r, k) => { ctx.globalAlpha = clamp(u * (rs.length + 1) - k); txt(ctx, s, 900, 28, r < 0 ? RD : r > 0 ? GD : COL.dim, (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r), x + 300 * s + k * 110 * s, yy, 'center'); ctx.globalAlpha = 1; });
      ctx.globalAlpha = clamp(u * (rs.length + 1) - rs.length); txt(ctx, s, 900, 28, LM, `G = ${fx(G, 1)}`, x + w - 50 * s, yy, 'right'); ctx.globalAlpha = 1;
    };
    row(y + 180 * s, 'Route A', R.ROUTE_A.rewards, R.ROUTE_A.G, COL.white, ease(p * 2));
    row(y + 270 * s, 'Route B', R.ROUTE_B.rewards, R.ROUTE_B.G, GD, ease(p * 2 - 0.6));
    const u = ease((p - 0.7) / 0.2); ctx.globalAlpha = u;
    txt(ctx, s, 700, 22, COL.white, 'B: −1 + 0.9·0 + 0.81·10 = 7.1  >  1', x + 40 * s, y + h - 40 * s); ctx.globalAlpha = 1;
  },
};
