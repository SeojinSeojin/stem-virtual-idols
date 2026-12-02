// Reinforcement-learning math for 강화학습 (docs/REINFORCEMENT_DIRECTION.md §2). Every number on the boards and the
// value floor comes from here, so nothing is typed by hand.
//   * a deterministic 6 x 5 gridworld (the lesson grid): actions up/down/left/right, reward −1 at the failed door
//     cell, +10 at the vault cell (terminal), 0 elsewhere; γ = 0.9
//   * value iteration to convergence: V*(s) = max_a [ r(s,a) + γ V*(s') ] and Q*(s,a) = r(s,a) + γ V*(s')
//   * the greedy policy π*(s) = argmax_a Q*(s,a)
//   * small worked examples used on the boards (discounting, Bellman backup, delayed reward)
export const GAMMA = 0.9;
export const NX = 6, NZ = 5;                       // columns (x) by rows (z); row 0 is the far side (the vault row)
export const VAULT = [5, 0], DOOR = [1, 3];          // (ix, iz)
export const R_VAULT = 10, R_DOOR = -1;
export const ACTIONS = [[0, -1, '↑'], [0, 1, '↓'], [-1, 0, '←'], [1, 0, '→']];

const key = (x, z) => z * NX + x;
const isVault = (x, z) => x === VAULT[0] && z === VAULT[1];
function step(x, z, a) {
  const [dx, dz] = ACTIONS[a];
  const nx = Math.min(NX - 1, Math.max(0, x + dx)), nz = Math.min(NZ - 1, Math.max(0, z + dz));
  const r = isVault(nx, nz) ? R_VAULT : (nx === DOOR[0] && nz === DOOR[1] ? R_DOOR : 0);
  return [nx, nz, r];
}

// value iteration (terminal vault: V = 0 after arrival, the +10 is paid on the transition into it)
export const V = new Float64Array(NX * NZ);
export const Q = Array.from({ length: NX * NZ }, () => new Float64Array(4));
for (let it = 0; it < 500; it++) {
  let delta = 0;
  for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
    if (isVault(x, z)) continue;
    let best = -Infinity;
    for (let a = 0; a < 4; a++) {
      const [nx, nz, r] = step(x, z, a);
      const q = r + GAMMA * (isVault(nx, nz) ? 0 : V[key(nx, nz)]);
      Q[key(x, z)][a] = q; best = Math.max(best, q);
    }
    delta = Math.max(delta, Math.abs(best - V[key(x, z)])); V[key(x, z)] = best;
  }
  if (delta < 1e-12) break;
}
export const vAt = (x, z) => V[key(x, z)];
export const qAt = (x, z) => Q[key(x, z)];
export const policy = (x, z) => { if (isVault(x, z)) return -1; const q = qAt(x, z); let b = 0; for (let a = 1; a < 4; a++) if (q[a] > q[b] + 1e-9) b = a; return b; };
export const isVaultCell = isVault;
export const VMAX = Math.max(...V), VMIN = Math.min(...V);

// greedy route from a start cell (for the floor arrows and the members' walk)
export function greedyPath(x, z, n = 12) {
  const P = [[x, z]];
  for (let i = 0; i < n && !isVault(x, z); i++) { const a = policy(x, z); [x, z] = step(x, z, a); P.push([x, z]); }
  return P;
}

// worked examples for the boards
export const DISCOUNT_ROW = [0, 1, 2, 3].map((k) => ({ k, value: R_VAULT * GAMMA ** k }));          // 10, 9, 8.1, 7.29
export const BELLMAN = { r: 1, maxQnext: 8, get q() { return this.r + GAMMA * this.maxQnext; } };   // 1 + 0.9 × 8 = 8.2
export const Q_CARD = [{ a: '←', q: 2.1 }, { a: '→', q: BELLMAN.q }, { a: '↑', q: 4.0 }];            // the argmax row is the Bellman result
export const ROUTE_A = { rewards: [1], get G() { return ret(this.rewards); } };                   // +1 now
export const ROUTE_B = { rewards: [-1, 0, 10], get G() { return ret(this.rewards); } };           // −1, 0, +10 → 7.1
export function ret(rs, g = GAMMA) { return rs.reduce((s, r, k) => s + r * g ** k, 0); }
export const EPS = 0.1;
// 10 decisions of an ε-greedy agent: decision 7 (0-based 6) is the random one (deterministic for the MV)
export const EPS_TRACE = Array.from({ length: 10 }, (_, i) => (i === 6 ? 'random' : 'greedy'));
