// Attention math for song #2 (computed live; every number on screen comes from these functions).
// A 7-token sentence, d_model = 4. Embeddings and projection weights are ILLUSTRATIVE (hand-set so the
// patterns are readable), but the computation is the real scaled dot-product self-attention:
//   X = E + PE,  Q = X·Wq,  K = X·Wk,  V = X·Wv,  A = softmax(Q·Kᵀ / √d  [+ causal mask]),  out = A·V
// Head 1 learns coreference ("it" -> "cat"); head 2 attends to the previous token through the
// sinusoidal position code. Layer norm, residual and the next-token softmax are also computed exactly.

export const TOKENS = ['The', 'cat', 'sat', 'because', 'it', 'was', 'tired'];
export const D = 4;
// embedding dims (illustrative meaning): [animal-ness, action, function word, pronoun]
const E = [
  [0.0, 0.0, 1.0, 0.0],   // The
  [1.0, 0.1, 0.0, 0.0],   // cat
  [0.0, 1.0, 0.1, 0.0],   // sat
  [0.0, 0.2, 0.9, 0.0],   // because
  [0.3, 0.0, 0.2, 1.0],   // it
  [0.0, 0.6, 0.6, 0.0],   // was
  [0.4, 0.5, 0.0, 0.1],   // tired
];
// sinusoidal positional encoding (Vaswani et al.): PE(p, 2i) = sin(p / 10000^(2i/d)), PE(p, 2i+1) = cos(...)
export function pe(p, d = D) {
  const v = [];
  for (let i = 0; i < d; i++) { const k = Math.floor(i / 2), w = 1 / Math.pow(10000, (2 * k) / d); v.push(i % 2 === 0 ? Math.sin(p * w) : Math.cos(p * w)); }
  return v;
}
const PE_SCALE = 0.25;
export const X = E.map((e, p) => e.map((x, i) => x + PE_SCALE * pe(p)[i]));

const mm = (A, B) => A.map((r) => B[0].map((_, j) => r.reduce((s, x, k) => s + x * B[k][j], 0)));
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
export function softmax(v) { const m = Math.max(...v.filter(Number.isFinite)); const e = v.map((x) => (Number.isFinite(x) ? Math.exp(x - m) : 0)); const s = e.reduce((a, b) => a + b, 0); return e.map((x) => x / s); }

// head 1: query "looks for" an animal when it is a pronoun; keys advertise animal-ness
const Wq1 = [[0.2, 0, 0, 0], [0, 0.3, 0, 0], [0, 0, 0.3, 0], [2.6, 0, 0, 0.4]];
const Wk1 = [[2.4, 0, 0, 0], [0, 0.3, 0, 0], [0, 0, 0.4, 0], [0, 0, 0, 0.3]];
const Wv = [[1.0, 0, 0, 0.2], [0, 1.0, 0, 0], [0, 0, 0.6, 0], [0.2, 0, 0, 0.8]];
// head 2: previous-token head. Uses only the position code: q_i = R(-1)·pe(i) so q_i·k_j = cos(i-1-j) (+ small)
function head2Scores() {
  const n = TOKENS.length, S = [];
  for (let i = 0; i < n; i++) {
    const row = [];
    for (let j = 0; j < n; j++) { const a = pe(i - 1), b = pe(j); row.push(3.0 * (a[0] * b[0] + a[1] * b[1])); }
    S.push(row);
  }
  return S;
}

export function attention({ causal = false, head = 1 } = {}) {
  const n = TOKENS.length, sq = Math.sqrt(D);
  const Q = mm(X, Wq1), K = mm(X, Wk1), V = mm(X, Wv);
  const raw = head === 2 ? head2Scores() : Q.map((q) => K.map((k) => dot(q, k) / sq));
  const S = raw.map((r, i) => r.map((x, j) => (causal && j > i ? -Infinity : x)));
  const A = S.map(softmax);
  const O = A.map((a) => V[0].map((_, c) => a.reduce((s, w, j) => s + w * V[j][c], 0)));
  return { Q, K, V, S, A, O, n };
}

// the worked example used by the dot-product / softmax / weighted-sum panels: query "it" (4)
export const QI = 4, KI = 1;
export function example() {
  const h = attention();
  const q = h.Q[QI], k = h.K[KI];
  return { q, k, prod: q.map((x, i) => x * k[i]), qk: dot(q, k), score: dot(q, k) / Math.sqrt(D), scores: h.S[QI], weights: h.A[QI], V: h.V, out: h.O[QI] };
}

export function layerNorm(v, eps = 1e-5) {
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  const va = v.reduce((a, b) => a + (b - m) * (b - m), 0) / v.length;
  return { mean: m, variance: va, y: v.map((x) => (x - m) / Math.sqrt(va + eps)) };
}
// residual + layer norm for the "it" position: x + attention(x) -> LN
export function blockExample() {
  const h = attention();
  const x = X[QI], a = h.O[QI], r = x.map((v, i) => v + a[i]);
  return { x, a, r, ln: layerNorm(r) };
}

// next-token prediction after "The cat sat because it was ___" (illustrative logits; softmax is exact)
export const NEXT = { context: TOKENS.slice(0, 6), cands: ['tired', 'hungry', 'sleepy', 'happy', 'blue'], logits: [2.6, 1.5, 0.95, 0.4, -0.6] };
export function nextProbs() { return softmax(NEXT.logits); }

// same word, different meaning: "bank" attends to its context (illustrative similarity scores -> exact softmax)
export const POLY = [
  { words: ['the', 'river', 'bank'], scores: [0.2, 2.4, 0.6], meaning: 'riverside 강둑' },
  { words: ['the', 'money', 'bank'], scores: [0.2, 2.2, 0.6], meaning: 'finance 은행' },
];

// 2-D map of embedding vectors (illustrative projection of a larger embedding table)
export const EMBED2D = [
  ['cat', -0.62, 0.52], ['dog', -0.5, 0.62], ['kitten', -0.72, 0.38], ['sat', 0.35, 0.55], ['ran', 0.5, 0.42], ['walked', 0.42, 0.66],
  ['tired', -0.1, -0.5], ['sleepy', -0.22, -0.6], ['happy', 0.12, -0.62], ['the', 0.65, -0.35], ['because', 0.72, -0.2], ['it', -0.35, 0.1],
];
// tokenization example (illustrative subword split)
export const TOKENIZE = { text: 'Transformers understand tokenization', pieces: ['Transform', 'ers', ' under', 'stand', ' token', 'ization'], ids: [41827, 364, 1362, 1481, 11241, 1634] };
