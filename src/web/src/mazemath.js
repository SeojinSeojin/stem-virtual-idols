// Maze model for BEYOND THE MAZE: geometry + state graph + exact RL quantities, all from songs/<id>/maze.json.
// Pure (no three.js, no DOM), so the renderer, the HUD and tests/maze share exactly the same code.
const key = (a, b) => { const p = `${a[0]},${a[1]}`, q = `${b[0]},${b[1]}`; return p < q ? `${p}|${q}` : `${q}|${p}`; };
export const edgeKey = key;
export const ret = (rs, g) => rs.reduce((s, r, k) => s + r * g ** k, 0);

export class Maze {
  constructor(m) {
    this.m = m; this.g = m.gamma; this.c = m.cell;
    this.open = new Set(); this.used = new Set();           // open edges / cells of the state graph
    const use = (c) => this.used.add(`${c[0]},${c[1]}`);
    for (const k of m.corridors) { k.cells.forEach(use); for (let i = 1; i < k.cells.length; i++) this.open.add(key(k.cells[i - 1], k.cells[i])); }
    for (const r of m.rooms) for (let x = r.from[0]; x <= r.to[0]; x++) for (let y = r.from[1]; y <= r.to[1]; y++) {
      use([x, y]); if (x < r.to[0]) this.open.add(key([x, y], [x + 1, y])); if (y < r.to[1]) this.open.add(key([x, y], [x, y + 1]));
    }
    this.graphOpen = new Set(this.open);
    this.block = new Set(); const T = m.terrace;             // solid tower under the terrace
    for (let x = T.from[0]; x <= T.to[0]; x++) for (let y = T.from[1]; y <= T.to[1]; y++) this.block.add(`${x},${y}`);
    this.fill();
    this.doors = Object.fromEntries(m.doors.map((d) => [key(...d.edge), d]));
    this.solve();
  }
  // the rest of the labyrinth: a seeded spanning tree over the unused cells, never connected to the state graph
  fill() {
    const { cols, rows } = this.m; let s = this.m.seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const seen = new Set([...this.used, ...this.block]);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (seen.has(`${x},${y}`)) continue;
      const st = [[x, y]]; seen.add(`${x},${y}`);
      while (st.length) {
        const [cx, cy] = st[st.length - 1];
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [cx + a, cy + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < cols && b < rows && !seen.has(`${a},${b}`));
        if (!nb.length) { st.pop(); continue; }
        const n = nb[Math.floor(rnd() * nb.length)]; this.open.add(key([cx, cy], n)); seen.add(`${n[0]},${n[1]}`); st.push(n);
      }
    }
  }
  xz(c) { return [(c[0] - this.m.origin[0]) * this.c, (c[1] - this.m.origin[1]) * this.c]; }
  cellAt(x, z) { return [Math.round(x / this.c) + this.m.origin[0], Math.round(z / this.c) + this.m.origin[1]]; }
  stateXZ(s) { return this.xz(this.m.states[s].cell); }
  // wall segments (every closed cell edge, once): {a:[col,row], dir:'E'|'S'|'W'|'N', x, z, along:'x'|'z'}
  walls() {
    const out = [], { cols, rows } = this.m;
    const add = (c, d) => { const [x, z] = this.xz(c), h = this.c / 2; const e = { E: [h, 0, 'z'], W: [-h, 0, 'z'], S: [0, h, 'x'], N: [0, -h, 'x'] }[d]; out.push({ a: c, dir: d, id: `${c[0]},${c[1]},${d}`, x: x + e[0], z: z + e[1], along: e[2] }); };
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (x === 0) add([x, y], 'W'); if (y === 0) add([x, y], 'N');
      const nbE = x < cols - 1, nbS = y < rows - 1, inB = (a, b) => this.block.has(`${a},${b}`);
      if (!nbE) add([x, y], 'E'); else if (!this.open.has(key([x, y], [x + 1, y])) && !(inB(x, y) && inB(x + 1, y))) add([x, y], 'E');
      if (!nbS) add([x, y], 'S'); else if (!this.open.has(key([x, y], [x, y + 1])) && !(inB(x, y) && inB(x, y + 1))) add([x, y], 'S');
    }
    return out;
  }
  // solid boxes [x0,x1,z0,z1] at body height: walls + the jambs of every doorway (opening 1.9 m)
  solids(pad = 0) {
    const t = this.m.wallT / 2 + pad, h = this.c / 2 + this.m.wallT / 2, B = [];
    for (const w of this.walls()) B.push(w.along === 'x' ? [w.x - h - pad, w.x + h + pad, w.z - t, w.z + t] : [w.x - t, w.x + t, w.z - h - pad, w.z + h + pad]);
    for (const d of this.m.doors) {
      const [a, b] = d.edge.map((c) => this.xz(c)), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, o = OPENING / 2;
      if (a[0] === b[0]) B.push([x - h, x - o + pad, z - t, z + t], [x + o - pad, x + h, z - t, z + t]);
      else B.push([x - t, x + t, z - h, z - o + pad], [x - t, x + t, z + o - pad, z + h]);
    }
    return B;
  }
  hit(x, z, pad = 0) { this._s = this._s || {}; const S = (this._s[pad] = this._s[pad] || this.solids(pad)); return S.find((b) => x > b[0] && x < b[1] && z > b[2] && z < b[3]) || null; }

  solve() {
    const { states, actions } = this.m; this.V = {}; this.Q = {};
    for (const s of Object.keys(states)) this.V[s] = 0;
    for (let i = 0; i < 100; i++) for (const s of Object.keys(actions)) {
      this.Q[s] = Object.fromEntries(Object.entries(actions[s]).map(([a, e]) => [a, e.r + this.g * this.V[e.to]]));
      this.V[s] = Math.max(...Object.values(this.Q[s]));
    }
    this.pi = Object.fromEntries(Object.keys(actions).map((s) => [s, Object.entries(this.Q[s]).sort((a, b) => b[1] - a[1])[0][0]]));
  }
  // value of every state under an explicitly given deterministic policy {state: action}
  valueOf(pi) { const V = {}; const f = (s) => (V[s] ??= pi[s] ? this.m.actions[s][pi[s]].r + this.g * f(this.m.actions[s][pi[s]].to) : 0); Object.keys(this.m.states).forEach(f); return V; }
  rollout(s, acts) { const rs = []; for (const a of acts) { const e = this.m.actions[s] && this.m.actions[s][a]; if (!e) throw new Error(`action ${a} is not available in ${s}`); rs.push(e.r); s = e.to; } return { rewards: rs, end: s, G: ret(rs, this.g) }; }
  bellman(s, a) { const e = this.m.actions[s][a], mx = this.m.states[e.to].terminal ? 0 : Math.max(...Object.values(this.Q[e.to])); return { r: e.r, max: mx, q: e.r + this.g * mx, next: e.to }; }
}
export const OPENING = 1.9;
export const discountRow = (r, g, n = 4) => Array.from({ length: n }, (_, k) => r * g ** k);
// epsilon-greedy: u1 decides explore/exploit, u2 picks uniformly among ALL available actions (the greedy one included)
export function epsGreedy(q, eps, u1, u2) {
  const A = Object.keys(q);
  if (u1 < eps) return { mode: 'explore', a: A[Math.min(A.length - 1, Math.floor(u2 * A.length))] };
  return { mode: 'exploit', a: A.reduce((b, a) => (q[a] > q[b] ? a : b), A[0]) };
}
export const num = (v, d = 2) => (v < 0 ? '−' : '') + String(+Math.abs(v).toFixed(d));
