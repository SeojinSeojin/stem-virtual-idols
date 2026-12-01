// Semantic choreography engine.
//  * Routines: 8-count (or N-beat) keyframed dance phrases — arm hits on the beat, hand shapes,
//    torso/hip isolations and explicit footwork (feet planted between steps => no sliding).
//  * Locomotion moves: walk / backwalk / goto (wander) / leap (overshoot) / spin / slide (ride
//    the loss surface along the real gradient-descent path) / stumble.
//  * Ground can be the flat stage or the 3D loss terrain (feet + root follow its height).
import * as THREE from 'three';
import { FootPlan } from './character.js';

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const sstep = (a, b, x) => smooth((x - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const M = (v) => [-v[0], v[1], v[2]]; // mirror left-hand vector to right

// ---------------- vocabulary ----------------
const A = {
  DOWN: [0.15, -0.95, 0.05], HIP: [0.36, -0.52, -0.06], CHEST: [-0.32, -0.38, 0.48], FWD: [0.06, -0.08, 0.97],
  FWDLOW: [0.12, -0.5, 0.82], UP: [0.12, 0.96, 0.1], SIDE: [0.96, 0.02, 0.12], SIDEUP: [0.66, 0.7, 0.12],
  SIDEDN: [0.72, -0.6, 0.18], FACE: [-0.28, 0.08, 0.52], PUSHDN: [0.12, -0.62, 0.62], BACK: [0.3, -0.72, -0.52],
  OVER: [0.02, 0.92, 0.36], CROSS: [-0.5, -0.32, 0.58], TEMPLE: [-0.12, 0.22, 0.42], CHIN: [-0.28, -0.12, 0.5],
  BACKUP: [0.25, 0.35, -0.85], CLAP: [-0.3, -0.25, 0.62], HIGHFWD: [0.1, 0.6, 0.78],
};
const POLE = { out: [0.8, -0.2, -0.6], down: [0.3, -0.9, -0.2], back: [0.4, -0.3, -0.9], up: [0.5, 0.5, -0.6], fwd: [0.4, -0.5, 0.6] };
export const HS = { // finger curls [thumb, index, middle, ring, little]
  relax: [0.25, 0.25, 0.32, 0.38, 0.45], open: [0.0, 0.02, 0.02, 0.04, 0.06], fist: [0.8, 1, 1, 1, 1],
  point: [0.7, 0, 1, 1, 1], peace: [0.75, 0, 0, 1, 1], soft: [0.15, 0.12, 0.18, 0.24, 0.3], claw: [0.3, 0.55, 0.55, 0.55, 0.55],
};
// key helper: k(beat, {l, r, lp, rp, ls, rs, sp, ch, hd, hy, hr, hx, e})
const k = (b, o) => ({ b, ...o });

// ---------------- routines ----------------
// steps: [beat, foot, [x(left+), z(fwd+)] relative to routine home, lift]; travel: home shift per cycle
const st = 0.11; // nominal half stance, scaled per idol at runtime
export const ROUTINES = {
  groove8: {
    n: 8, travel: [0, 0],
    steps: [[0, 'R', [-0.38, 0]], [1, 'L', [-0.14, 0]], [2, 'L', [0.38, 0]], [3, 'R', [0.14, 0]], [4, 'R', [-0.12, 0.26]], [5, 'L', [0.12, 0.26]], [6, 'R', [-0.12, 0]], [7, 'L', [0.12, 0]]],
    keys: [
      k(0, { l: A.HIP, r: M(A.SIDE), ls: 'relax', rs: 'point', lp: POLE.out, ch: [0, -0.15, -0.06], hd: [0, -0.25, 0.08], hx: -0.04 }),
      k(1, { l: A.CLAP, r: M(A.CLAP), ls: 'open', rs: 'open', ch: [0.08, 0, 0], hd: [0.1, 0, 0], hy: -0.05 }),
      k(2, { l: A.SIDE, r: M(A.HIP), ls: 'point', rs: 'relax', rp: M(POLE.out), ch: [0, 0.15, 0.06], hd: [0, 0.25, -0.08], hx: 0.04 }),
      k(3, { l: A.CLAP, r: M(A.CLAP), ls: 'open', rs: 'open', ch: [0.08, 0, 0], hd: [0.1, 0, 0], hy: -0.05 }),
      k(4, { l: A.FWDLOW, r: M(A.FWDLOW), ls: 'soft', rs: 'soft', ch: [0.12, 0, 0], sp: [0.08, 0, 0], hy: -0.06 }),
      k(5, { l: A.SIDEUP, r: M(A.SIDEUP), ls: 'open', rs: 'open', ch: [-0.12, 0, 0], hd: [-0.15, 0, 0] }),
      k(6, { l: A.CROSS, r: M(A.CROSS), ls: 'fist', rs: 'fist', ch: [0.1, 0, 0], hy: -0.08 }),
      k(7, { l: A.HIP, r: M(A.HIP), ls: 'relax', rs: 'relax', lp: POLE.out, rp: M(POLE.out), hr: [0, 0, 0.1], hd: [0, 0.1, 0.18], hx: 0.05 }),
    ],
  },
  // SIGNATURE: "Back, back, backpropagation" — pull the error back twice, sweep it overhead to the past,
  // point back at the earlier layers, body-roll, reset.
  backprop8: {
    n: 8, travel: [0, -0.72],
    steps: [[0, 'R', [-0.13, -0.36], 0.1], [1, 'L', [0.13, -0.72], 0.1], [2, 'R', [-0.2, -0.72], 0.05], [4, 'R', [-0.3, -0.62], 0.05], [6, 'R', [-0.13, -0.72], 0.04]],
    keys: [
      k(-0.5, { l: A.FWD, r: M(A.FWD), ls: 'open', rs: 'open', ch: [0.12, 0, 0] }),
      k(0, { l: A.BACK, r: M(A.BACK), ls: 'fist', rs: 'fist', ch: [-0.14, 0, 0], sp: [-0.06, 0, 0], hd: [-0.1, 0, 0], hy: -0.06 }),
      k(0.5, { l: A.FWD, r: M(A.FWD), ls: 'open', rs: 'open', ch: [0.1, 0, 0], e: 'flow' }),
      k(1, { l: A.BACK, r: M(A.BACK), ls: 'fist', rs: 'fist', ch: [-0.14, 0, 0], sp: [-0.06, 0, 0], hd: [-0.1, 0, 0], hy: -0.06 }),
      k(2, { l: A.DOWN, r: M(A.HIGHFWD), ls: 'relax', rs: 'open', ch: [0, -0.1, 0], hd: [-0.1, -0.1, 0] }),
      k(3, { l: A.SIDEDN, r: M(A.OVER), ls: 'open', rs: 'open', ch: [-0.18, -0.2, 0.05], sp: [-0.1, 0, 0], hd: [-0.35, -0.15, 0], e: 'flow' }),
      k(4, { l: A.BACK, r: M(A.BACKUP), ls: 'point', rs: 'point', lp: POLE.back, rp: M(POLE.up), ch: [-0.08, -0.4, 0], sp: [0, -0.15, 0], hd: [0, -0.6, 0.1], hx: 0.04 }),
      k(5, { l: A.DOWN, r: M(A.DOWN), ls: 'relax', rs: 'relax', ch: [0.22, 0, 0], sp: [0.16, 0, 0], hd: [0.2, 0, 0], hy: -0.1 }),
      k(6, { l: A.CHEST, r: M(A.CHEST), ls: 'fist', rs: 'fist', ch: [-0.12, 0, 0], sp: [-0.05, 0, 0], hd: [-0.08, 0, 0] }),
      k(7, { l: A.FWD, r: M(A.FWD), ls: 'open', rs: 'open', ch: [0.12, 0, 0], hd: [0.05, 0, 0], hy: -0.04 }),
    ],
  },
  // "Down, down, gradient descent" on stage: stair-step squats, palms push the loss down, draw the slope
  descend8: {
    n: 8, travel: [0, 0],
    steps: [[0, 'R', [-0.26, 0]], [4, 'R', [-0.12, 0]], [6, 'L', [0.2, 0.15]], [7, 'L', [0.12, 0]]],
    keys: [
      k(0, { l: A.SIDEDN, r: M(A.PUSHDN), ls: 'open', rs: 'open', hy: -0.12, sp: [0.12, 0, 0], hd: [0.18, 0, 0] }),
      k(1, { l: A.PUSHDN, r: M(A.PUSHDN), ls: 'open', rs: 'open', hy: -0.24, sp: [0.2, 0, 0], hd: [0.25, 0, 0] }),
      k(2, { l: A.SIDEUP, r: M(A.CHEST), ls: 'open', rs: 'point', hy: -0.16, ch: [0, 0.2, 0.1], hd: [-0.1, 0.3, 0] }),
      k(3, { l: A.DOWN, r: M(A.SIDEDN), ls: 'relax', rs: 'point', hy: -0.2, ch: [0.1, -0.2, -0.1], hd: [0.2, -0.3, 0], e: 'flow' }),
      k(4, { l: A.HIP, r: M(A.HIP), ls: 'relax', rs: 'relax', hy: -0.05, ch: [0, 0, 0] }),
      k(5, { l: A.FWDLOW, r: M(A.FWDLOW), ls: 'soft', rs: 'soft', hy: -0.08, ch: [0.15, 0, 0] }),
      k(6, { l: A.SIDEUP, r: M(A.SIDEUP), ls: 'open', rs: 'open', hy: 0, ch: [-0.14, 0, 0], hd: [-0.18, 0, 0], e: 'flow' }),
      k(7, { l: A.CLAP, r: M(A.CLAP), ls: 'open', rs: 'open', hy: -0.05 }),
    ],
  },
  rap8: {
    n: 8, travel: [0, 0],
    steps: [[0, 'R', [-0.3, 0.1]], [2, 'L', [0.3, 0.1]], [4, 'R', [-0.14, 0]], [6, 'L', [0.14, 0]]],
    keys: [
      k(0, { l: A.HIP, r: M(A.FWD), ls: 'relax', rs: 'point', lp: POLE.out, ch: [0.06, -0.15, 0], hd: [0.05, -0.1, 0], hy: -0.06 }),
      k(1, { l: A.CHIN, r: M(A.FACE), ls: 'fist', rs: 'peace', ch: [0, 0.1, 0], hd: [0, 0.1, -0.12] }),
      k(2, { l: A.CROSS, r: M(A.SIDEDN), ls: 'open', rs: 'open', ch: [0.08, 0.2, 0], hy: -0.08 }),
      k(3, { l: A.DOWN, r: M(A.UP), ls: 'relax', rs: 'fist', ch: [-0.1, 0, 0], hd: [-0.12, 0, 0] }),
      k(4, { l: A.CROSS, r: M(A.CROSS), ls: 'fist', rs: 'fist', ch: [0.12, 0, 0], hy: -0.1 }),
      k(5, { l: A.SIDE, r: M(A.SIDE), ls: 'open', rs: 'open', ch: [-0.1, 0, 0], hd: [-0.08, 0, 0] }),
      k(6, { l: A.HIP, r: M(A.TEMPLE), ls: 'relax', rs: 'point', lp: POLE.out, ch: [0, -0.1, 0], hd: [0.05, -0.2, 0.15] }),
      k(7, { l: A.SIDEDN, r: M(A.SIDEDN), ls: 'open', rs: 'open', ch: [0, 0, 0], hd: [0, 0, -0.1], hy: -0.06 }),
    ],
  },
  // sequential arm wave (dir +1: left->right, -1: right->left) with body roll
  wave8: {
    n: 4, travel: [0, 0], flow: true,
    steps: [[0, 'R', [-0.2, 0]], [2, 'L', [0.2, 0]]],
    keys: [
      k(0, { l: [0.9, 0.38, 0.25], r: M([0.85, -0.25, 0.25]), ls: 'soft', rs: 'soft', lp: POLE.down, rp: M(POLE.down), ch: [0, 0, -0.1], hd: [0, 0, -0.08], hx: 0.04 }),
      k(1, { l: [0.9, -0.1, 0.25], r: M([0.9, 0.1, 0.25]), ls: 'soft', rs: 'soft', lp: POLE.down, rp: M(POLE.down), ch: [0.08, 0, 0] }),
      k(2, { l: [0.85, -0.25, 0.25], r: M([0.9, 0.38, 0.25]), ls: 'soft', rs: 'soft', lp: POLE.down, rp: M(POLE.down), ch: [0, 0, 0.1], hd: [0, 0, 0.08], hx: -0.04 }),
      k(3, { l: [0.9, 0.1, 0.25], r: M([0.9, -0.1, 0.25]), ls: 'soft', rs: 'soft', lp: POLE.down, rp: M(POLE.down), ch: [-0.08, 0, 0] }),
    ],
  },
  victory4: {
    n: 4, travel: [0, 0],
    steps: [[0, 'R', [-0.25, 0]], [2, 'L', [0.25, 0]]],
    keys: [
      k(0, { l: A.SIDEUP, r: M(A.UP), ls: 'open', rs: 'peace', ch: [-0.12, 0.1, 0], hd: [-0.15, 0.1, 0.1], hy: -0.05 }),
      k(1, { l: A.SIDEUP, r: M(A.SIDEUP), ls: 'open', rs: 'open', ch: [-0.15, 0, 0], hd: [-0.18, 0, 0] }),
      k(2, { l: A.UP, r: M(A.SIDEUP), ls: 'peace', rs: 'open', ch: [-0.12, -0.1, 0], hd: [-0.15, -0.1, -0.1], hy: -0.05 }),
      k(3, { l: A.CLAP, r: M(A.CLAP), ls: 'open', rs: 'open', ch: [0.08, 0, 0], hy: -0.08 }),
    ],
  },
  sway8: {
    n: 8, travel: [0, 0], flow: true,
    steps: [[0, 'R', [-0.2, 0]], [4, 'L', [0.2, 0]]],
    keys: [
      k(0, { l: [0.45, -0.62, 0.38], r: M([0.45, -0.78, 0.3]), ls: 'soft', rs: 'soft', ch: [0, 0.08, -0.05], hd: [0.08, 0.2, -0.12], hx: -0.03 }),
      k(2, { l: A.CHEST, r: M([0.55, -0.4, 0.5]), ls: 'soft', rs: 'open', ch: [0.04, 0.12, 0], hd: [0.12, 0.15, -0.05] }),
      k(4, { l: [0.45, -0.78, 0.3], r: M([0.45, -0.62, 0.38]), ls: 'soft', rs: 'soft', ch: [0, -0.08, 0.05], hd: [0.08, -0.2, 0.12], hx: 0.03 }),
      k(6, { l: [0.35, 0.2, 0.75], r: M(A.CHEST), ls: 'open', rs: 'soft', ch: [-0.08, -0.12, 0], hd: [-0.15, -0.1, 0.05] }),
    ],
  },
  sing4: {
    n: 4, travel: [0, 0], flow: true,
    steps: [[0, 'R', [-0.16, 0.04]], [2, 'L', [0.16, 0.04]]],
    keys: [
      k(0, { l: A.CHEST, r: M([0.35, -0.2, 0.8]), ls: 'soft', rs: 'open', rp: M(POLE.down), hd: [0.04, 0.12, 0.1] }),
      k(2, { l: [0.4, -0.15, 0.8], r: M(A.CHEST), ls: 'open', rs: 'soft', lp: POLE.down, hd: [0.04, -0.12, -0.1] }),
    ],
  },
};

// ---------------- engine ----------------
export class Choreo {
  constructor(idol, segs, beats, start, grounds = {}) {
    this.idol = idol; this.segs = segs; this.beats = beats; this.grounds = grounds;
    this.beatLen = (beats[beats.length - 1] - beats[0]) / (beats.length - 1);
    this.stS = idol.stance / st; // stance scale for this body
    this.plan = new FootPlan(idol, start.pos, start.yaw);
    this.buildPlan();
  }
  beatsIn(t0, t1) { return this.beats.filter((b) => b >= t0 - 1e-3 && b < t1 - 1e-3); }
  beatF(t) {
    const B = this.beats;
    if (t <= B[0]) return (t - B[0]) / this.beatLen;
    let lo = 0, hi = B.length - 1;
    if (t >= B[hi]) return hi + (t - B[hi]) / this.beatLen;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (B[m] <= t) lo = m; else hi = m; }
    return lo + (t - B[lo]) / (B[hi] - B[lo]);
  }
  timeOfBeat(bf) {
    const B = this.beats, i = Math.floor(bf);
    if (i < 0) return B[0] + bf * this.beatLen;
    if (i >= B.length - 1) return B[B.length - 1] + (bf - (B.length - 1)) * this.beatLen;
    return B[i] + (bf - i) * (B[i + 1] - B[i]);
  }
  ground(seg, x, z) { const g = seg && seg.ground && this.grounds[seg.ground]; return g ? g(x, z) : 0; }

  buildPlan() {
    const P = this.plan, bl = this.beatLen, stc = this.idol.stance;
    for (const s of this.segs) {
      if (s.at) {
        const yaw = s.yaw ?? P.cur.yaw, l = P.left(yaw);
        P.step(s.t0 - 0.002, 0.001, 'L', [s.at[0] + l[0] * stc, s.at[1] + l[1] * stc], 0);
        P.step(s.t0 - 0.002, 0.001, 'R', [s.at[0] - l[0] * stc, s.at[1] - l[1] * stc], 0);
        P.setYaw(s.t0 - 0.002, yaw, true);
        P.cur.pos = s.at.slice();
      } else if (s.yaw !== undefined && Math.abs(s.yaw - P.cur.yaw) > 1e-3 && s.move !== 'spin') {
        P.setYaw(s.t0 + 0.25, s.yaw);
        P.settle(s.t0, Math.min(bl, 0.5), P.cur.pos, s.yaw);
      }
      const yaw = P.cur.yaw, fw = P.fwd(yaw), lf = P.left(yaw);
      const W = (x, z, base = P.cur.pos) => [base[0] + lf[0] * x + fw[0] * z, base[1] + lf[1] * x + fw[1] * z];
      const bts = this.beatsIn(s.t0, s.t1);
      const sw = bl * 0.5;
      const R = ROUTINES[s.move];
      if (R) {
        // routine footwork relative to a travelling home; cycle anchored at segment start beat
        const b0 = this.beatF(s.t0 + 1e-3), bStart = Math.round(b0 + (s.phase || 0));
        let home = P.cur.pos.slice();
        const nCyc = Math.ceil((this.beatF(s.t1) - bStart) / R.n) + 1;
        for (let c = 0; c < nCyc; c++) {
          for (const [bb, foot, off, lift] of R.steps) {
            const tb = this.timeOfBeat(bStart + c * R.n + bb + (s.delay || 0));
            if (tb < s.t0 - 0.05 || tb + sw * 0.5 > s.t1) continue;
            const sgn = foot === 'L' ? 1 : -1;
            const x = off[0] * this.stS * (s.scale || 1) + (Math.abs(off[0]) < 0.2 ? 0 : 0) , z = off[1] * (s.scale || 1);
            const xx = Math.sign(off[0]) === sgn || off[0] === 0 ? x : x; // offsets already side-specific
            P.step(tb - sw * 0.55, sw * 0.9, foot, W(xx, z, home), lift ?? 0.06);
          }
          home = W(R.travel[0], R.travel[1] * (s.scale || 1), home);
          P.cur.pos = home.slice();
        }
        // where the routine ends: center between feet
        P.cur.pos = [(P.cur.L[0] + P.cur.R[0]) / 2, (P.cur.L[1] + P.cur.R[1]) / 2];
      } else if (s.move === 'walk' || s.move === 'backwalk' || s.move === 'tiptoe') {
        const dir = s.move === 'backwalk' ? -1 : 1;
        const stride = (s.stride || (s.move === 'tiptoe' ? 0.09 : 0.34)) * dir;
        bts.forEach((b, i) => {
          if (i % (s.every || 1) || b + sw > s.t1) return;
          const side = P.cur.next, sgn = side === 'L' ? 1 : -1;
          const c = [P.cur.pos[0] + fw[0] * stride, P.cur.pos[1] + fw[1] * stride];
          P.cur.pos = c;
          P.step(b - sw * 0.5, sw, side, [c[0] + fw[0] * stride * 0.5 + lf[0] * stc * sgn, c[1] + fw[1] * stride * 0.5 + lf[1] * stc * sgn], s.move === 'tiptoe' ? 0.03 : 0.08);
          P.cur.next = side === 'L' ? 'R' : 'L';
        });
      } else if (s.move === 'leap') {
        // big two-footed jumps every 2 beats (overshooting)
        const d = s.stride || 0.9;
        bts.forEach((b, i) => {
          if (i % 2 || b + bl * 1.2 > s.t1) return;
          const c = [P.cur.pos[0] + fw[0] * d * (s.zig ? 0.6 : 1) + lf[0] * (s.zig ? (i % 4 ? -0.5 : 0.5) : 0), P.cur.pos[1] + fw[1] * d * (s.zig ? 0.6 : 1) + lf[1] * (s.zig ? (i % 4 ? -0.5 : 0.5) : 0)];
          P.cur.pos = c;
          P.step(b - bl * 0.15, bl * 0.85, 'L', [c[0] + lf[0] * stc * 1.3, c[1] + lf[1] * stc * 1.3], 0.38);
          P.step(b - bl * 0.13, bl * 0.85, 'R', [c[0] - lf[0] * stc * 1.3, c[1] - lf[1] * stc * 1.3], 0.38);
        });
      } else if (s.move === 'goto') {
        // wander along waypoints, a step per beat
        const pts = Array.isArray(s.to[0]) ? s.to : [s.to];
        let bi = 0;
        for (const to of pts) {
          const dx = to[0] - P.cur.pos[0], dz = to[1] - P.cur.pos[1], dist = Math.hypot(dx, dz);
          const n = Math.max(1, Math.ceil(dist / (s.stride || 0.42)));
          const hd = Math.atan2(dx, dz);
          if (s.face !== false && dist > 0.3) P.setYaw(bts[bi] ?? s.t0, hd);
          const fw2 = P.fwd(hd), lf2 = P.left(hd);
          for (let i = 0; i < n && bi < bts.length; i++, bi++) {
            const side = P.cur.next, sgn = side === 'L' ? 1 : -1;
            const c = [P.cur.pos[0] + dx / n, P.cur.pos[1] + dz / n];
            P.cur.pos = c;
            const ff = s.face === false ? lf : lf2;
            P.step(bts[bi] - sw * 0.5, sw, side, [c[0] + ff[0] * stc * sgn, c[1] + ff[1] * stc * sgn], 0.08);
            P.cur.next = side === 'L' ? 'R' : 'L';
          }
        }
        const endYaw = s.endYaw ?? P.cur.yaw;
        if (bts[bi]) { P.setYaw(bts[bi], endYaw); P.settle(bts[bi] - sw * 0.4, sw, P.cur.pos, endYaw); }
      } else if (s.move === 'stumble') {
        const b = bts[0] ?? s.t0;
        const c = [P.cur.pos[0] - fw[0] * 0.45, P.cur.pos[1] - fw[1] * 0.45];
        P.step(b - 0.05, 0.22, 'R', [c[0] - lf[0] * stc * 1.2, c[1] - lf[1] * stc * 1.2], 0.1);
        P.step(b + 0.15, 0.25, 'L', [c[0] + lf[0] * stc * 1.2, c[1] + lf[1] * stc * 1.2], 0.08);
        P.cur.pos = c;
      } else if (s.move === 'slide' && this.grounds.__slide) {
        // feet computed procedurally in lower(); afterwards stand at the end of the ride
        const e = this.grounds.__slide(s.k1, s.lane || 0), e2 = this.grounds.__slide(s.k1 - 0.3, s.lane || 0);
        const yawE = s.endYaw ?? 0, l = P.left(yawE);
        P.step(s.t1 - 0.002, 0.001, 'L', [e[0] + l[0] * stc, e[1] + l[1] * stc], 0);
        P.step(s.t1 - 0.002, 0.001, 'R', [e[0] - l[0] * stc, e[1] - l[1] * stc], 0);
        P.setYaw(s.t1 - 0.002, yawE, true);
        P.cur.pos = e.slice();
      } else if (s.move === 'spin') {
      } else if (bts.length) {
        const fL = P.cur.L, fR = P.cur.R;
        const c = [(fL[0] + fR[0]) / 2, (fL[1] + fR[1]) / 2];
        const wantL = [c[0] + lf[0] * stc, c[1] + lf[1] * stc];
        if (Math.hypot(wantL[0] - fL[0], wantL[1] - fL[1]) > 0.05) P.settle(s.t0, Math.min(0.45, bl), c, yaw);
        else P.cur.pos = c;
      }
    }
  }

  segAt(t) {
    let i = this.segs.findIndex((s) => t >= s.t0 && t < s.t1);
    if (i < 0) i = t < this.segs[0].t0 ? 0 : this.segs.length - 1;
    return i;
  }

  lower(t, seg) {
    const P = this.plan, stc = this.idol.stance;
    if (seg && seg.move === 'slide' && this.grounds.__slide) {
      this.slidePath = this.grounds.__slide;
      // ride the loss surface: continuous position along the GD path, snowboard stance
      const ul = Math.min(1, Math.max(0, (t - seg.t0) / (seg.t1 - seg.t0)));
      const u = smooth(ul) * 0.5 + 0.5 * ul;
      const kf = lerp(seg.k0, seg.k1, u);
      const p = this.slidePath(kf, seg.lane || 0), p2 = this.slidePath(kf + 0.25, seg.lane || 0);
      const hd = Math.atan2(p2[0] - p[0], p2[1] - p[1]);
      const yaw = hd - Math.PI / 2 + (seg.flip ? Math.PI : 0);
      const lf = P.left(yaw), w = stc * 1.9;
      const fL = [p[0] + lf[0] * w, p[1] + lf[1] * w], fR = [p[0] - lf[0] * w, p[1] - lf[1] * w];
      const gL = this.ground(seg, ...fL), gR = this.ground(seg, ...fR);
      return { root: p, rootY: Math.min(gL, gR), yaw, hipX: 0, drop: 0.06, swingL: -1, swingR: -1, slide: true,
        feet: { L: [fL[0], gL, fL[1], 0, 0], R: [fR[0], gR, fR[1], 0, 0] } };
    }
    const fl = P.footAt('L', t), fr = P.footAt('R', t);
    let yaw = P.yawAt(t);
    if (seg && seg.move === 'spin') {
      const u = smooth((t - seg.t0) / (seg.t1 - seg.t0));
      yaw = (seg.yaw ?? yaw) + TAU * (seg.turns || 1) * u;
    }
    let root = [(fl.pos[0] + fr.pos[0]) / 2, (fl.pos[1] + fr.pos[1]) / 2];
    let feetL = fl.pos, feetR = fr.pos;
    let liftL = fl.lift, liftR = fr.lift;
    if (seg && seg.move === 'spin') {
      const lf = P.left(yaw);
      feetL = [root[0] + lf[0] * stc, root[1] + lf[1] * stc]; feetR = [root[0] - lf[0] * stc, root[1] - lf[1] * stc];
      liftR = 0.1 * Math.sin(Math.PI * Math.min(1, (t - seg.t0) / (seg.t1 - seg.t0)));
    }
    let hipX = 0;
    if (fl.swing >= 0 && fr.swing < 0) hipX = -Math.sin(fl.swing * Math.PI) * 0.04;
    if (fr.swing >= 0 && fl.swing < 0) hipX = Math.sin(fr.swing * Math.PI) * 0.04;
    const air = fl.swing >= 0 && fr.swing >= 0 ? Math.min(fl.lift, fr.lift) : 0; // both feet up => jump
    const spread = Math.hypot(feetL[0] - feetR[0], feetL[1] - feetR[1]);
    const drop = Math.max(0, spread - stc * 2.2) * 0.25;
    const gL = this.ground(seg, ...feetL), gR = this.ground(seg, ...feetR);
    return {
      root, rootY: (gL + gR) / 2 + air * 0.85, yaw, hipX, drop, swingL: fl.swing, swingR: fr.swing,
      feet: { L: [feetL[0], gL + liftL, feetL[1], fl.pitch, 0], R: [feetR[0], gR + liftR, feetR[1], fr.pitch, 0] },
    };
  }

  pose(t, ctx) {
    const i = this.segAt(t);
    const s = this.segs[i];
    const low = this.lower(t, s);
    const c = { ...ctx, t, lt: t - s.t0, b: this.beatF(t), seg: s, low, idol: this.idol };
    c.lb = c.b - this.beatF(s.t0);
    c.ph = c.b - Math.floor(c.b);
    let up = evalMove(s, c, this);
    const blendT = s.move === 'freeze' || s.move === 'stumble' ? 0.12 : 0.25;
    if (i > 0 && c.lt < blendT) {
      const p = this.segs[i - 1];
      const prev = evalMove(p, { ...c, seg: p, lt: t - p.t0, lb: c.b - this.beatF(p.t0) }, this);
      up = blendPose(prev, up, smooth(c.lt / blendT));
    }
    return { ...up, root: low.root, rootY: low.rootY, yaw: low.yaw, feet: low.feet,
      hipY: (up.hipY || 0) - 0.04 - low.drop, hipX: low.hipX + (up.hipX || 0) };
  }
}

function evalMove(s, c, ch) {
  const R = ROUTINES[s.move];
  const base = R ? routinePose(R, s, c, ch) : (MOVES[s.move] || MOVES.idle)(c);
  if (s.expr) base.expr = { ...base.expr, ...s.expr };
  return base;
}

const DEF = {
  hl: [0.15, -0.95, 0.05], hr: [-0.15, -0.95, 0.05], pl: [0.6, -0.3, -0.7], pr: [-0.6, -0.3, -0.7],
  spine: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], hipRot: [0, 0, 0], hipY: 0, hipX: 0,
  hsL: HS.relax, hsR: HS.relax, wrist: 0.1, expr: {},
};
function P(o) { return { ...DEF, ...o }; }
export function blendPose(a, b, u) {
  const o = {};
  for (const key of Object.keys(DEF)) {
    const va = a[key] ?? DEF[key], vb = b[key] ?? DEF[key];
    if (Array.isArray(va)) o[key] = va.map((x, i) => lerp(x, vb[i], u));
    else if (typeof va === 'number') o[key] = lerp(va, vb, u);
    else {
      o[key] = {};
      for (const e of new Set([...Object.keys(va), ...Object.keys(vb)])) o[key][e] = lerp(va[e] || 0, vb[e] || 0, u);
    }
  }
  return o;
}
const pulse = (ph) => Math.pow(0.5 + 0.5 * Math.cos(TAU * ph), 2);

// groove layer added on top of every dance: knee bounce on the beat, hip sway, head nod
function groove(c, amt = 1) {
  const d = pulse(c.ph) * amt * (0.6 + 0.6 * (c.E ?? 0.6));
  const side = Math.sin(Math.PI * c.b);
  return { hipY: -0.045 * d, hipRot: [0, 0.08 * side * amt, 0.06 * side * amt], spine: [0.03 * d, 0, -0.04 * side * amt], chest: [0.03 * d, -0.05 * side * amt, -0.03 * side * amt], neck: [0.06 * d, 0, 0], head: [0.05 * d, 0.04 * side * amt, 0.05 * side * amt] };
}
function addG(p, g) {
  return { ...p, hipY: (p.hipY || 0) + g.hipY, hipRot: p.hipRot.map((v, i) => v + g.hipRot[i]), spine: p.spine.map((v, i) => v + g.spine[i]), chest: p.chest.map((v, i) => v + g.chest[i]), neck: p.neck.map((v, i) => v + g.neck[i]), head: p.head.map((v, i) => v + g.head[i]) };
}

function routinePose(R, s, c, ch) {
  const n = R.n;
  const b0 = Math.round(ch.beatF(s.t0 + 1e-3) + (s.phase || 0));
  let lb = c.b - b0 - (s.delay || 0);
  lb = ((lb % n) + n) % n;
  const keys = R.keys;
  // find bracketing keys (cyclic)
  let ia = keys.length - 1;
  for (let i = 0; i < keys.length; i++) if (((keys[i].b % n) + n) % n <= lb) ia = i;
  const ka = keys[ia], kb = keys[(ia + 1) % keys.length];
  const ba = ((ka.b % n) + n) % n;
  let bb = ((kb.b % n) + n) % n;
  if (bb <= ba) bb += n;
  let x = lb; if (x < ba) x += n;
  const u = (x - ba) / (bb - ba);
  const flow = kb.e === 'flow' || R.flow || s.flow;
  const e = flow ? smooth(u) : sstep(0.3, 1.0, u); // hit on the beat, hold, then move into the next hit
  const amp = s.amp ?? 1;
  const g = (o, key, d) => o[key] ?? d;
  const v3 = (key, d) => { const a = g(ka, key, d), b = g(kb, key, d); return a.map((q, i) => lerp(q, b[i], e)); };
  const hs = (key) => { const a = HS[g(ka, key, 'relax')], b = HS[g(kb, key, 'relax')]; return a.map((q, i) => lerp(q, b[i], e)); };
  const dirL = s.mirror ? 'r' : 'l', dirR = s.mirror ? 'l' : 'r';
  let hl = v3(dirL, A.DOWN), hr = v3(dirR, M(A.DOWN));
  if (s.mirror) { hl = M(hl); hr = M(hr); }
  const scaleArm = (v, d) => v.map((q, i) => lerp(d[i], q, amp));
  const sg = s.mirror ? -1 : 1;
  const rot = (key) => { const v = v3(key, [0, 0, 0]).map((q) => q * amp); return [v[0], v[1] * sg, v[2] * sg]; };
  const p = P({
    hl: scaleArm(hl, A.DOWN), hr: scaleArm(hr, M(A.DOWN)),
    pl: s.mirror ? M(v3('rp', M(POLE.out))) : v3('lp', [0.6, -0.3, -0.7]), pr: s.mirror ? M(v3('lp', POLE.out)) : v3('rp', [-0.6, -0.3, -0.7]),
    hsL: s.mirror ? hs('rs') : hs('ls'), hsR: s.mirror ? hs('ls') : hs('rs'),
    spine: rot('sp'), chest: rot('ch'), head: rot('hd'), hipRot: rot('hr'),
    hipY: lerp(g(ka, 'hy', 0), g(kb, 'hy', 0), e) * amp, hipX: lerp(g(ka, 'hx', 0), g(kb, 'hx', 0), e) * amp * sg,
    expr: s.expr || { happy: 0.45 },
  });
  return addG(p, groove(c, s.groove ?? 0.8));
}

function dirTo(c, target, side) {
  const idol = c.idol;
  const sh = idol.b(side === 'L' ? 'leftUpperArm' : 'rightUpperArm').getWorldPosition(new THREE.Vector3());
  const d = target.clone().sub(sh);
  d.applyQuaternion(idol.root.quaternion.clone().invert()).normalize().multiplyScalar(0.97);
  return [d.x, d.y, d.z];
}
function walkArms(c, amt = 1) {
  const sw = (c.low.swingR >= 0 ? Math.sin(c.low.swingR * Math.PI) : 0) - (c.low.swingL >= 0 ? Math.sin(c.low.swingL * Math.PI) : 0);
  return { hl: [0.18, -0.9, 0.08 + 0.42 * sw * amt], hr: [-0.18, -0.9, 0.08 - 0.42 * sw * amt], hsL: HS.soft, hsR: HS.soft };
}

export const MOVES = {
  // "whoa!" — losing balance while stepping back: scrambling windmill arms, torso tips back, wide eyes
  wobble: (c) => {
    const d = c.seg.t1 - c.seg.t0, u = Math.min(1, c.lt / d);
    const env = Math.sin(Math.PI * Math.min(1, u * 1.15));
    const f = c.lt * 15;
    const a = Math.sin(f), b = Math.sin(f + 1.9);
    return P({ hl: [0.55, 0.15 + 0.55 * a * env, 0.35 + 0.3 * b * env], hr: [-0.55, 0.15 + 0.55 * b * env, 0.35 + 0.3 * a * env], pl: POLE.down, pr: M(POLE.down),
      hsL: HS.open, hsR: HS.open, spine: [-0.22 * env, 0, 0.1 * a * env], chest: [-0.12 * env, 0.12 * b * env, 0], head: [-0.15 * env, 0.1 * a * env, 0.12 * env],
      hipY: -0.05 * env, hipX: 0.03 * b * env, expr: { surprised: 0.9 * env + 0.1, oh: 0.55 * env } });
  },
  // teacher beside the board: landscape board is on screen-right (= char-left when facing camera),
  // portrait board is above. Alternates pointing and presenting every 2 beats.
  teach: (c) => {
    const k2 = Math.floor(c.lb / 2) % 3, u = sstep(0.3, 1, (c.lb / 2) % 1);
    const port = c.portrait;
    const point = port ? [0.3, 0.9, 0.35] : [0.82, 0.32, 0.45];
    const present = port ? [0.55, 0.6, 0.55] : [0.86, -0.05, 0.45];
    const hl = k2 === 1 ? present : point;
    const hr = k2 === 2 ? [-0.3, -0.25, 0.7] : A.CHEST.map((v, i) => (i === 0 ? -v * -1 : v)).map((v, i) => (i === 0 ? -0.1 : v));
    return addG(P({ hl, hr, hsL: k2 === 1 ? HS.open : HS.point, hsR: k2 === 2 ? HS.open : HS.soft, pl: POLE.down, pr: M(POLE.down),
      chest: [0, port ? 0.05 : 0.22, 0], head: [port ? -0.25 : -0.02, k2 === 0 ? (port ? 0.05 : 0.45) : 0.08, 0.05], expr: c.seg.expr || { happy: 0.35 } }), groove(c, 0.35));
  },
  idle: (c) => addG(P({ head: [0, 0.05 * Math.sin(c.t * 0.6), 0.03] }), groove(c, 0.3)),
  walk: (c) => addG(P({ ...walkArms(c, 1.1), chest: [0.04, 0, 0], expr: { happy: 0.3 } }), groove(c, 0.5)),
  backwalk: (c) => addG(P({ ...walkArms(c, 0.7), spine: [-0.06, 0, 0], expr: {} }), groove(c, 0.4)),
  tiptoe: (c) => addG(P({ hl: [0.3, -0.55, 0.45], hr: [-0.3, -0.55, 0.45], hsL: HS.claw, hsR: HS.claw, spine: [0.12, 0, 0], head: [0.15, 0.15 * Math.sin(c.t * 2), 0], expr: { sad: 0.35 } }), groove(c, 0.2)),
  goto: (c) => addG(P({ ...walkArms(c, 1.0), expr: c.seg.expr || { happy: 0.3 } }), groove(c, 0.4)),
  leap: (c) => {
    const air = c.low.swingL >= 0 && c.low.swingR >= 0 ? Math.sin(c.low.swingL * Math.PI) : 0;
    return P({ hl: [0.5, -0.4 + 1.2 * air, 0.4], hr: [-0.5, -0.4 + 1.2 * air, 0.4], hsL: HS.open, hsR: HS.open, spine: [0.15 * (1 - air), 0, 0], head: [-0.1 * air, 0, 0], hipY: -0.12 * (1 - air), expr: { surprised: 0.3 + 0.5 * air, happy: 0.3 } });
  },
  spin: (c) => {
    const u = smooth(c.lt / (c.seg.t1 - c.seg.t0));
    const tuck = Math.sin(u * Math.PI);
    return P({ hl: [lerp(0.7, -0.25, tuck), lerp(0.3, -0.3, tuck), 0.45], hr: [lerp(-0.7, 0.25, tuck), lerp(0.3, -0.3, tuck), 0.45], hsL: HS.open, hsR: HS.open, head: [-0.1, 0, 0], hipY: -0.03, expr: { happy: 0.7 } });
  },
  slide: (c) => {
    const s = Math.sin(c.t * 2.3), s2 = Math.sin(c.t * 1.7 + 1);
    return P({ hl: [0.9, 0.05 + 0.15 * s, 0.35], hr: [-0.9, 0.12 - 0.15 * s, -0.2], hsL: HS.open, hsR: HS.open, pl: POLE.down, pr: M(POLE.down),
      spine: [0.18, 0, 0.08 * s2], chest: [0.05, 0.35, 0], head: [0.05, 0.75, 0], hipY: -0.17 + 0.03 * s, hipRot: [0, 0.2, 0], expr: c.seg.expr || { happy: 0.8 } });
  },
  stumble: (c) => {
    const u = smooth(c.lt / 0.35);
    return P({ hl: [0.15, lerp(-0.9, 0.1, u), lerp(0.05, 0.75, u)], hr: [-0.15, lerp(-0.9, 0.1, u), lerp(0.05, 0.75, u)], pl: POLE.down, pr: M(POLE.down), hsL: HS.open, hsR: HS.open,
      spine: [-0.15 * u, 0, 0], chest: [-0.1 * u, 0, 0], head: [-0.12 * u, 0, 0.1 * u], hipY: -0.06 * u, expr: c.seg.expr || { surprised: 0.85 } });
  },
  point: (c) => {
    const hr = c.seg.target ? dirTo(c, new THREE.Vector3(...c.seg.target), 'R') : [-0.3, 0.25, 0.9];
    return addG(P({ hr, pr: [-0.4, -0.8, -0.2], hl: A.HIP, pl: POLE.out, hsR: HS.point, hsL: HS.relax, head: [0, -0.15, 0], expr: c.seg.expr || { happy: 0.4 } }), groove(c, 0.6));
  },
  reach: (c) => {
    const lift = smooth(c.lt / 0.8);
    const tgt = c.seg.target ? dirTo(c, new THREE.Vector3(...c.seg.target), 'R') : null;
    const hr = tgt || [-0.25, 0.1 + 0.6 * lift, 0.85 - 0.3 * lift];
    return addG(P({ hl: [0.25, 0.1 + 0.5 * lift, 0.85 - 0.3 * lift], hr, pl: POLE.down, pr: M(POLE.down), hsL: HS.open, hsR: HS.open, head: [-0.2 * lift, 0, 0], spine: [-0.06 * lift, 0, 0], expr: c.seg.expr || { happy: 0.4 } }), groove(c, 0.3));
  },
  lookback: (c) => {
    const u = smooth(c.lt / 0.9);
    return addG(P({ spine: [0, 0.3 * u, 0], chest: [0, 0.35 * u, 0], neck: [0, 0.3 * u, 0], head: [0.05, 0.5 * u, 0.05],
      hr: [lerp(-0.15, -0.55, u), lerp(-0.95, -0.15, u), lerp(0.05, -0.8, u)], pr: [-0.3, -0.9, 0.2], hl: A.CHEST, hsR: HS.point, hsL: HS.soft, expr: c.seg.expr || { sad: 0.45 } }), groove(c, 0.15));
  },
  freeze: (c) => {
    const br = 0.012 * Math.sin(c.lt * 2.2);
    const kind = c.seg.pose || 'reachUp';
    if (kind === 'lookBack') return P({ spine: [br, 0.3, 0], chest: [0, 0.3, 0], neck: [0, 0.35, 0], head: [0.1, 0.4, 0.08], hr: [-0.5, -0.4, -0.7], hl: [-0.2, -0.55, 0.45], hsR: HS.soft, hsL: HS.soft, expr: c.seg.expr || { sad: 0.3 } });
    if (kind === 'heart') return P({ spine: [br, 0, 0], hl: [-0.25, -0.15, 0.75], hr: [0.25, -0.15, 0.75], pl: [0.8, -0.5, 0], pr: [-0.8, -0.5, 0], hsL: HS.claw, hsR: HS.claw, head: [0, 0, 0.14], expr: c.seg.expr || { happy: 0.9 } });
    if (kind === 'wake') return P({ spine: [0.22 + br, 0, 0], chest: [0.08, 0, 0], head: [-0.12, 0.1, 0.12], hl: [-0.3, -0.4, 0.5], hr: [0.2, -0.1, 0.62], hsL: HS.soft, hsR: HS.open, hipY: -0.22, expr: c.seg.expr || { relaxed: 0.5, surprised: 0.15 } });
    if (kind === 'curl') return P({ spine: [0.35 + br, 0, 0], chest: [0.2, 0, 0], head: [0.4, 0, 0], hl: [-0.3, -0.35, 0.5], hr: [0.3, -0.35, 0.5], hsL: HS.fist, hsR: HS.fist, hipY: -0.25, expr: { sad: 0.4, relaxed: 0.3 } });
    if (kind === 'hold') return P({ spine: [br, 0, 0], hl: [-0.1, -0.25, 0.7], hr: [0.1, -0.2, 0.72], pl: POLE.down, pr: M(POLE.down), hsL: HS.open, hsR: HS.open, head: [0.1, 0, 0], expr: c.seg.expr || { surprised: 0.4 } });
    return P({ spine: [-0.05 + br, 0.1, 0], chest: [-0.06, 0.08, 0], head: [-0.3, 0.1, 0.08], hr: [-0.25, 0.92, 0.25], pr: [-0.6, -0.3, -0.6], hl: [-0.3, -0.45, 0.4], pl: [0.7, -0.5, -0.2], hsR: HS.open, hsL: HS.soft, wrist: 0.25, expr: c.seg.expr || { relaxed: 0.4 } });
  },
};
