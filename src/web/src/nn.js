// Real math behind the visuals: a tiny MLP (3-5-5-1, tanh hidden, sigmoid output,
// squared-error loss) trained with plain gradient descent, plus a 2-parameter loss
// surface for the gradient-descent scene. All displayed numbers come from here.

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const LAYERS = [3, 5, 5, 1];
const sig = (x) => 1 / (1 + Math.exp(-x));

export class TinyNet {
  constructor(seed = 7) {
    const r = rng(seed);
    this.W = []; this.b = [];
    for (let l = 0; l < LAYERS.length - 1; l++) {
      const n = LAYERS[l], m = LAYERS[l + 1];
      this.W.push(Array.from({ length: m }, () => Array.from({ length: n }, () => (r() * 2 - 1) * 1.1)));
      this.b.push(Array.from({ length: m }, () => (r() * 2 - 1) * 0.2));
    }
    this.x = [0.9, -0.4, 0.6];
    this.y = 1.0;
  }
  clone() {
    const c = Object.create(TinyNet.prototype);
    c.W = this.W.map((M) => M.map((row) => row.slice()));
    c.b = this.b.map((v) => v.slice());
    c.x = this.x.slice(); c.y = this.y;
    return c;
  }
  forward() {
    const a = [this.x.slice()], z = [];
    for (let l = 0; l < this.W.length; l++) {
      const zl = this.W[l].map((row, j) => row.reduce((s, w, i) => s + w * a[l][i], this.b[l][j]));
      z.push(zl);
      a.push(l === this.W.length - 1 ? zl.map(sig) : zl.map(Math.tanh));
    }
    this.a = a; this.z = z;
    this.yhat = a[a.length - 1][0];
    this.loss = (this.yhat - this.y) ** 2;
    return this.yhat;
  }
  backward() {
    // delta at output: dL/dz = 2(yhat - y) * sigmoid'(z)
    const L = this.W.length;
    const deltas = new Array(L);
    const yh = this.yhat;
    deltas[L - 1] = [2 * (yh - this.y) * yh * (1 - yh)];
    for (let l = L - 2; l >= 0; l--) {
      deltas[l] = this.a[l + 1].map((al, j) => {
        let s = 0;
        for (let k = 0; k < this.W[l + 1].length; k++) s += this.W[l + 1][k][j] * deltas[l + 1][k];
        return s * (1 - al * al);
      });
    }
    this.deltas = deltas;
    this.gW = this.W.map((M, l) => M.map((row, j) => row.map((_, i) => deltas[l][j] * this.a[l][i])));
    this.gb = deltas.map((d) => d.slice());
    return this.gW;
  }
  step(lr) {
    this.W.forEach((M, l) => M.forEach((row, j) => row.forEach((_, i) => { row[i] -= lr * this.gW[l][j][i]; })));
    this.b.forEach((v, l) => v.forEach((_, j) => { v[j] -= lr * this.gb[l][j]; }));
  }
}

// Precompute training history: states[e] = network before update e.
export function trainHistory(epochs = 40, lr = 0.6) {
  const net = new TinyNet(7);
  const states = [];
  for (let e = 0; e <= epochs; e++) {
    net.forward(); net.backward();
    states.push(net.clone());
    states[e].forward(); states[e].backward();
    net.step(lr);
  }
  return states;
}

// --- 2D loss surface for gradient descent (anisotropic valley with gentle ripples) ---
export function surf(w1, w2) {
  return 0.18 * w1 * w1 + 0.55 * w2 * w2 + 0.25 * Math.sin(1.4 * w1) * Math.cos(1.2 * w2) + 0.35;
}
export function surfGrad(w1, w2) {
  const g1 = 0.36 * w1 + 0.25 * 1.4 * Math.cos(1.4 * w1) * Math.cos(1.2 * w2);
  const g2 = 1.1 * w2 - 0.25 * 1.2 * Math.sin(1.4 * w1) * Math.sin(1.2 * w2);
  return [g1, g2];
}
export function gdPath(start = [-3.4, 2.1], lr = 0.55, n = 40) {
  const p = [start.slice()];
  for (let i = 0; i < n; i++) {
    const [a, b] = p[p.length - 1];
    const [g1, g2] = surfGrad(a, b);
    p.push([a - lr * g1, b - lr * g2]);
  }
  return p;
}

// --- 1D learning-rate comparison on L(w) = w^2 ---
export function lrPath(lr, w0 = 1.6, n = 12) {
  const p = [w0];
  for (let i = 0; i < n; i++) p.push(p[p.length - 1] - lr * 2 * p[p.length - 1]);
  return p;
}

// --- Overfitting: least-squares polynomial fits to noisy samples of a smooth function ---
export function overfitData() {
  const r = rng(11);
  const f = (x) => Math.sin(2.2 * x) * 0.8 + 0.3 * x;
  const train = [], test = [];
  for (let i = 0; i < 10; i++) {
    const x = -1 + (2 * i) / 9 + (r() - 0.5) * 0.06;
    train.push([x, f(x) + (r() - 0.5) * 0.45]);
  }
  for (let i = 0; i < 7; i++) {
    const x = -0.93 + (1.86 * i) / 6 + 0.07;
    test.push([x, f(x) + (r() - 0.5) * 0.3]);
  }
  return { f, train, test, good: polyfit(train, 3), over: polyfit(train, 9) };
}
function polyfit(pts, deg) {
  // normal equations with tiny ridge for stability
  const n = deg + 1;
  const A = Array.from({ length: n }, () => new Array(n).fill(0));
  const B = new Array(n).fill(0);
  for (const [x, y] of pts) {
    const p = Array.from({ length: n }, (_, k) => x ** k);
    for (let i = 0; i < n; i++) { B[i] += p[i] * y; for (let j = 0; j < n; j++) A[i][j] += p[i] * p[j]; }
  }
  for (let i = 0; i < n; i++) A[i][i] += 1e-9;
  // gaussian elimination
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
    [A[c], A[piv]] = [A[piv], A[c]]; [B[c], B[piv]] = [B[piv], B[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const k = A[r][c] / A[c][c];
      for (let j = c; j < n; j++) A[r][j] -= k * A[c][j];
      B[r] -= k * B[c];
    }
  }
  const coef = B.map((v, i) => v / A[i][i]);
  return (x) => coef.reduce((s, c, k) => s + c * x ** k, 0);
}
