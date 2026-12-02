// 강화학습: "Reward City" (docs/REINFORCEMENT_DIRECTION.md). Night decision city; palette cyan (states), purple
// (unexplored routes), hot pink (actions), gold (reward), lime (value), electric blue (policy). The neon env
// (towers, ribbons, bokeh) supplies the skyline. Sets (anchor at the origin, members face +z, routes recede to −z):
//   rl_city : circular glass station, the gold "known road" lane with +1 coins, five purple branches (light up:
//             event `branches`), the corridor of three doors at DOORS (left door fails: `doorfail`; checkpoint ring:
//             `checkpoint`), the RETURN score meter (`meter`)
//   rl_grid : the 6 x 5 lesson grid = rlmath.js gridworld (cell GRID.c): value heat (`heat`, sweeps out from the
//             vault), policy arrows (`policy`), state labels as words, the vault pillar, the −1 door, glowing stairs
//             on the left edge (seats), the hidden gold route under the right edge (`hidden`), backup arrow (`backup`)
//   rl_roof : neon walkway over the city, the fork (+1 pad left, dark route right), the meter (`meter`, may dip),
//             the Reward Vault door far down the walkway (`vault`: rings unlock and open), treasure light
// Shared: gold reward bursts (`reward`: particles rise and pull toward a hand / point).
import * as THREE from 'three';
import { canvasTex, box, cyl, std, glow, V, TAU } from './props.js';
import { glowTex, textTex } from './songworld.js';
import { rng } from './nn.js';
import * as R from './rlmath.js';

const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const evU = (e, t) => (e ? smooth((t - e.t0) / Math.max(0.01, (e.t1 ?? e.t0 + 0.6) - e.t0)) : 0);
const FONT = "Pretendard, 'Noto Sans CJK KR', 'DejaVu Sans', sans-serif";
const C = { cyan: '#5fe3ff', pink: '#ff4fb0', gold: '#ffd25e', lime: '#b6f25a', blue: '#4f8bff', purple: '#a77bff', red: '#ff5a6e' };
function halo(color, s, op = 0.6) { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); h.scale.setScalar(s); return h; }
function strip(len, w, color, k = 1.4, op = 1) { // flat glowing lane along −z from the origin
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), transparent: true, opacity: op, toneMapped: false, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(0, 0.012, -len / 2); return m;
}
function label(text, color, h = 0.4, px = 110) {
  const g = document.createElement('canvas').getContext('2d'); g.font = `800 ${px}px ${FONT}`; const W = Math.ceil(g.measureText(text).width + 60), H = Math.ceil(px * 1.5);
  const tex = textTex(`rllab|${text}|${color}|${px}`, W, H, (c) => { c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${px}px ${FONT}`; c.shadowColor = color; c.shadowBlur = 24; c.fillStyle = color; c.fillText(text, W / 2, H / 2); c.shadowBlur = 0; c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillText(text, W / 2, H / 2); });
  return new THREE.Mesh(new THREE.PlaneGeometry(h * W / H, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
}
function glassFloor(r, rim = C.cyan) {
  const g = new THREE.Group();
  const tex = canvasTex(1024, 1024, (c, w, h) => { c.fillStyle = '#0b0a1e'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(95,227,255,0.16)'; c.lineWidth = 2; for (let i = 0; i <= 16; i++) { const p = i * w / 16; c.beginPath(); c.moveTo(p, 0); c.lineTo(p, h); c.stroke(); c.beginPath(); c.moveTo(0, p); c.lineTo(w, p); c.stroke(); } });
  const d = new THREE.Mesh(new THREE.CircleGeometry(r, 96), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.18, metalness: 0.6, color: '#c8d4ff' }));
  d.rotation.x = -Math.PI / 2; g.add(d);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 8, 128), glow(rim, 1.8)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; g.add(ring);
  return g;
}
// the RETURN score meter: glass tube, gold fill (u 0..1), red while dipping
function meter(h = 5.0) {
  const g = new THREE.Group();
  g.add(cyl(0.42, 0.42, h, new THREE.MeshStandardMaterial({ color: '#9ab0ff', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.2, depthWrite: false }), 0, h / 2, 0, 32));
  const fillMat = glow(C.gold, 1.6); const fill = cyl(0.36, 0.36, 1, fillMat, 0, 0.5, 0, 32); g.add(fill);
  for (let k = 1; k < 5; k++) g.add(cyl(0.45, 0.45, 0.025, glow(C.cyan, 1.2), 0, h * k / 5, 0, 32));
  const top = label('RETURN', C.gold, 0.5); top.position.set(0, h + 0.45, 0); g.add(top);
  const base = cyl(0.6, 0.7, 0.2, std('#1a1830', { metalness: 0.7, roughness: 0.3 }), 0, 0.1, 0, 32); g.add(base);
  const hl = halo(C.gold, 3.2, 0.0); g.add(hl);
  g.userData.set = (u, dip = 0) => { u = Math.max(0.02, Math.min(1, u)); fill.scale.y = u * h; fill.position.y = u * h / 2; fillMat.color.set(dip > 0.01 ? C.red : C.gold).multiplyScalar(1.25 + 1.2 * dip); hl.position.y = u * h; hl.material.opacity = 0.2 + 0.25 * u; hl.material.color.set(dip > 0.01 ? C.red : C.gold); };
  g.userData.set(0); return g;
}
function doorFrame(color) {
  const g = new THREE.Group(); const m = glow(color, 1.8);
  g.add(box(0.08, 2.4, 0.08, m, -0.6, 1.2, 0), box(0.08, 2.4, 0.08, m, 0.6, 1.2, 0), box(1.28, 0.08, 0.08, m, 0, 2.4, 0));
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 2.32), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(0.5), transparent: true, opacity: 0.25, toneMapped: false, depthWrite: false, side: THREE.DoubleSide }));
  pane.position.y = 1.2; g.add(pane); g.userData.mat = m; g.userData.pane = pane; g.userData.col = color; return g;
}
function arrowMesh(color) { // flat floor arrow; the shape points +y, i.e. −z once laid on the floor
  const s = new THREE.Shape(); s.moveTo(-0.08, -0.4); s.lineTo(0.08, -0.4); s.lineTo(0.08, 0.1); s.lineTo(0.22, 0.1); s.lineTo(0, 0.4); s.lineTo(-0.22, 0.1); s.lineTo(-0.08, 0.1); s.lineTo(-0.08, -0.4);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.7), transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; return m;
}

// ---------------- layout (exported for the storyboard generator, mirrored in reinforcementlearning.py) ----------------
export const DOORS = { x: -7.5, z: -6.0 };                 // corridor centre (rl_city)
export const GRID = { c: 1.4, x0: -3.5, z0: -2.8 };        // cell (ix, iz) centre = (x0 + ix c, z0 + iz c)
export const cellXZ = (ix, iz) => [GRID.x0 + ix * GRID.c, GRID.z0 + iz * GRID.c];
export const ROOF = { vaultZ: -20 };
export const STAIRS = { x: -5.0, d: 0.42, rise: 0.2, n: 3, len: 5.0 };   // front edge x, step depth, rise; centred on z = 0
export const stairH = (x, z) => (x < STAIRS.x && Math.abs(z) < STAIRS.len / 2 ? STAIRS.rise * Math.min(STAIRS.n, Math.floor((STAIRS.x - x) / STAIRS.d) + 1) : 0);

export function buildRL(W) {
  const r = rng(4242), S = W.sets;
  Object.assign(W.envMap, { rl_city: 'stage', rl_grid: 'stage', rl_roof: 'stage' }); // 'stage' = neon skyline without the floating shards
  Object.assign(W.bloomMap, { rl_city: 0.95, rl_grid: 1.0, rl_roof: 1.0 });

  // ---------- reward particle pool (shared; lives in the song-world root, visible in every set) ----------
  const PN = 90, parts = [];
  const pg = new THREE.Group(); W.root.add(pg);
  for (let i = 0; i < PN; i++) { const h = halo(C.gold, 0.12, 0); h.visible = false; pg.add(h); parts.push({ h, seed: [r(), r(), r(), r()] }); }

  // ================= rl_city =================
  {
    const g = (S.rl_city = new THREE.Group());
    g.add(glassFloor(3.4));
    const lane = strip(26, 0.9, C.gold, 1.3, 0.85); lane.position.z = 6 - 13; g.add(lane);
    const coins = [];
    for (let k = 0; k < 14; k++) { const c = cyl(0.13, 0.13, 0.03, glow(C.gold, 2.0), 0, 0.25, 0, 24); c.rotation.x = Math.PI / 2; g.add(c); coins.push(c); }
    const branches = [];
    [-62, -36, 34, 58, 148].forEach((deg, i) => {
      const b = strip(16, 0.5, C.purple, 1.0, 0.6); const piv = new THREE.Group(); piv.rotation.y = deg * Math.PI / 180; piv.add(b); g.add(piv);
      const nodes = []; for (let k = 1; k <= 4; k++) { const n = cyl(0.22, 0.22, 0.04, glow(C.purple, 1.2), 0, 0.03, -k * 3.6, 6); piv.add(n); nodes.push(n); }
      branches.push({ b, nodes, i });
    });
    // corridor of doors (three doors at the end of a short hall)
    const D = new THREE.Group(); D.position.set(DOORS.x, 0, DOORS.z); g.add(D);
    D.add(box(5.2, 0.04, 6.5, std('#121026', { metalness: 0.6, roughness: 0.3 }), 0, 0.0, 0));
    for (const sx of [-2.6, 2.6]) { D.add(box(0.05, 0.05, 6.5, glow(C.purple, 1.6), sx, 0.02, 0)); D.add(box(0.05, 0.05, 6.5, glow(C.cyan, 1.2), sx, 2.9, 0)); for (let k = 0; k < 5; k++) D.add(box(0.05, 2.9, 0.05, glow(C.purple, 1.0), sx, 1.45, 3.0 - k * 1.5)); }
    const doors = [-1.5, 0, 1.5].map((x, i) => { const d = doorFrame([C.pink, C.cyan, C.purple][i]); d.position.set(x, 0, -2.9); D.add(d); return d; });
    const ck = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.05, 10, 96), glow(C.cyan, 2.0)); ck.rotation.x = -Math.PI / 2; ck.position.set(-1.5, 0.03, -1.9); D.add(ck);
    const ckh = halo(C.cyan, 2.6, 0); ckh.position.set(-1.5, 0.6, -1.9); D.add(ckh);
    const met = meter(5.0); met.position.set(2.4, 0, -6.5); g.add(met);
    W.rlCity = { coins, branches, doors, ck, ckh, met, lane };
  }

  // ================= rl_grid =================
  {
    const g = (S.rl_grid = new THREE.Group());
    g.add(box(GRID.c * R.NX + 3.2, 0.06, GRID.c * R.NZ + 3.2, std('#0c0b1f', { metalness: 0.5, roughness: 0.35 }), 0, -0.03, 0));
    const tiles = [], arrows = [], nums = [];
    const DIRS = { 0: 0, 1: Math.PI, 2: Math.PI / 2, 3: -Math.PI / 2 }; // ↑ (−z), ↓ (+z), ← (−x), → (+x): rotation.z of the shape's +y arrow (+y maps to −z after the floor tilt)
    for (let iz = 0; iz < R.NZ; iz++) for (let ix = 0; ix < R.NX; ix++) {
      const [x, z] = cellXZ(ix, iz);
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#1b1840'), toneMapped: false, transparent: true, opacity: 0.95 });
      const t = new THREE.Mesh(new THREE.PlaneGeometry(GRID.c - 0.08, GRID.c - 0.08), mat); t.rotation.x = -Math.PI / 2; t.position.set(x, 0.006, z); g.add(t);
      const edge = new THREE.Mesh(new THREE.RingGeometry(GRID.c * 0.66, GRID.c * 0.7, 4, 1, Math.PI / 4), glow(C.cyan, 0.9)); edge.rotation.x = -Math.PI / 2; edge.position.set(x, 0.009, z); g.add(edge);
      tiles.push({ ix, iz, mat, edge });
      if (!R.isVaultCell(ix, iz)) {
        const a = arrowMesh(C.blue); a.rotation.z = DIRS[R.policy(ix, iz)] ?? 0; a.position.set(x, 0.014, z); g.add(a); arrows.push({ ix, iz, a });
        const n = label(R.vAt(ix, iz).toFixed(1), '#e8ffd0', 0.2, 80); n.rotation.x = -Math.PI / 2; n.position.set(x - 0.38, 0.016, z + 0.48); n.material.opacity = 0; g.add(n); nums.push({ ix, iz, n });
      }
    }
    // vault pillar (+10) and the −1 door frame
    const [vx, vz] = cellXZ(...R.VAULT);
    const pil = cyl(0.42, 0.5, 1.4, glow(C.gold, 1.6), vx, 0.7, vz, 8); g.add(pil);
    const pl = label('+10', C.gold, 0.4); pl.position.set(vx, 1.75, vz); g.add(pl); { const ph = halo(C.gold, 3.0, 0.5); ph.position.set(vx, 1.0, vz); g.add(ph); }
    const [dx, dz] = cellXZ(...R.DOOR); const df = doorFrame(C.red); df.position.set(dx, 0, dz - 0.5); df.scale.setScalar(0.7); g.add(df);
    const dl = label('−1', C.red, 0.32); dl.position.set(dx, 1.95, dz - 0.5); g.add(dl);
    // stairs (seats) along the left edge: STAIRS.n glowing steps rising away from the grid (−x); ground = the steps
    for (let i = 0; i < STAIRS.n; i++) {
      const xf = STAIRS.x - i * STAIRS.d, xb = STAIRS.x - STAIRS.n * STAIRS.d - 0.3, hh = STAIRS.rise * (i + 1);
      g.add(box(xf - xb, hh, STAIRS.len, std('#1e1b3a', { metalness: 0.4, roughness: 0.3 }), (xf + xb) / 2, hh / 2, 0));
      g.add(box(0.03, 0.012, STAIRS.len, glow(C.cyan, 1.2), xf - 0.015, hh + 0.006, 0));
    }
    // hidden gold route beyond the right edge (revealed under the floor)
    const hid = strip(GRID.c * R.NZ + 1.0, 0.55, C.gold, 1.6, 0); hid.position.set(GRID.x0 + GRID.c * R.NX - 0.2, 0.02, GRID.z0 + GRID.c * (R.NZ - 1) + 0.6); g.add(hid);
    // backup arrow (Bellman: the value flows back from s′ to s)
    const bk = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.035, 8, 64, Math.PI), glow(C.blue, 2.2)); bk.visible = false; g.add(bk);
    W.rlGrid = { tiles, arrows, nums, hid, bk, pil };
  }

  // ================= rl_roof =================
  {
    const g = (S.rl_roof = new THREE.Group());
    const L = 34; const walk = box(3.2, 0.12, L, std('#11102a', { metalness: 0.6, roughness: 0.25 }), 0, -0.06, -L / 2 + 5); g.add(walk);
    for (const sx of [-1.6, 1.6]) { g.add(box(0.05, 0.05, L, glow(C.cyan, 1.6), sx, 0.95, -L / 2 + 5)); for (let k = 0; k < 18; k++) g.add(box(0.04, 0.95, 0.04, glow(C.purple, 0.9), sx, 0.47, 5 - k * 2)); }
    for (let k = 0; k < 12; k++) { const ln = box(2.8, 0.01, 0.06, glow(C.pink, 1.0), 0, 0.005, 4 - k * 2.6); g.add(ln); }
    // the fork: +1 pad on a short left spur, the dark route on the right
    const spur = box(1.6, 0.1, 1.6, std('#151236', { metalness: 0.5 }), -2.4, -0.05, -1.5); g.add(spur);
    const coin = cyl(0.25, 0.25, 0.05, glow(C.gold, 2.0), -2.4, 0.9, -1.5, 24); coin.rotation.x = Math.PI / 2; g.add(coin);
    const cl = label('+1', C.gold, 0.32); cl.position.set(-2.4, 1.45, -1.5); g.add(cl);
    const met = meter(6.0); met.position.set(4.6, 0, -9.5); g.add(met);  // outside the members' path so its glow can't flood close shots
    // the Reward Vault: three gold rings that unlock, then the door (disc) slides apart
    const V0 = new THREE.Group(); V0.position.set(0, 3.2, ROOF.vaultZ); g.add(V0);
    const rings = [3.6, 2.9, 2.2].map((rr, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.12, 12, 96), glow(C.gold, 1.4)); V0.add(m); return m; });
    const halves = [-1, 1].map((sd) => { const m = new THREE.Mesh(new THREE.CircleGeometry(2.1, 64, sd < 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI), std('#b8902a', { metalness: 0.9, roughness: 0.25, emissive: '#5a3a00', emissiveIntensity: 0.25 })); V0.add(m); return m; });
    const core = halo('#fff2c0', 9.0, 0); core.position.z = -0.6; V0.add(core);
    const frameV = box(9.0, 9.0, 0.5, std('#141030', { metalness: 0.6, roughness: 0.4 }), 0, 0, -0.4); V0.add(frameV);
    const treasure = []; for (let k = 0; k < 40; k++) { const h = halo(k % 3 ? C.gold : '#fff6d8', 0.25 + r() * 0.35, 0); h.position.set((r() - 0.5) * 7, (r() - 0.5) * 6, -1 - r() * 6); V0.add(h); treasure.push({ h, s: [r(), r()] }); }
    W.rlRoof = { met, rings, halves, core, treasure, coin, V0 };
  }

  // ---------------- update ----------------
  function update(name, t, o) {
    const { sw, bp = 0, idols, envT = t } = o;
    // reward bursts: particles spawn around `at` and pull to `to` (hand) over the event
    let pi = 0;
    for (const e of sw.ev) {
      if (e.type !== 'reward' || t < e.t0 || t > e.t0 + (e.dur ?? 1.4)) continue;
      const u = (t - e.t0) / (e.dur ?? 1.4), at = sw.pos(e.at, idols, e.off), to = e.to ? sw.pos(e.to, idols) : null;
      const n = Math.min(e.n ?? 24, PN - pi);
      for (let k = 0; k < n; k++, pi++) {
        const P = parts[pi], [a, b, c2, d] = P.seed, ang = a * TAU, rad = 0.25 + b * (e.spread ?? 0.7);
        let p = at.clone().add(V(Math.cos(ang) * rad, (c2 - 0.3) * 0.8 + u * (to ? 0 : 1.2) * (0.5 + d), Math.sin(ang) * rad));
        if (to) p.lerp(to, smooth((u - 0.15 - 0.3 * d) / 0.55));
        P.h.visible = true; P.h.position.copy(p); P.h.scale.setScalar((0.08 + 0.1 * d) * (1 + 0.6 * bp));
        P.h.material.color.set(e.color ? (C[e.color] || e.color) : C.gold); P.h.material.opacity = Math.sin(Math.min(1, u) * Math.PI) * 0.7;
      }
    }
    for (; pi < PN; pi++) parts[pi].h.visible = false;
    const meterAt = (m) => { const e = sw.evLast('meter', t); if (!e) return m.userData.set(e ? e.from : 0.05); const u = evU(e, t); const v = e.from + (e.to - e.from) * u; m.userData.set(v + 0.015 * bp, e.to < e.from && u < 1 ? 1 : 0); };

    if (name === 'rl_city') {
      const Cc = W.rlCity;
      Cc.coins.forEach((c, k) => { const z = 5.5 - (((envT * 1.4 + k * 1.9) % 26)); c.position.set(0, 0.28 + 0.04 * Math.sin(envT * 3 + k), z); c.rotation.z = envT * 2 + k; });
      const br = sw.evLast('branches', t), u = evU(br, t);
      Cc.branches.forEach(({ b, nodes, i }) => { const on = smooth(u * 5 - i); b.material.opacity = 0.35 + 0.55 * on; b.material.color.set(on > 0.5 ? (i % 2 ? C.pink : C.cyan) : C.purple).multiplyScalar(1.0 + 0.6 * on + 0.3 * bp); nodes.forEach((n) => n.material.color.set(on > 0.5 ? C.cyan : C.purple).multiplyScalar(1.2 + 0.8 * on)); });
      Cc.lane.material.color.set(C.gold).multiplyScalar(1.1 + 0.5 * bp);
      const df = sw.evLast('doorfail', t);
      Cc.doors.forEach((d, i) => { const fail = i === 0 && df && t >= df.t0; const k = fail ? Math.exp(-(t - df.t0) * 2.5) : 0; d.userData.mat.color.set(fail && k > 0.05 ? C.red : d.userData.col).multiplyScalar(1.6 + 3 * k); d.userData.pane.material.opacity = 0.25 + 0.5 * k; d.position.x = [-1.5, 0, 1.5][i] + (fail ? 0.03 * Math.sin(t * 90) * k : 0); });
      const ck = sw.evLast('checkpoint', t), cu = ck ? smooth((t - ck.t0) / 0.5) * (t < (ck.t1 ?? 1e9) ? 1 : Math.exp(-(t - ck.t1) * 3)) : 0;
      Cc.ck.scale.setScalar(0.4 + 0.6 * cu); Cc.ck.material.color.set(C.cyan).multiplyScalar(0.2 + 2.2 * cu); Cc.ckh.material.opacity = 0.5 * cu;
      meterAt(Cc.met);
    }
    if (name === 'rl_grid') {
      const Gd = W.rlGrid, he = sw.evLast('heat', t), hu = he ? (t - he.t0) / Math.max(0.01, he.t1 - he.t0) : 0;
      const tint = new THREE.Color(), lo = new THREE.Color(C.purple), mid = new THREE.Color(C.cyan), hi = new THREE.Color(C.lime), base = new THREE.Color('#1b1840');
      for (const T of Gd.tiles) {
        if (R.isVaultCell(T.ix, T.iz)) { T.mat.color.set(C.gold).multiplyScalar(1.4); continue; }
        const d = (R.NX - 1 - T.ix) + T.iz, on = smooth(hu * 11 - d);
        const v = (R.vAt(T.ix, T.iz) - R.VMIN) / (R.VMAX - R.VMIN);
        tint.copy(lo).lerp(mid, Math.min(1, v * 2)).lerp(hi, Math.max(0, v * 2 - 1));
        T.mat.color.copy(base).lerp(tint, on * 0.9).multiplyScalar(1 + 0.25 * bp * on);
        if (T.ix === R.DOOR[0] && T.iz === R.DOOR[1]) T.mat.color.lerp(new THREE.Color(C.red), 0.35);
      }
      const hf = sw.evLast('hot', t); // one tile flashes under a hand (value of this state)
      if (hf && t < hf.t1) { const T = Gd.tiles.find((x) => x.ix === hf.cell[0] && x.iz === hf.cell[1]); if (T) T.mat.color.multiplyScalar(1.4 + 0.8 * Math.sin((t - hf.t0) * 9) ** 2); }
      Gd.nums.forEach(({ ix, iz, n }) => { const d = (R.NX - 1 - ix) + iz; n.material.opacity = 0.9 * smooth(hu * 11 - d - 1); });
      const pe = sw.evLast('policy', t), pu = pe ? (t - pe.t0) / Math.max(0.01, pe.t1 - pe.t0) : 0;
      Gd.arrows.forEach(({ ix, iz, a }) => { const d = ix + iz; a.material.opacity = 0.9 * smooth(pu * 10 - d) * (pe && pe.off && t > pe.off ? Math.exp(-(t - pe.off) * 3) : 1); });
      const hd = sw.evLast('hidden', t); Gd.hid.material.opacity = hd ? 0.9 * smooth((t - hd.t0) / 0.6) * (0.85 + 0.15 * Math.sin(t * 7)) : 0;
      const bk = sw.evLast('backup', t);
      Gd.bk.visible = !!(bk && t < bk.t1);
      if (Gd.bk.visible) { const a = V(...bk.from), b = V(...bk.to), m = a.clone().lerp(b, 0.5); Gd.bk.position.set(m.x, 0.05, m.z); Gd.bk.scale.setScalar(a.distanceTo(b) / 1.4); Gd.bk.rotation.set(0, Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2, 0); Gd.bk.material.color.set(C.blue).multiplyScalar(1.5 + 2 * Math.sin((t - bk.t0) * 6) ** 2); }
      Gd.pil.material.color.set(C.gold).multiplyScalar(1.4 + 0.6 * bp);
    }
    if (name === 'rl_roof') {
      const Rf = W.rlRoof; meterAt(Rf.met);
      Rf.coin.rotation.z = envT * 2; Rf.coin.position.y = 0.9 + 0.05 * Math.sin(envT * 3);
      const ve = sw.evLast('vault', t), vu = ve ? (t - ve.t0) / Math.max(0.01, ve.t1 - ve.t0) : 0;
      Rf.rings.forEach((m, i) => { const un = smooth(vu * 4 - i); m.rotation.z = envT * (0.2 + i * 0.15) * (i % 2 ? -1 : 1) + un * Math.PI * (i + 1); m.material.color.set(C.gold).multiplyScalar(0.9 + 0.5 * un + 0.2 * bp); });
      const op = smooth(vu * 2 - 1.2);
      Rf.halves.forEach((m, i) => { m.position.x = (i ? 1 : -1) * op * 2.4; });
      Rf.core.material.opacity = 0.22 * op; Rf.core.scale.setScalar(9 + 3 * bp);
      Rf.treasure.forEach(({ h, s }) => { h.material.opacity = op * 0.6 * (0.5 + 0.5 * Math.sin(envT * (1 + s[0] * 2) + s[1] * 9)); h.position.y += Math.sin(envT + s[0] * 9) * 0.002; });
    }
  }
  const ground = (set, x, z) => (set === 'rl_grid' ? stairH(x, z) : 0);
  return { update, ground };
}
