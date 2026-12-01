// Semantic choreography: move segments -> foot plan + per-frame upper-body pose.
// Moves are tied to lyric meaning (forward walk, signature backprop step, descend, ...).
import * as THREE from 'three';
import { FootPlan } from './character.js';

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const snap = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3));
const lerp = (a, b, t) => a + (b - a) * t;
const L3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const TAU = Math.PI * 2;

const STEPPING = new Set(['walk', 'backsig', 'stepTouch', 'goto', 'backwalk']);

export class Choreo {
  // segs: [{t0,t1,move,...params}] sorted; beats: array of beat times
  constructor(idol, segs, beats, start) {
    this.idol = idol; this.segs = segs; this.beats = beats;
    this.beatLen = (beats[beats.length - 1] - beats[0]) / (beats.length - 1);
    this.plan = new FootPlan(idol, start.pos, start.yaw);
    this.buildPlan();
  }
  beatsIn(t0, t1) { return this.beats.filter((b) => b >= t0 - 1e-3 && b < t1 - 1e-3); }
  beatF(t) {
    const B = this.beats;
    if (t <= B[0]) return (t - B[0]) / this.beatLen;
    for (let i = 0; i < B.length - 1; i++) if (t < B[i + 1]) return i + (t - B[i]) / (B[i + 1] - B[i]);
    return B.length - 1 + (t - B[B.length - 1]) / this.beatLen;
  }

  buildPlan() {
    const P = this.plan, bl = this.beatLen, st = this.idol.stance;
    for (const s of this.segs) {
      if (s.at) {
        // teleport (used on hard cuts between zones)
        const yaw = s.yaw ?? P.cur.yaw;
        const l = P.left(yaw);
        P.step(s.t0 - 0.002, 0.001, 'L', [s.at[0] + l[0] * st, s.at[1] + l[1] * st], 0);
        P.step(s.t0 - 0.002, 0.001, 'R', [s.at[0] - l[0] * st, s.at[1] - l[1] * st], 0);
        P.setYaw(s.t0 - 0.002, yaw, true);
        P.cur.pos = s.at.slice();
      } else if (s.yaw !== undefined && Math.abs(s.yaw - P.cur.yaw) > 1e-3) {
        P.setYaw(s.t0 + 0.3, s.yaw);
        P.settle(s.t0, Math.min(bl, 0.5), P.cur.pos, s.yaw);
      }
      const yaw = P.cur.yaw;
      const fw = P.fwd(yaw), lf = P.left(yaw);
      const bts = this.beatsIn(s.t0, s.t1);
      const sw = bl * 0.55;
      if (s.move === 'walk' || s.move === 'backwalk') {
        const dir = s.move === 'backwalk' ? -1 : 1;
        const stride = (s.stride || 0.32) * dir;
        const every = s.every || 1;
        bts.forEach((b, k) => {
          if (k % every || b + sw > s.t1) return;
          const side = P.cur.next;
          const c = [P.cur.pos[0] + fw[0] * stride, P.cur.pos[1] + fw[1] * stride];
          P.cur.pos = c;
          const sgn = side === 'L' ? 1 : -1;
          P.step(b - sw * 0.5, sw, side, [c[0] + fw[0] * stride * 0.5 + lf[0] * st * sgn, c[1] + fw[1] * stride * 0.5 + lf[1] * st * sgn]);
          P.cur.next = side === 'L' ? 'R' : 'L';
        });
      } else if (s.move === 'backsig') {
        // signature: steps back on cycle beats 0 and 1, close feet on beat 2
        const stride = s.stride || 0.34;
        bts.forEach((b, k) => {
          const c4 = k % 4;
          if (b + sw > s.t1) return;
          if (c4 === 0 || c4 === 1) {
            const side = c4 === 0 ? 'R' : 'L';
            const sgn = side === 'L' ? 1 : -1;
            const c = [P.cur.pos[0] - fw[0] * stride * 0.5, P.cur.pos[1] - fw[1] * stride * 0.5];
            P.cur.pos = c;
            P.step(b - sw * 0.35, sw * 0.8, side, [c[0] - fw[0] * stride * 0.5 + lf[0] * st * sgn * 1.1, c[1] - fw[1] * stride * 0.5 + lf[1] * st * sgn * 1.1], 0.09);
          } else if (c4 === 2) {
            const side = 'R';
            const c = P.cur.pos;
            P.step(b - sw * 0.2, sw * 0.7, side, [c[0] - lf[0] * st, c[1] - lf[1] * st], 0.05);
          }
        });
      } else if (s.move === 'stepTouch') {
        bts.forEach((b, k) => {
          if (b + sw > s.t1) return;
          const side = k % 2 === 0 ? 'R' : 'L';
          const sgn = side === 'L' ? 1 : -1;
          const out = k % 4 < 2 ? 1.9 : 1.0;
          const c = P.cur.pos;
          P.step(b - sw * 0.4, sw * 0.8, side, [c[0] + lf[0] * st * sgn * out, c[1] + lf[1] * st * sgn * out], 0.05);
        });
      } else if (s.move === 'goto') {
        const to = s.to;
        const dx = to[0] - P.cur.pos[0], dz = to[1] - P.cur.pos[1];
        const dist = Math.hypot(dx, dz);
        const n = Math.max(1, Math.min(bts.length - 1, Math.ceil(dist / 0.38)));
        for (let k = 0; k < n; k++) {
          const b = bts[k];
          const side = P.cur.next, sgn = side === 'L' ? 1 : -1;
          const c = [P.cur.pos[0] + dx / n, P.cur.pos[1] + dz / n];
          P.cur.pos = c;
          P.step(b - sw * 0.5, sw, side, [c[0] + lf[0] * st * sgn, c[1] + lf[1] * st * sgn]);
          P.cur.next = side === 'L' ? 'R' : 'L';
        }
        if (bts[n]) P.settle(bts[n] - sw * 0.5, sw * 1.2, to, yaw);
      } else if (bts.length) {
        // non-stepping move: make sure we stand at stance
        const fL = P.cur.L, fR = P.cur.R;
        const c = [(fL[0] + fR[0]) / 2, (fL[1] + fR[1]) / 2];
        const wantL = [c[0] + lf[0] * st, c[1] + lf[1] * st];
        if (Math.hypot(wantL[0] - fL[0], wantL[1] - fL[1]) > 0.04) P.settle(s.t0, Math.min(0.5, bl), c, yaw);
        else P.cur.pos = c;
      }
    }
  }

  segAt(t) {
    let i = this.segs.findIndex((s) => t >= s.t0 && t < s.t1);
    if (i < 0) i = t < this.segs[0].t0 ? 0 : this.segs.length - 1;
    return i;
  }

  // world-space feet & root
  lower(t) {
    const P = this.plan;
    const fl = P.footAt('L', t), fr = P.footAt('R', t);
    const yaw = P.yawAt(t);
    let root = [(fl.pos[0] + fr.pos[0]) / 2, (fl.pos[1] + fr.pos[1]) / 2];
    // weight shift toward the stance foot while the other swings
    let hipX = 0;
    if (fl.swing >= 0) hipX = -Math.sin(fl.swing * Math.PI) * 0.035;
    if (fr.swing >= 0) hipX = Math.sin(fr.swing * Math.PI) * 0.035;
    const spread = Math.hypot(fl.pos[0] - fr.pos[0], fl.pos[1] - fr.pos[1]);
    const drop = Math.max(0, spread - this.idol.stance * 2.2) * 0.22;
    return {
      root, yaw, hipX, drop, swingL: fl.swing, swingR: fr.swing,
      feet: { L: [fl.pos[0], fl.lift, fl.pos[1], fl.pitch, 0], R: [fr.pos[0], fr.lift, fr.pos[1], fr.pitch, 0] },
    };
  }

  pose(t, ctx) {
    const i = this.segAt(t);
    const s = this.segs[i];
    const low = this.lower(t);
    const c = { ...ctx, t, lt: t - s.t0, b: this.beatF(t), lb: this.beatF(t) - this.beatF(s.t0), seg: s, low, idol: this.idol };
    c.ph = c.b - Math.floor(c.b);
    let up = MOVES[s.move] ? MOVES[s.move](c) : MOVES.idle(c);
    const blendT = s.move === 'freeze' ? 0.12 : 0.28;
    if (i > 0 && c.lt < blendT) {
      const p = this.segs[i - 1];
      const cp = { ...c, seg: p, lt: t - p.t0, lb: this.beatF(t) - this.beatF(p.t0) };
      const prev = MOVES[p.move] ? MOVES[p.move](cp) : MOVES.idle(cp);
      up = blendPose(prev, up, smooth(c.lt / blendT));
    }
    return {
      ...up, root: low.root, yaw: low.yaw, feet: low.feet,
      hipY: (up.hipY || 0) - 0.035 - low.drop, hipX: low.hipX + (up.hipX || 0),
    };
  }
}

const DEF = {
  hl: [0.16, -0.95, 0.06], hr: [-0.16, -0.95, 0.06], pl: [0.5, -0.3, -0.8], pr: [-0.5, -0.3, -0.8],
  spine: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], hipRot: [0, 0, 0], hipY: 0, hipX: 0,
  fist: [0.3, 0.3], wrist: 0.1, expr: {},
};
function P(o) { return { ...DEF, ...o }; }
export function blendPose(a, b, u) {
  const o = {};
  for (const k of Object.keys(DEF)) {
    const va = a[k] ?? DEF[k], vb = b[k] ?? DEF[k];
    if (Array.isArray(va)) o[k] = va.map((x, i) => lerp(x, vb[i], u));
    else if (typeof va === 'number') o[k] = lerp(va, vb, u);
    else {
      o[k] = {};
      for (const e of new Set([...Object.keys(va), ...Object.keys(vb)])) o[k][e] = lerp(va[e] || 0, vb[e] || 0, u);
    }
  }
  return o;
}
const pulse = (ph) => Math.pow(0.5 + 0.5 * Math.cos(TAU * ph), 2); // 1 on the beat
const mirror = (v) => [-v[0], v[1], v[2]];

function grooveBase(c, amt = 1) {
  const d = pulse(c.ph) * amt * (0.6 + 0.6 * (c.E ?? 0.6));
  const side = Math.sin(Math.PI * c.b);
  return {
    hipY: -0.035 * d, hipRot: [0, 0.05 * side * amt, 0.05 * side * amt], spine: [0.03, 0, -0.03 * side * amt],
    chest: [0.02 * d, -0.04 * side * amt, -0.02 * side * amt], neck: [0.05 * d, 0, 0], head: [0.04 * d, 0.05 * side * amt, 0.04 * side * amt],
  };
}
function walkArms(c, amt = 1) {
  const sw = (c.low.swingR >= 0 ? Math.sin(c.low.swingR * Math.PI) : 0) - (c.low.swingL >= 0 ? Math.sin(c.low.swingL * Math.PI) : 0);
  return { hl: [0.16, -0.93, 0.06 + 0.32 * sw * amt], hr: [-0.16, -0.93, 0.06 - 0.32 * sw * amt] };
}
function dirTo(c, target, side) {
  // direction from shoulder to a world target in char-local axes
  const idol = c.idol;
  const sh = idol.b(side === 'L' ? 'leftUpperArm' : 'rightUpperArm').getWorldPosition(new THREE.Vector3());
  const d = target.clone().sub(sh);
  d.applyQuaternion(idol.root.quaternion.clone().invert()).normalize().multiplyScalar(0.97);
  return [d.x, d.y, d.z];
}

export const MOVES = {
  idle: (c) => P({ spine: [0.02 * Math.sin(c.t * 1.7), 0, 0], head: [0, 0.05 * Math.sin(c.t * 0.6), 0.03], hl: [0.16, -0.95, 0.08], ...grooveBase(c, 0.25) }),
  groove: (c) => {
    const g = grooveBase(c, 1);
    const sw = Math.sin(Math.PI * c.b);
    return P({ ...g, hl: [0.22, -0.82, 0.18 + 0.18 * sw], hr: [-0.22, -0.82, 0.18 - 0.18 * sw], fist: [0.55, 0.55], expr: c.seg.expr || {} });
  },
  walk: (c) => P({ ...grooveBase(c, 0.5), ...walkArms(c), expr: c.seg.expr || {} }),
  backwalk: (c) => P({ ...grooveBase(c, 0.4), ...walkArms(c, 0.6), spine: [-0.05, 0, 0], expr: c.seg.expr || {} }),
  goto: (c) => P({ ...grooveBase(c, 0.4), ...walkArms(c), expr: c.seg.expr || {} }),
  stepTouch: (c) => {
    const g = grooveBase(c, 1.2);
    const k = Math.floor(c.lb) % 4;
    const clap = k % 2 === 1 ? pulse(c.ph) : 0;
    return P({ ...g, hl: [0.1 - 0.25 * clap, -0.55 + 0.2 * clap, 0.55], hr: [-0.1 + 0.25 * clap, -0.55 + 0.2 * clap, 0.55], fist: [0.4, 0.4], expr: c.seg.expr || { happy: 0.4 } });
  },
  sing: (c) => {
    const g = grooveBase(c, 0.5);
    const w = Math.sin(c.lt * 0.9);
    return P({ ...g, hr: [-0.08, -0.25 + 0.12 * w, 0.92], pr: [-0.6, -0.6, -0.4], hl: [-0.3, -0.5, 0.42], pl: [0.7, -0.5, -0.3], fist: [0.2, 0.05], wrist: 0.2, head: [g.head[0] - 0.03, 0.1, 0.08], expr: c.seg.expr || { relaxed: 0.3 } });
  },
  // SIGNATURE: "Back, back, backpropagation" (4-beat cycle)
  backsig: (c) => {
    const k = ((c.lb % 4) + 4) % 4;
    const g = grooveBase(c, 0.6);
    let hl, hr, pl = [0.6, -0.4, -0.7], pr = [-0.6, -0.4, -0.7], spine = [0, 0, 0], chest = [0, 0, 0], head = [0, 0, 0], fist = [0.8, 0.8];
    if (k < 2) {
      const u = k % 1;
      // reach forward (open) -> pull back to hips (fists), sharp on the beat
      const pull = u < 0.55 ? snap(u / 0.45) : 1 - smooth((u - 0.55) / 0.45);
      const front = [0.06, -0.15, 0.97], back = [0.28, -0.82, -0.38];
      hl = L3(front, back, pull); hr = mirror(L3(front, back, pull));
      fist = [lerp(0.1, 0.9, pull), lerp(0.1, 0.9, pull)];
      spine = [-0.1 * pull, 0, 0]; chest = [-0.08 * pull, 0, 0]; head = [-0.08 * pull, 0, 0];
    } else {
      const u = snap((k - 2) / 1.6);
      const phi = lerp(0.35, Math.PI - 0.25, u); // forward-up -> overhead -> back
      hr = [-0.22, Math.sin(phi) * 0.95, Math.cos(phi) * 0.95];
      pr = [-0.8, 0.0, -0.5];
      hl = [0.32, -0.72, -0.52 * u];
      fist = [0.15, 0.0];
      spine = [-0.16 * u, 0.2 * u, 0]; chest = [-0.12 * u, 0.18 * u, 0]; head = [-0.25 * Math.sin(u * Math.PI) - 0.08 * u, 0.2 * u, 0];
    }
    return P({ ...g, hl, hr, pl, pr, spine, chest, head, fist, expr: { happy: 0.5, ...(c.seg.expr || {}) } });
  },
  point: (c) => {
    const g = grooveBase(c, 0.5);
    const hr = c.seg.target ? dirTo(c, new THREE.Vector3(...c.seg.target), 'R') : [-0.3, 0.25, 0.9];
    return P({ ...g, hr, pr: [-0.4, -0.8, -0.2], hl: [0.32, -0.58, -0.02], pl: [1, 0, -0.4], fist: [0.6, 0.15], expr: c.seg.expr || {} });
  },
  reach: (c) => {
    const g = grooveBase(c, 0.3);
    const lift = smooth(c.lt / 0.8);
    return P({ ...g, hl: [0.25, 0.1 + 0.6 * lift, 0.85 - 0.3 * lift], hr: [-0.25, 0.1 + 0.6 * lift, 0.85 - 0.3 * lift], pl: [0.6, -0.6, -0.4], pr: [-0.6, -0.6, -0.4], fist: [0.05, 0.05], head: [-0.25 * lift, 0, 0], spine: [-0.06 * lift, 0, 0], expr: c.seg.expr || {} });
  },
  armsUp: (c) => {
    const g = grooveBase(c, 1.3);
    const d = pulse(c.ph);
    return P({ ...g, hl: [0.5, 0.82 - 0.08 * d, 0.1], hr: [-0.5, 0.82 - 0.08 * d, 0.1], pl: [0.6, -0.5, -0.6], pr: [-0.6, -0.5, -0.6], fist: [0.7, 0.7], head: [-0.12, 0, 0], expr: { happy: 0.7 } });
  },
  // sequential arm wave; delay (beats) staggers members for a reverse-direction group wave
  wave: (c) => {
    const w = (c.lb - (c.seg.delay || 0)) / 2;
    const dir = c.seg.dir || 1;
    const a = Math.sin(TAU * w), bb = Math.sin(TAU * (w - 0.18 * dir));
    const g = grooveBase(c, 0.6);
    return P({ ...g, hl: [0.9, 0.05 + 0.35 * a, 0.25], hr: [-0.9, 0.05 + 0.35 * bb, 0.25], pl: [0.2, -0.9, -0.3], pr: [-0.2, -0.9, -0.3], fist: [0.05, 0.05], wrist: 0.3 * a, chest: [0, 0, 0.08 * (a - bb)], head: [0, 0, 0.06 * a], expr: c.seg.expr || { happy: 0.4 } });
  },
  // "Down, down": stepped squats and a palm pushing the loss down
  descend: (c) => {
    const k = Math.floor(c.lb), u = c.lb - k;
    const level = Math.min(2, k + snap(u / 0.4));
    const depth = (k % 4 < 2 ? level : 2 - Math.min(2, (k % 4 - 2) + u)) * 0.06;
    return P({ hipY: -depth - 0.02, spine: [0.12 + depth * 0.6, 0, 0], chest: [0.05, 0, 0], head: [0.15, 0, 0],
      hr: [-0.28, -0.55 - depth * 1.5, 0.6], pr: [-0.8, 0.2, -0.3], hl: [0.32, -0.7, 0.2], fist: [0.5, 0.0], wrist: -0.3, expr: c.seg.expr || {} });
  },
  rap: (c) => {
    const g = grooveBase(c, 1.3);
    const k = Math.floor(c.lb) % 4, u = snap((c.lb % 1) / 0.35);
    const poses = [
      { hr: [-0.1, 0.05, 0.98], hl: [0.25, -0.75, 0.25], fist: [0.6, 0.2] },
      { hl: [-0.4, -0.25, 0.75], hr: [-0.25, -0.7, 0.3], fist: [0.0, 0.7] },
      { hl: [0.7, -0.35, 0.55], hr: [-0.7, -0.35, 0.55], fist: [0.0, 0.0] },
      { hr: [-0.25, 0.85, 0.35], hl: [0.25, -0.75, 0.2], fist: [0.8, 0.8] },
    ];
    const prev = poses[(k + 3) % 4], cur = poses[k];
    return P({ ...g, hl: L3(prev.hl, cur.hl, u), hr: L3(prev.hr, cur.hr, u), fist: [lerp(prev.fist[0], cur.fist[0], u), lerp(prev.fist[1], cur.fist[1], u)], expr: c.seg.expr || { happy: 0.2 } });
  },
  sway: (c) => {
    const s = Math.sin((TAU * c.lb) / 8), s2 = Math.sin((TAU * c.lb) / 8 - 0.8);
    return P({ hipRot: [0, 0.04 * s, 0.05 * s], spine: [0.02, 0.05 * s, -0.04 * s], chest: [0, 0.03 * s2, -0.02 * s2], head: [0.05, 0.12 * s2, 0.1 * s2],
      hl: [0.45, -0.7 + 0.1 * s, 0.35], hr: [-0.45, -0.7 - 0.1 * s, 0.35], pl: [0.4, -0.7, -0.5], pr: [-0.4, -0.7, -0.5], fist: [0.1, 0.1], wrist: 0.35, expr: c.seg.expr || { relaxed: 0.5 } });
  },
  lookback: (c) => {
    const u = smooth(c.lt / 0.9);
    return P({ ...grooveBase(c, 0.2), spine: [0, 0.25 * u, 0], chest: [0, 0.3 * u, 0], neck: [0, 0.3 * u, 0], head: [0.05, 0.45 * u, 0.05],
      hr: L3([-0.16, -0.95, 0.06], [-0.55, -0.15, -0.8], u), pr: [-0.3, -0.9, 0.2], hl: [-0.25, -0.5, 0.4], fist: [0.2, 0.15], expr: c.seg.expr || { sad: 0.2 } });
  },
  freeze: (c) => {
    const br = 0.01 * Math.sin(c.lt * 2.2);
    const kind = c.seg.pose || 'reachUp';
    if (kind === 'lookBack') return P({ spine: [br, 0.3, 0], chest: [0, 0.3, 0], neck: [0, 0.35, 0], head: [0.1, 0.4, 0.08], hr: [-0.5, -0.4, -0.7], hl: [-0.2, -0.55, 0.45], fist: [0.1, 0.3], expr: c.seg.expr || { surprised: 0.15 } });
    if (kind === 'heart') return P({ spine: [br, 0, 0], hl: [-0.25, -0.2, 0.75], hr: [0.25, -0.2, 0.75], pl: [0.8, -0.5, 0], pr: [-0.8, -0.5, 0], fist: [0.4, 0.4], head: [0, 0, 0.12], expr: { happy: 0.8 } });
    return P({ spine: [-0.05 + br, 0.1, 0], chest: [-0.06, 0.08, 0], head: [-0.3, 0.1, 0.08], hr: [-0.25, 0.92, 0.25], pr: [-0.6, -0.3, -0.6], hl: [-0.3, -0.45, 0.4], pl: [0.7, -0.5, -0.2], fist: [0.0, 0.2], wrist: 0.25, expr: c.seg.expr || { relaxed: 0.3 } });
  },
};
