// Gradient Descent song: the illustrative loss functions and REAL optimizer runs shared by the 3D sets
// (props_gd.js) and the boards (hud_gd.js). Every path / step size shown on screen is produced here.

// --- 2-parameter landscape: a shallow local basin and a deeper global basin (illustrative) ---
export const LOCAL_MIN_C = [-2.0, 1.7], GLOBAL_MIN_C = [1.8, -1.5];
export function L2(x, y) {
  return 1.6 + 0.06 * (x * x + y * y)
    - 0.55 * Math.exp(-((x - LOCAL_MIN_C[0]) ** 2 + (y - LOCAL_MIN_C[1]) ** 2) / 0.5)
    - 1.9 * Math.exp(-((x - GLOBAL_MIN_C[0]) ** 2 + (y - GLOBAL_MIN_C[1]) ** 2) / 1.8)
    + 0.08 * Math.sin(1.7 * x + 0.5) * Math.cos(1.3 * y);
}
export function grad2(x, y, h = 1e-4) { return [(L2(x + h, y) - L2(x - h, y)) / (2 * h), (L2(x, y + h) - L2(x, y - h)) / (2 * h)]; }
export function runGD(start, lr, n) { const P = [start.slice()]; let [x, y] = start; for (let i = 0; i < n; i++) { const [gx, gy] = grad2(x, y); x -= lr * gx; y -= lr * gy; P.push([x, y]); } return P; }
export function runAdam2(start, lr, n, b1 = 0.9, b2 = 0.999, eps = 1e-8) {
  const P = [start.slice()]; let [x, y] = start, m = [0, 0], v = [0, 0];
  for (let t = 1; t <= n; t++) { const g = grad2(x, y); m = m.map((mi, i) => b1 * mi + (1 - b1) * g[i]); v = v.map((vi, i) => b2 * vi + (1 - b2) * g[i] * g[i]);
    const mh = m.map((mi) => mi / (1 - b1 ** t)), vh = v.map((vi) => vi / (1 - b2 ** t)); x -= lr * mh[0] / (Math.sqrt(vh[0]) + eps); y -= lr * mh[1] / (Math.sqrt(vh[1]) + eps); P.push([x, y]); }
  return P;
}
export const ATLAS_START = [-0.6, 3.1];
export const ATLAS_PATH = runGD(ATLAS_START, 0.9, 40);

// --- 1-D profile for momentum: a shallow dip on a slope, then a deep valley (illustrative) ---
export function f1(x) { return 1.2 - 0.08 * x - 0.4 * Math.exp(-((x - 1.7) ** 2) / 0.2) - 1.6 * Math.exp(-((x - 5.4) ** 2) / 1.1) + 0.012 * (x - 3.5) ** 2; }
export function d1(x, h = 1e-4) { return (f1(x + h) - f1(x - h)) / (2 * h); }
export function runMomentum1(x0, lr, beta, n) { const P = [{ x: x0, v: 0 }]; let x = x0, v = 0; for (let i = 0; i < n; i++) { v = beta * v - lr * d1(x); x += v; P.push({ x, v }); } return P; }
export function runGD1(x0, lr, n) { const P = [{ x: x0, v: 0 }]; let x = x0; for (let i = 0; i < n; i++) { const st = -lr * d1(x); x += st; P.push({ x, v: st }); } return P; }
export const MOM = { x0: 0.25, lr: 0.15, beta: 0.9, n: 40 }; // checked: plain GD stops in the shallow dip (x≈1.73), momentum reaches the deep valley (x≈5.42)
export const MOM_PATH = runMomentum1(MOM.x0, MOM.lr, MOM.beta, MOM.n);
export const GD1_PATH = runGD1(MOM.x0, MOM.lr, MOM.n);

// --- learning rate on L = θ²: θ ← (1 − 2α) θ ---
export function lrPath(alpha, theta0 = 1.0, n = 8) { const P = [theta0]; let t = theta0; for (let i = 0; i < n; i++) { t = t - alpha * 2 * t; P.push(t); } return P; }
export const LR_CASES = [{ alpha: 1.05, label: 'too big: diverges', col: '#ff5a6e' }, { alpha: 0.02, label: 'too small: slow', col: '#6fb8ff' }, { alpha: 0.3, label: 'suitable: converges', col: '#ffd77a' }];

// --- SGD on a real least-squares dataset: L(θ) = mean_i ½‖A(θ − c_i)‖² (A anisotropic) ---
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const R0 = rng(2026);
export const SGD_DATA = Array.from({ length: 32 }, () => [1.2 + (R0() - 0.5) * 2.4, -0.6 + (R0() - 0.5) * 1.6]);
export const SGD_A = [1.0, 3.0];
export const SGD_OPT = SGD_DATA.reduce((a, c) => [a[0] + c[0] / 32, a[1] + c[1] / 32], [0, 0]);
export function sgdLoss(x, y) { let s = 0; for (const c of SGD_DATA) s += 0.5 * (SGD_A[0] * (x - c[0]) ** 2 + SGD_A[1] * (y - c[1]) ** 2); return s / SGD_DATA.length; }
function sgdGrad(th, idx) { const g = [0, 0]; for (const i of idx) { g[0] += SGD_A[0] * (th[0] - SGD_DATA[i][0]); g[1] += SGD_A[1] * (th[1] - SGD_DATA[i][1]); } return g.map((v) => v / idx.length); }
export function runSGD(start, lr, n, batch, seed = 7) {
  const r = rng(seed), P = [start.slice()]; let th = start.slice();
  for (let k = 0; k < n; k++) { const idx = batch >= 32 ? [...Array(32).keys()] : Array.from({ length: batch }, () => Math.floor(r() * 32)); const g = sgdGrad(th, idx); th = [th[0] - lr * g[0], th[1] - lr * g[1]]; P.push(th.slice()); }
  return P;
}
export const SGD_START = [-2.6, 1.8];
export const SGD_FULL = runSGD(SGD_START, 0.12, 24, 32);
export const SGD_MINI = runSGD(SGD_START, 0.12, 24, 4, 11);

// --- adaptive methods on an ill-conditioned quadratic L = ½(a θ1² + b θ2² + c θ3²) ---
export const ADA_SCALE = [6.0, 0.6, 1.8];
export function adaGrad(th0 = [1.5, 1.5, 1.5], lr = 0.6, n = 14, eps = 1e-8) {
  const out = []; let th = th0.slice(), G = [0, 0, 0];
  for (let k = 0; k < n; k++) { const g = th.map((v, i) => ADA_SCALE[i] * v); G = G.map((Gi, i) => Gi + g[i] * g[i]); const step = g.map((gi, i) => lr / Math.sqrt(G[i] + eps)); th = th.map((v, i) => v - step[i] * g[i]); out.push({ th: th.slice(), g, G: G.slice(), lrEff: step }); }
  return out;
}
export function rmsProp(th0 = [1.5, 1.5, 1.5], lr = 0.12, rho = 0.9, n = 14, eps = 1e-8) {
  const out = []; let th = th0.slice(), s = [0, 0, 0];
  for (let k = 0; k < n; k++) { const g = th.map((v, i) => ADA_SCALE[i] * v); s = s.map((si, i) => rho * si + (1 - rho) * g[i] * g[i]); const step = s.map((si) => lr / Math.sqrt(si + eps)); th = th.map((v, i) => v - step[i] * g[i]); out.push({ th: th.slice(), g, s: s.slice(), lrEff: step }); }
  return out;
}
export const ADAGRAD_RUN = adaGrad();
export const RMSPROP_RUN = rmsProp();
// RMSProp memory weights of the last K squared gradients: (1 − ρ) ρ^k
export const RHO = 0.9;
