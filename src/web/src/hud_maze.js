// Compact on-screen maths for BEYOND THE MAZE. Every number is computed from maze.json by mazemath.js.
// overlays: [{ t0, t1, kind, place: 'tr'|'tl'|'r'|'l'|'tc', ... }]; portrait always uses the top safe area.
import { f, FONT } from './hud.js';
import { num, ret, discountRow } from './mazemath.js';
const clamp = (x) => Math.max(0, Math.min(1, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const GD = '#ffd27a', SV = '#dfe6ff', VI = '#c0a8ff', RD = '#ff8494', GR = '#a5f3c0', DIM = 'rgba(222,226,255,0.72)';
const sg = (v) => (v > 0 ? '+' : '') + num(v);

function rich(ctx, s, size, parts, x, y, al = 'left') { // parts: [text, colour, alpha?, weight?]
  let w = 0; for (const p of parts) { f(ctx, p[3] || 700, s, size); p.w = ctx.measureText(p[0]).width; w += p.w; }
  let X = al === 'center' ? x - w / 2 : al === 'right' ? x - w : x; const ga = ctx.globalAlpha;
  for (const p of parts) { f(ctx, p[3] || 700, s, size); ctx.globalAlpha = ga * (p[2] ?? 1); ctx.strokeText(p[0], X, y); ctx.fillStyle = p[1]; ctx.fillText(p[0], X, y); X += p.w; } ctx.globalAlpha = ga; return w;
}
function gem(ctx, x, y, r, col, a = 1) { ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = r * 1.1; ctx.beginPath(); ctx.moveTo(x, y - r * 1.35); ctx.lineTo(x + r * 0.8, y - r * 0.25); ctx.lineTo(x, y + r * 1.35); ctx.lineTo(x - r * 0.8, y - r * 0.25); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.moveTo(x, y - r * 1.35); ctx.lineTo(x - r * 0.8, y - r * 0.25); ctx.lineTo(x, y); ctx.closePath(); ctx.fill(); ctx.restore(); }

export function drawOverlays(ctx, W, H, t, list, mz, layout, title) {
  const port = layout === 'portrait', s = port ? W / 1080 * (1.38) : H / 1080 * 1.15;
  for (const o of list || []) {
    if (t < o.t0 || t >= o.t1) continue; const lt = t - o.t0, a = Math.min(smooth(lt / (o.in ?? 0.3)), smooth((o.t1 - t) / (o.out ?? 0.25)));
    ctx.save(); ctx.globalAlpha = a; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(8,6,28,0.8)'; ctx.lineWidth = 7 * s; ctx.shadowColor = 'rgba(6,4,26,0.95)'; ctx.shadowBlur = 20 * s;
    if (o.kind === 'title' && !port) { ctx.lineWidth /= 1.15; } const pl = port ? 'tc' : o.place || 'tr', al = pl.endsWith('r') ? 'right' : pl.endsWith('l') ? 'left' : 'center', x = al === 'right' ? W - 96 * s : al === 'left' ? 96 * s : W / 2, y = port ? (o.py ?? 0.135) * H : (o.y ?? 0.13) * H;
    KIND[o.kind]?.({ ctx, s, x, y, al, lt, o, mz, W, H, port, t, title }); ctx.restore();
  }
}
const KIND = {
  term({ ctx, s, x, y, al, o }) { rich(ctx, s, 46, [[o.en, o.color || GD, 1, 800]], x, y, al); if (o.ko) rich(ctx, s, 31, [[o.ko, SV, 0.95, 600]], x, y + 46 * s, al); },
  // reward ledger of one episode: the return starts at 0 and only transition rewards are added
  ledger({ ctx, s, x, y, al, lt, o }) {
    const R = o.rewards, n = o.shown ?? R.length; rich(ctx, s, 28, [[o.title || 'reward', DIM, 1, 600]], x, y, al);
    const P = []; for (let i = 0; i < n; i++) P.push([(i ? '  ' : '') + sg(R[i]), R[i] < 0 ? RD : R[i] > 0 ? GD : SV, smooth((lt - (o.at ?? 0.1) - i * 0.3) / 0.25), 800]); rich(ctx, s, 58, P, x, y + 62 * s, al);
  },
  // two routes: reward sequence and discounted return
  returns({ ctx, s, x, y, al, lt, mz, port }) {
    const rows = [['A', mz.rollout('S0', ['A'])], ['B', mz.rollout('S0', ['B', 'go', 'go'])]], w = 560 * s, X = al === 'right' ? x - w : al === 'center' ? x - w / 2 : x;
    rich(ctx, s, 28, [['return  G = Σ γᵏ r', DIM, 1, 600], ['    γ = ' + num(mz.g), DIM, 1, 600]], X, y);
    rows.forEach(([n, q], k) => { const a = smooth((lt - 0.05 - k * 0.32) / 0.25), Y = y + (78 + k * 84) * s; ctx.save(); ctx.globalAlpha *= a; rich(ctx, s, 34, [[n, k ? VI : SV, 1, 800]], X, Y);
      q.rewards.forEach((r, i) => { const gx = X + (72 + i * 88) * s; gem(ctx, gx, Y - 13 * s, (r === 10 ? 25 : r === 3 ? 18 : 11) * s, r < 0 ? RD : r > 0 ? GD : '#9aa6d8', r ? 1 : 0.55); rich(ctx, s, 24, [[sg(r), r < 0 ? RD : SV, 1, 700]], gx + 20 * s, Y - 4 * s); });
      const g = smooth((lt - 0.4 - k * 0.3) / 0.25); rich(ctx, s, k ? 60 : 46, [['G = ', DIM, g, 600], [num(q.G), k ? GD : SV, g, 800]], X + w, Y + 4 * s, 'right'); ctx.restore(); }); void port;
  },
  // Q*(s,a) = r + γ max Q*(s',a')   and the worked numbers of the gate transition
  bellman({ ctx, s, x, y, al, lt, mz }) {
    const b = mz.bellman('S0', 'B'), u = (d) => 0.25 + 0.75 * smooth((lt - d) / 0.25);
    rich(ctx, s, 41, [['Q*(s,a)', SV, 1, 800], [' = ', DIM], ['r', RD, u(0), 800], [' + ', DIM], ['γ ', VI, u(0.35), 800], ['max Q*(s′,a′)', GD, u(0.7), 800]], x, y, al);
    rich(ctx, s, 58, [[num(b.r), RD, u(0) > 0.3 ? 1 : 0, 800], [' + ', DIM, u(0.35) > 0.3 ? 1 : 0], [num(mz.g), VI, u(0.35) > 0.3 ? 1 : 0, 800], [' × ', DIM, u(0.7) > 0.3 ? 1 : 0], [num(b.max), GD, u(0.7) > 0.3 ? 1 : 0, 800], [' = ', DIM, smooth((lt - 1.05) / 0.2)], [num(b.q), GR, smooth((lt - 1.1) / 0.2), 800]], x, y + 74 * s, al);
    rich(ctx, s, 23, [['deterministic step  S₀ → S₁', DIM, 0.85, 500]], x, y + 112 * s, al);
  },
  gamma({ ctx, s, x, y, al, mz, lt }) { const r = discountRow(10, mz.g); rich(ctx, s, 48, [['γ = ' + num(mz.g), VI, 1, 800]], x, y, al); rich(ctx, s, 30, [['same reward 10,  value now', DIM, 1, 600]], x, y + 44 * s, al); void r; void lt; },
  // epsilon-greedy: first the coin (explore or exploit), then the action
  eps({ ctx, s, x, y, al, lt, mz, o }) {
    const e = mz.m.epsilon, w = 560 * s, X = al === 'right' ? x - w : al === 'center' ? x - w / 2 : x, h = 20 * s, Y = y + 34 * s;
    rich(ctx, s, 36, [['ε-greedy', SV, 1, 800], ['   ε = ' + num(e), DIM, 1, 600]], X, y);
    ctx.fillStyle = GD; ctx.beginPath(); ctx.roundRect(X, Y, w * (1 - e) - 3 * s, h, h / 2); ctx.fill(); ctx.fillStyle = VI; ctx.beginPath(); ctx.roundRect(X + w * (1 - e) + 3 * s, Y, w * e - 3 * s, h, h / 2); ctx.fill();
    rich(ctx, s, 28, [['exploit ' + num((1 - e) * 100) + '%', GD, 1, 800]], X, Y + 56 * s); rich(ctx, s, 28, [['explore ' + num(e * 100) + '%', VI, 1, 800]], X + w, Y + 56 * s, 'right');
    rich(ctx, s, 22, [['argmax Q', DIM, 1, 500]], X, Y + 86 * s); rich(ctx, s, 22, [['any action, uniformly', DIM, 1, 500]], X + w, Y + 86 * s, 'right');
    if (o.land !== undefined) { const u = smooth(lt / o.settle), p = X + w * (0.5 + 0.48 * Math.sin(lt * 9) * (1 - u) + (o.land - 0.5) * u); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(p, Y - 3 * s); ctx.lineTo(p - 10 * s, Y - 20 * s); ctx.lineTo(p + 10 * s, Y - 20 * s); ctx.fill(); }
  },
  title({ ctx, s, W, H, port, lt }) {
    const e = 1 - Math.pow(1 - clamp(lt / 0.7), 3), cy = H * (port ? 0.21 : 0.2), k = 1.05 - 0.05 * e; ctx.globalAlpha = e; ctx.textAlign = 'center'; ctx.translate(W / 2, cy); ctx.scale(k, k);
    if (e < 0.97) ctx.filter = `blur(${((1 - e) * 8 * s).toFixed(1)}px)`;
    ctx.shadowColor = 'rgba(10,6,40,0.9)'; ctx.shadowBlur = 34 * s; ctx.letterSpacing = `${15 * s}px`; ctx.font = `700 ${Math.round(27 * s)}px ${FONT}`; ctx.fillStyle = '#ffe2a8'; ctx.fillText('STEM POP', 7 * s, -84 * s);
    const g = ctx.createLinearGradient(0, -60 * s, 0, 30 * s); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#ffd890'); ctx.fillStyle = g; ctx.letterSpacing = `${(port ? 5 : 12) * s}px`; ctx.font = `800 ${Math.round((port ? 68 : 104) * s)}px ${FONT}`; ctx.fillText('BEYOND THE MAZE', (port ? 2.5 : 6) * s, 14 * s);
    ctx.letterSpacing = `${7 * s}px`; ctx.font = `600 ${Math.round(33 * s)}px ${FONT}`; ctx.fillStyle = '#e9ecff'; ctx.fillText('Reinforcement Learning', 3 * s, 74 * s);
  },
};
export { ret };
