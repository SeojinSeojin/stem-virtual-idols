// Semantic choreography engine.
//  * Routines: 8-count (or N-beat) keyframed dance phrases — arm hits on the beat, hand shapes,
//    torso/hip isolations and explicit footwork (feet planted between steps => no sliding).
//  * Locomotion moves: walk / backwalk / goto (wander) / leap (overshoot) / spin / slide (ride
//    the loss surface along the real gradient-descent path) / stumble.
//  * Ground can be the flat stage or the 3D loss terrain (feet + root follow its height).
import * as THREE from 'three';
import { FootPlan } from './character.js';
import { faceAt } from './face.js';

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const sstep = (a, b, x) => smooth((x - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const M = (v) => [-v[0], v[1], v[2]]; // mirror left-hand vector to right
const L3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function H3(a, b, t) {
  const la = Math.hypot(...a) || 1e-6, lb = Math.hypot(...b) || 1e-6;
  const ua = a.map((v) => v / la), ub = b.map((v) => v / lb);
  let dot = Math.max(-1, Math.min(1, ua[0] * ub[0] + ua[1] * ub[1] + ua[2] * ub[2]));
  const om = Math.acos(dot), len = lerp(la, lb, t);
  if (om < 1e-4) return L3(a, b, t);
  const s0 = Math.sin((1 - t) * om) / Math.sin(om), s1 = Math.sin(t * om) / Math.sin(om);
  return [0, 1, 2].map((i) => (ua[i] * s0 + ub[i] * s1) * len);
}

// ---------------- vocabulary ----------------
const A = {
  DOWN: [0.15, -0.95, 0.05], HIP: [0.36, -0.5, 0.06], CHEST: [-0.32, -0.38, 0.48], FWD: [0.06, -0.08, 0.97],
  FWDLOW: [0.12, -0.5, 0.82], UP: [0.12, 0.96, 0.1], SIDE: [0.96, 0.02, 0.12], SIDEUP: [0.66, 0.7, 0.12],
  SIDEDN: [0.72, -0.6, 0.18], FACE: [-0.28, 0.08, 0.52], PUSHDN: [0.12, -0.62, 0.62], BACK: [0.34, -0.86, -0.2],
  OVER: [0.02, 0.92, 0.36], CROSS: [-0.5, -0.32, 0.58], TEMPLE: [-0.12, 0.22, 0.42], CHIN: [-0.28, -0.12, 0.5],
  BACKUP: [0.75, 0.45, -0.1], CLAP: [-0.3, -0.25, 0.62], HIGHFWD: [0.1, 0.6, 0.78],
};
const HIPF = [0.36, -0.5, 0.22];
const POLE = { out: [0.92, -0.25, -0.22], down: [0.3, -0.9, -0.2], back: [0.4, -0.3, -0.9], up: [0.5, 0.5, -0.6], fwd: [0.4, -0.5, 0.6] };
export const HS = { // finger curls [thumb, index, middle, ring, little]
  relax: [0.25, 0.25, 0.32, 0.38, 0.45], open: [0.0, 0.02, 0.02, 0.04, 0.06], fist: [0.8, 1, 1, 1, 1],
press: [0.12, 0.06, 0.08, 0.1, 0.14], tri: [0.0, 0.0, 1.0, 1.0, 1.0], lay: [0.22, 0.2, 0.24, 0.28, 0.32],   point: [0.7, 0, 1, 1, 1], peace: [0.75, 0, 0, 1, 1], three: [0.8, 0, 0, 0, 1], soft: [0.15, 0.12, 0.18, 0.24, 0.3], claw: [0.3, 0.55, 0.55, 0.55, 0.55],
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
  // SIGNATURE hook for song #2 "Attention" (v6): 1 left hand beside the eye -> 2 points out along a beam
  // ("attention"), 3 right hand beside the eye -> 4 points out ("attention"), 5 both arms open wide (self-
  // attention looks at every token), 6 gather both hands to the chest (weighted sum), 7 push forward as one
  // ("하나로"), 8 cute hit: index up beside the cheek, head tilt. Hands stay beside the head, never over the face.
  attn8: {
    n: 8, travel: [0, 0],
    steps: [[0, 'L', [0.3, 0.06]], [1, 'R', [-0.1, 0.06]], [2, 'R', [-0.3, 0.06]], [3, 'L', [0.1, 0.06]], [4, 'L', [0.34, 0]], [5, 'R', [-0.34, 0]], [6, 'L', [0.12, 0.22]], [7, 'R', [-0.12, 0.22]]],
    keys: [
      k(0, { l: [0.3, 0.32, 0.36], r: M(A.HIP), ls: 'point', rs: 'relax', lp: POLE.down, rp: M(POLE.out), ch: [0, 0.12, 0], hd: [0, 0.18, 0.06], hx: 0.03 }),
      k(1, { l: [0.42, 0.28, 0.82], r: M(A.HIP), ls: 'point', rs: 'relax', lp: POLE.down, rp: M(POLE.out), ch: [0, 0.2, 0], hd: [-0.04, 0.26, 0], hx: 0.04 }),
      k(2, { l: A.HIP, r: M([0.3, 0.32, 0.36]), ls: 'relax', rs: 'point', lp: POLE.out, rp: M(POLE.down), ch: [0, -0.12, 0], hd: [0, -0.18, -0.06], hx: -0.03 }),
      k(3, { l: A.HIP, r: M([0.42, 0.28, 0.82]), ls: 'relax', rs: 'point', lp: POLE.out, rp: M(POLE.down), ch: [0, -0.2, 0], hd: [-0.04, -0.26, 0], hx: -0.04 }),
      k(4, { l: [0.9, 0.25, 0.3], r: M([0.9, 0.25, 0.3]), ls: 'open', rs: 'open', ch: [-0.12, 0, 0], sp: [-0.04, 0, 0], hd: [-0.12, 0, 0] }),
      k(5, { l: [-0.26, -0.36, 0.46], r: M([-0.26, -0.36, 0.46]), ls: 'soft', rs: 'soft', lp: POLE.down, rp: M(POLE.down), ch: [0.1, 0, 0], hd: [0.08, 0, 0], hy: -0.05 }),
      k(6, { l: [0.16, -0.06, 0.92], r: M([0.16, -0.06, 0.92]), ls: 'open', rs: 'open', lp: POLE.down, rp: M(POLE.down), ch: [-0.06, 0, 0], sp: [0.06, 0, 0], hx: 0.05 }),
      k(7, { l: A.HIP, r: M([0.12, 0.26, 0.46]), ls: 'relax', rs: 'point', lp: POLE.out, rp: M(POLE.down), hr: [0, 0, 0.08], hd: [0, 0.1, 0.18], hx: -0.05 }),
    ],
  },
  // SIGNATURE reverse hook (PRODUCTION_BIBLE §29): 1 R back, 2 L back, 3 hands gather at chest,
  // 4 hips+torso turn toward the earlier layers, 5 open palm toward them (arm side-forward in the torso
  // frame, no forced shoulder), 6 eyes follow, 7 return to front, 8 confident front-facing hit.
  backprop8: {
    n: 8, travel: [0, -0.72],
    steps: [[0, 'R', [-0.13, -0.36], 0.09], [1, 'L', [0.13, -0.72], 0.09], [3, 'R', [-0.2, -0.76], 0.04], [6, 'R', [-0.13, -0.72], 0.04]],
    keys: [
      k(-0.5, { l: [0.25, -0.35, 0.85], r: M([0.25, -0.35, 0.85]), ls: 'open', rs: 'open', ch: [0.08, 0, 0] }),
      k(0, { l: [0.3, -0.62, 0.55], r: M([0.3, -0.62, 0.55]), ls: 'soft', rs: 'soft', ch: [-0.06, 0, 0], sp: [-0.04, 0, 0], hy: -0.05, hd: [-0.05, 0, 0] }),
      k(1, { l: [0.12, -0.5, 0.55], r: M([0.12, -0.5, 0.55]), ls: 'soft', rs: 'soft', ch: [-0.08, 0, 0], hy: -0.06, hd: [-0.06, 0, 0] }),
      k(2, { l: A.CHEST, r: M(A.CHEST), ls: 'fist', rs: 'fist', ch: [0.08, 0, 0], sp: [0.05, 0, 0], hy: -0.08, hd: [0.06, 0, 0] }),
      k(3, { l: A.CHEST, r: M([0.8, 0.12, 0.25]), ls: 'soft', rs: 'open', rp: M([0.3, -0.9, -0.2]), hr: [0, -0.16, 0], sp: [0, -0.16, 0], ch: [-0.04, -0.26, 0.02], hd: [0, -0.35, 0.04], hx: -0.04 }),
      k(4, { l: A.CHEST, r: M([0.86, 0.3, 0.12]), ls: 'soft', rs: 'open', rp: M([0.3, -0.9, -0.2]), hr: [0, -0.18, 0], sp: [0, -0.18, 0], ch: [-0.05, -0.3, 0.03], hd: [0, -0.5, 0.05], hx: -0.05, e: 'flow' }),
      k(5, { l: A.CHEST, r: M([0.86, 0.34, 0.1]), ls: 'soft', rs: 'open', rp: M([0.3, -0.9, -0.2]), hr: [0, -0.18, 0], sp: [0, -0.18, 0], ch: [-0.05, -0.3, 0.03], hd: [-0.05, -0.55, 0.05], hx: -0.05, e: 'flow' }),
      k(6, { l: A.CHEST, r: M(A.CHEST), ls: 'soft', rs: 'soft', ch: [0.04, 0, 0], hd: [0, 0, 0], e: 'flow' }),
      k(7, { l: [0.55, -0.55, 0.45], r: M([0.55, -0.55, 0.45]), ls: 'open', rs: 'open', lp: POLE.down, rp: M(POLE.down), ch: [-0.1, 0, 0], sp: [-0.04, 0, 0], hd: [-0.1, 0, 0], hy: -0.04 }),
    ],
  },
  // Variation B: reverse body wave (fingertips -> wrist -> elbow -> shoulder -> torso) finishing on a back step
  backwave8: {
    n: 8, travel: [0, -0.6], flow: true,
    steps: [[1, 'R', [-0.13, -0.3], 0.07], [3, 'L', [0.13, -0.6], 0.07], [5, 'R', [-0.18, -0.6], 0.04], [7, 'L', [0.13, -0.6], 0.04]],
    keys: [
      k(0, { l: [0.9, 0.25, 0.3], r: M([0.9, 0.25, 0.3]), ls: 'open', rs: 'open', lp: POLE.down, rp: M(POLE.down), ch: [0, 0, 0], hd: [0, 0.2, 0] }),
      k(1, { l: [0.85, 0.05, 0.35], r: M([0.92, 0.38, 0.2]), ls: 'soft', rs: 'open', lp: POLE.down, rp: M(POLE.down), ch: [0, 0, 0.08], hd: [0, 0.1, 0.06], hx: 0.03 }),
      k(2, { l: [0.75, -0.2, 0.4], r: M([0.85, 0.15, 0.3]), ls: 'soft', rs: 'soft', ch: [-0.12, 0, 0.1], sp: [-0.06, 0, 0], hd: [-0.1, 0, 0.08] }),
      k(3, { l: [0.5, -0.5, 0.45], r: M([0.75, -0.15, 0.35]), ls: 'relax', rs: 'soft', ch: [0.16, 0, 0], sp: [0.1, 0, 0], hd: [0.12, 0, 0], hy: -0.08 }),
      k(4, { l: [0.35, -0.75, 0.3], r: M([0.5, -0.5, 0.45]), ls: 'relax', rs: 'relax', ch: [-0.1, 0, -0.05], sp: [-0.05, 0, 0], hd: [-0.05, 0, -0.05] }),
      k(5, { l: A.CHEST, r: M([0.35, -0.75, 0.3]), ls: 'soft', rs: 'relax', ch: [0.05, 0.2, 0], hd: [0, 0.35, 0.05], hx: 0.03 }),
      k(6, { l: A.CHEST, r: M([0.85, 0.3, -0.1]), ls: 'soft', rs: 'point', rp: M([0.3, -0.9, -0.3]), ch: [-0.02, -0.3, 0], sp: [0, -0.14, 0], hr: [0, -0.14, 0], hd: [0, -0.48, 0.05], hx: -0.04 }),
      k(7, { l: [0.9, 0.25, 0.3], r: M([0.9, 0.25, 0.3]), ls: 'open', rs: 'open', lp: POLE.down, rp: M(POLE.down), ch: [0.06, 0, 0], hy: -0.04 }),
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
  // (RL routines twist the chest; a hand at the hip sits slightly forward so the upper arm stays in front of the torso)
  // 강화학습 (RL) EXPLORE 8: 1 shade the eyes, look left (searching) -> 2 branch the arms (one up-left, one down-right),
  // step left -> 3 shade the eyes, look right -> 4 branch the other way, step right -> 5 decide: step forward and point
  // (the action) -> 6 pull the reward light in to the chest -> 7 open up -> 8 hit: high forward reach.
  rlexplore8: {
    n: 8, travel: [0, 0],
    steps: [[1, 'L', [0.34, 0]], [3, 'R', [-0.34, 0]], [4, 'L', [0.06, 0.24]], [5, 'R', [-0.06, 0.24]], [7, 'L', [0.0, 0.1]]],
    keys: [
      k(0, { l: HIPF, r: M(A.TEMPLE), ls: 'relax', rs: 'open', ch: [0, 0.18, 0], hd: [-0.05, 0.42, 0], hy: -0.03 }),
      k(1, { l: [0.55, 0.62, 0.45], r: M([0.42, -0.6, 0.62]), ls: 'point', rs: 'open', lp: POLE.out, ch: [0, 0.24, 0.08], hd: [-0.08, 0.35, 0.06], hx: 0.05 }),
      k(2, { l: A.TEMPLE, r: M(HIPF), ls: 'open', rs: 'relax', ch: [0, -0.18, 0], hd: [-0.05, -0.42, 0], hy: -0.03 }),
      k(3, { l: [0.42, -0.6, 0.62], r: M([0.55, 0.62, 0.45]), ls: 'open', rs: 'point', rp: M(POLE.out), ch: [0, -0.24, -0.08], hd: [-0.08, -0.35, -0.06], hx: -0.05 }),
      k(4, { l: HIPF, r: M(A.FWD), ls: 'relax', rs: 'point', rp: M(POLE.down), ch: [0.08, -0.06, 0], sp: [0.06, 0, 0], hd: [0.04, 0, 0] }),
      k(5, { l: A.CHEST, r: M(A.CHEST), ls: 'soft', rs: 'soft', lp: POLE.down, rp: M(POLE.down), ch: [0.12, 0, 0], hd: [0.1, 0, 0], hy: -0.06 }),
      k(6, { l: [0.55, 0.62, 0.45], r: M([0.55, 0.62, 0.45]), ls: 'open', rs: 'open', ch: [-0.14, 0, 0], hd: [-0.16, 0, 0] }),
      k(7, { l: HIPF, r: M(A.HIGHFWD), ls: 'relax', rs: 'point', lp: POLE.out, ch: [-0.05, -0.1, 0], hd: [-0.1, 0, 0.1], hx: 0.03 }),
    ],
  },
  // 강화학습 RETURN 8: 1 EXPLOIT straight forward reach (step in) -> 2 pull the reward to the chest -> 3 reach again with
  // the other hand -> 4 pull -> 5 arms out to the side (the wave starts) -> 6 roll up -> 7 both over the head -> 8 the
  // joined high pose (return grows). Members offset by a beat give the left-to-right wave.
  rlreturn8: {
    n: 8, travel: [0, 0],
    steps: [[0, 'R', [-0.1, 0.26]], [1, 'R', [-0.1, 0.0]], [2, 'L', [0.1, 0.26]], [3, 'L', [0.1, 0.0]], [4, 'R', [-0.3, 0]], [6, 'L', [0.3, 0]]],
    keys: [
      k(0, { l: HIPF, r: M(A.FWD), ls: 'relax', rs: 'open', rp: M(POLE.down), ch: [0.06, -0.12, 0], sp: [0.08, 0, 0], hd: [0.02, -0.05, 0] }),
      k(1, { l: HIPF, r: M(A.CHEST), ls: 'relax', rs: 'fist', rp: M(POLE.down), ch: [0.1, 0, 0], hy: -0.05 }),
      k(2, { l: A.FWD, r: M(HIPF), ls: 'open', rs: 'relax', lp: POLE.down, ch: [0.06, 0.12, 0], sp: [0.08, 0, 0], hd: [0.02, 0.05, 0] }),
      k(3, { l: A.CHEST, r: M(HIPF), ls: 'fist', rs: 'relax', lp: POLE.down, ch: [0.1, 0, 0], hy: -0.05 }),
      k(4, { l: [0.82, 0.05, 0.5], r: M([0.82, 0.05, 0.5]), ls: 'open', rs: 'open', ch: [0, 0.1, 0.05], hd: [0, 0.1, 0] }),
      k(5, { l: [0.55, 0.62, 0.45], r: M([0.82, 0.05, 0.5]), ls: 'open', rs: 'open', ch: [-0.06, -0.1, -0.05], hd: [-0.05, -0.1, 0] }),
      k(6, { l: A.OVER, r: M([0.55, 0.62, 0.45]), ls: 'open', rs: 'open', ch: [-0.12, 0, 0], hd: [-0.12, 0, 0] }),
      k(7, { l: A.UP, r: M(A.UP), ls: 'open', rs: 'open', ch: [-0.16, 0, 0], hd: [-0.18, 0, 0], hy: 0.02, e: 'flow' }),
    ],
  },
  // SIGNATURE hook for "UP & DOWN (삼각함수)": sin goes up, cos goes down, tan is the slope between them.
  // 1 sin hand index up beside the shoulder, 2 it rises up-and-out (UP), 3 the other hand palm-down at the chest,
  // 4 it presses down-and-out with a knee dip (DOWN), 5 both arms make one diagonal line through the body (the
  // hypotenuse / slope = tan), 6 the diagonal flips, 7 hands gather into a small triangle in front of the chest,
  // 8 cute hit: index beside the cheek, head tilt. Partner dances it mirrored (mirror: true) so the duo is symmetric.
  updown8: {
    n: 8, travel: [0, 0],
    steps: [[0, 'R', [-0.3, 0.04]], [2, 'L', [0.3, 0.04]], [4, 'R', [-0.16, 0.18]], [6, 'L', [0.14, 0.18]]],
    keys: [
      k(0, { l: HIPF, r: [-0.22, 0.3, 0.46], ls: 'relax', rs: 'point', lp: POLE.out, rp: M(POLE.down), ch: [0, -0.1, 0], hd: [0, -0.1, 0.06], hx: -0.03 }),
      k(1, { l: HIPF, r: [-0.42, 0.84, 0.3], ls: 'relax', rs: 'point', lp: POLE.out, rp: M(POLE.out), ch: [-0.1, -0.12, -0.04], sp: [-0.04, 0, 0], hd: [-0.16, -0.12, 0.04], hy: 0.0 }),
      k(2, { l: [0.12, -0.08, 0.62], r: M(A.CHEST), ls: 'open', rs: 'soft', lp: POLE.down, rp: M(POLE.down), ch: [0.04, 0.1, 0], hd: [0.04, 0.1, -0.04], hx: 0.03 }),
      k(3, { l: [0.5, -0.62, 0.42], r: M(HIPF), ls: 'open', rs: 'relax', lp: POLE.down, rp: M(POLE.out), ch: [0.12, 0.12, 0.04], sp: [0.06, 0, 0], hd: [0.14, 0.1, 0], hy: -0.055 }),
      k(4, { l: [0.62, -0.55, 0.3], r: [-0.62, 0.62, 0.26], ls: 'open', rs: 'open', lp: POLE.down, rp: M(POLE.down), ch: [-0.04, 0, -0.08], hd: [-0.04, 0, -0.06], hy: -0.03 }),
      k(5, { l: [0.62, 0.62, 0.26], r: [-0.62, -0.55, 0.3], ls: 'open', rs: 'open', lp: POLE.down, rp: M(POLE.down), ch: [-0.04, 0, 0.08], hd: [-0.04, 0, 0.06], hy: -0.03 }),
      k(6, { l: [-0.14, -0.16, 0.62], r: M([-0.14, -0.16, 0.62]), ls: 'claw', rs: 'claw', lp: POLE.down, rp: M(POLE.down), ch: [0.08, 0, 0], hd: [0.06, 0, 0], hy: -0.035 }),
      k(7, { l: HIPF, r: [-0.12, 0.3, 0.42], ls: 'relax', rs: 'point', lp: POLE.out, rp: M(POLE.down), hr: [0, 0, 0.06], hd: [0, 0.1, 0.16], hx: -0.04 }),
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
        P.cutAt(s.t0 - 0.002);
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
      } else if (s.move === 'goto' || s.walk) {   // s.walk: step along s.to while another move poses the upper body
        // wander along waypoints, a step per beat
        const pts = Array.isArray(s.to[0]) ? s.to : [s.to];
        let bi = 0;
        for (const to of pts) {
          const dx = to[0] - P.cur.pos[0], dz = to[1] - P.cur.pos[1], dist = Math.hypot(dx, dz);
          const n = Math.max(1, Math.ceil(dist / (s.stride || 0.42)));
          const hd = Math.atan2(dx, dz);
          if (s.face !== false && !s.noTurn && dist > 0.3) P.setYaw(bts[bi] ?? s.t0, hd);
          const fw2 = P.fwd(hd), lf2 = P.left(hd);
          for (let i = 0; i < n && bi < bts.length; i++, bi++) {
            const side = P.cur.next, sgn = side === 'L' ? 1 : -1;
            const c = [P.cur.pos[0] + dx / n, P.cur.pos[1] + dz / n];
            P.cur.pos = c;
            const ff = s.face === false || s.noTurn ? lf : lf2;
            P.step(bts[bi] - sw * 0.5, sw, side, [c[0] + ff[0] * stc * sgn, c[1] + ff[1] * stc * sgn], 0.08);
            P.cur.next = side === 'L' ? 'R' : 'L';
          }
        }
        const endYaw = s.endYaw ?? P.cur.yaw;
        // turn to endYaw on the next free beat, or just before the segment ends when every beat was a step
        const tEnd = bts[bi] ?? Math.max(s.t0, s.t1 - sw * 1.2);
        if (bts[bi] || (s.forceEnd && s.endYaw !== undefined)) { // forceEnd: opt-in (new songs), keeps older renders unchanged
           P.setYaw(tEnd, endYaw); P.settle(tEnd - sw * 0.4, sw, P.cur.pos, endYaw); }
      } else if (s.move === 'stumble') {
        const b = bts[0] ?? s.t0;
        const c = [P.cur.pos[0] - fw[0] * 0.45, P.cur.pos[1] - fw[1] * 0.45];
        P.step(b - 0.05, 0.22, 'R', [c[0] - lf[0] * stc * 1.2, c[1] - lf[1] * stc * 1.2], 0.1);
        P.step(b + 0.15, 0.25, 'L', [c[0] + lf[0] * stc * 1.2, c[1] + lf[1] * stc * 1.2], 0.08);
        P.cur.pos = c;
      } else if (s.move === 'peek' && this.grounds.__slide) {
        // stand at the top of the slide in the same stance the slide starts with
        const a = this.grounds.__slide(s.k0 ?? 0, s.lane || 0), b2 = this.grounds.__slide((s.k0 ?? 0) + 0.25, s.lane || 0);
        const yawP = Math.atan2(b2[0] - a[0], b2[1] - a[1]) - Math.PI / 2 + (s.flip ? Math.PI : 0), l = P.left(yawP), w = stc * 1.9;
        P.step(s.t0 - 0.002, 0.001, 'L', [a[0] + l[0] * w, a[1] + l[1] * w], 0);
        P.step(s.t0 - 0.002, 0.001, 'R', [a[0] - l[0] * w, a[1] - l[1] * w], 0);
        P.setYaw(s.t0 - 0.002, yawP, true);
        P.cur.pos = a.slice();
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
      const u = (1 - Math.cos(Math.PI * ul)) / 2; // accelerate, cruise, decelerate (by distance)
      if (!seg._arc) {
        const ks = [], ds = [0]; let prev = null;
        for (let i = 0; i <= 240; i++) { const kk = seg.k0 + (seg.k1 - seg.k0) * i / 240; const q = this.slidePath(kk, seg.lane || 0); if (prev) ds.push(ds[ds.length - 1] + Math.hypot(q[0] - prev[0], q[1] - prev[1])); ks.push(kk); prev = q; }
        seg._arc = { ks, ds };
      }
      const A2 = seg._arc, target = u * A2.ds[A2.ds.length - 1];
      let ii = 0; while (ii < A2.ds.length - 2 && A2.ds[ii + 1] < target) ii++;
      const kf = lerp(A2.ks[ii], A2.ks[ii + 1], (target - A2.ds[ii]) / Math.max(1e-6, A2.ds[ii + 1] - A2.ds[ii]));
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
    let gL = this.ground(seg, ...feetL), gR = this.ground(seg, ...feetR);
    let rootY = (gL + gR) / 2 + air * 0.85;
    // stairs (opt-in, seg.stairs): a swinging foot rises from its old tread to the new one with clearance over the
    // nosing instead of following the ground under its interpolated position (which would pop at each riser).
    // The body rides the tread heights (eased), never the clearance arc.
    if (seg && seg.stairs) {
      const sw = (f, g) => {
        if (f.swing < 0 || !f.from) return [g, g];
        const g0 = this.ground(seg, ...f.from), g1 = this.ground(seg, ...f.to), b = lerp(g0, g1, sstep(0.1, 0.7, f.swing));
        return [b + Math.abs(g1 - g0) * 0.7 * Math.sin(Math.PI * f.swing), b];
      };
      const [fL, bL] = sw(fl, gL), [fR, bR] = sw(fr, gR);
      gL = fL; gR = fR; rootY = (bL + bR) / 2;
    }
    return {
      root, rootY, yaw, hipX, drop, swingL: fl.swing, swingR: fr.swing,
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
    if (!s.cutPose && i > 0 && c.lt < blendT && !!this.segs[i - 1].lie === !!s.lie) {   // lying <-> standing is always a cut: no half-turned blend frame
      const p = this.segs[i - 1];
      const prev = evalMove(p, { ...c, seg: p, lt: t - p.t0, lb: c.b - this.beatF(p.t0) }, this);
      const cur = up; up = blendPose(prev, up, smooth(c.lt / blendT));
      for (const key of ['claspL', 'claspR']) if (cur[key]) up[key] = { ...cur[key], w: (cur[key].w ?? 1) * smooth(c.lt / blendT) };
    }
    const out = { ...up, root: low.root, rootY: low.rootY, yaw: low.yaw, feet: low.feet,
      hipY: (up.hipY || 0) - 0.04 - low.drop, hipX: low.hipX + (up.hipX || 0) };
    if (s.lie) { out.lie = true; if (s.lieLift !== undefined) out.lieLift = s.lieLift; }
    // seated segments (seg.sit = seat height above the ground): the plan root is the seat, the feet slide
    // forward and the hips drop onto the seat; eased in/out unless the neighbouring segment also sits
    if (s.sit !== undefined) {
      const prevSit = i > 0 && this.segs[i - 1].sit !== undefined, nextSit = i < this.segs.length - 1 && this.segs[i + 1].sit !== undefined;
      const k = (prevSit ? 1 : smooth(c.lt / 0.55)) * (nextSit ? 1 : smooth((s.t1 - t) / 0.55));
      const fw = this.plan.fwd(low.yaw), d = (s.footFwd ?? 0.42) * k;
      const feet = {};
      for (const side of ['L', 'R']) { const f = low.feet[side].slice(); f[0] += fw[0] * d; f[2] += fw[1] * d; f[1] = this.ground(s, f[0], f[2]); f[3] = 0; feet[side] = f; }
      const seatY = s.sit + 0.09 - this.idol.rest.hipsW.y; // hip joint ~9 cm above the seat surface
      out.feet = feet; out.hipY = lerp(out.hipY, seatY + (up.hipY || 0) * 0.3, k); out.hipX *= 1 - k;
      out.spine = out.spine.map((v, j) => v + (j === 0 ? -0.06 * k : 0));
    }
    return out;
  }
}

// default faces (v6): no move falls back to one generic smile
const DEFAULT_FACE = {
  think: 'thoughtful', eureka: [[0, 'curious'], [0.25, 'aha']], confused: 'worried', determined: 'determined', fistpump: 'excited',
  peek: [[0, 'surprised'], [0.5, 'curious']], wobble: 'surprised', stumble: 'surprised', teach: 'smile', walk: 'soft', goto: 'soft',
  backwalk: 'curious', tiptoe: 'pout', leap: 'excited', spin: 'laugh', slide: 'excited', point: 'proud', reach: 'amazed', lookback: 'thoughtful',
  shy: 'shy', flustered: [[0, 'flustered'], [1.0, 'shy']], proud: 'proud', relief: 'relieved', amazed: 'amazed', curious: 'curious',
  recover: [[0, 'flustered'], [0.5, 'laugh'], [1.1, 'shy']], react: 'warm', balance: [[0, 'surprised'], [0.9, 'relieved']],
  boardWow: [[0, 'surprised'], [0.9, 'amazed']], boardCheer: 'excited', hwaiting: [[0, 'curious'], [0.5, 'determined']], boardNod: [[0, 'thoughtful'], [0.8, 'proud']], groove8: 'smile', rlexplore8: [[0, 'curious'], [1.6, 'determined'], [2.5, 'bright']], rlreturn8: [[0, 'determined'], [2.0, 'excited']], victory4: 'laugh', wave8: 'smile', sway8: 'soft',
  updown8: [[0, 'bright'], [1.6, 'cool'], [2.6, 'playful']], count: 'bright', angleArm: 'proud', trace: 'smile', present: 'smile', sinUp: [[0, 'determined'], [0.4, 'excited']], cosDown: [[0, 'cool'], [1.0, 'soft']],
  handTo: 'tender', span: 'soft', heart: 'bashful', slope: 'smile', reachTo: 'longing', hug: 'tender', held: 'bashful', lieReach: 'tender',
};
function evalMove(s, c, ch) {
  const R = ROUTINES[s.move];
  const base = R ? routinePose(R, s, c, ch) : (MOVES[s.move] || MOVES.idle)(c);
  if (s.expr) base.expr = { ...base.expr, ...s.expr };
  if (s.arms && ARMS[s.arms]) { const A = ARMS[s.arms](c); for (const k of Object.keys(A)) base[k] = A[k]; }
  // named face (or face timeline [[t, name], ...]) -> face-rig channels + a small head tilt
  const f = faceAt(s.face || (!s.expr && DEFAULT_FACE[s.move]) || null, c.lt);
  if (f) {
    const { tilt, ...ch } = f;
    base.expr = { ...(s.keepExpr ? base.expr : {}), ...ch, ...(base.expr && base.expr.blink ? { blink: base.expr.blink } : {}) };
    if (tilt) base.head = (base.head || [0, 0, 0]).map((v, i) => v + tilt[i]);
  }
  if (s.headTo) headToward(base, s, c);
  return base;
}

// seg.headTo: member id or [x, y, z]. The face turns toward the partner (eyes keep tracking via VRM lookAt):
// yaw shared by chest / neck / head, pitch by neck / head; seg.headAmt scales it (default 0.85, eyes do the rest).
// seg.headKeys [[lt, amt], ...] lets a member look away first and turn back later (eased).
function headToward(base, s, c) {
  const me = c.idol; let tp = null;
  if (Array.isArray(s.headTo)) tp = new THREE.Vector3(...s.headTo);
  else if (c.idols && c.idols[s.headTo]) tp = c.idols[s.headTo].b('head').getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.06, 0));
  if (!tp) return;
  const hp = me.b('neck').getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.12, 0));
  const d = tp.sub(hp).applyQuaternion(me.root.quaternion.clone().invert());
  let amt = s.headAmt ?? 0.85;
  if (s.headKeys) { const [i, u] = keyAt(s.headKeys, c.lt, 0.35); const a0 = i === 0 ? s.headKeys[0][1] : s.headKeys[i - 1][1]; amt *= lerp(a0, s.headKeys[i][1], i === 0 ? 1 : u); }
  const yaw = Math.max(-1.1, Math.min(1.1, Math.atan2(d.x, d.z))) * amt;
  const pitch = Math.max(-0.4, Math.min(0.45, -Math.atan2(d.y, Math.hypot(d.x, d.z)))) * amt;
  const add = (k, v) => { base[k] = (base[k] || [0, 0, 0]).map((q, i) => q + v[i]); };
  add('chest', [0, yaw * 0.22, 0]); add('neck', [pitch * 0.35, yaw * 0.3, 0]); add('head', [pitch * 0.65, yaw * 0.48, 0]);
}

// arm overlays (seg.arms) for story props: replace only the hand targets/shapes, keep the move's body
const ARMS = {
  push: () => ({ hl: [0.2, 0.12, 0.72], hr: [-0.2, 0.12, 0.72], hsL: HS.open, hsR: HS.open }),
  book: (c) => ({ hl: [0.13, -0.32, 0.5 + 0.01 * Math.sin(c.t * 1.3)], hr: [-0.13, -0.32, 0.5], hsL: HS.soft, hsR: HS.soft }),
  hold: () => ({ hl: [0.1, -0.35, 0.45], hr: [-0.1, -0.35, 0.45], hsL: HS.soft, hsR: HS.soft }),
  holdL: () => ({ hl: [0.5, -0.78, 0.18], hsL: HS.soft }),
  holdR: () => ({ hr: [-0.5, -0.78, 0.18], hsR: HS.soft }),
  card: () => ({ hr: [-0.5, 0.12, 0.42], hsR: HS.peace }),
  stream: (c) => ({ hl: [0.3, 0.05 + 0.03 * Math.sin(c.t * 2), 0.66], hr: [-0.3, 0.05 + 0.03 * Math.sin(c.t * 2 + 1), 0.66], hsL: HS.open, hsR: HS.open }),
  offer: () => ({ hr: [-0.18, -0.1, 0.62], hsR: HS.open }),
  type: (c) => ({ hl: [0.12, -0.46, 0.44], hr: [-0.12, -0.46 + 0.025 * Math.max(0, Math.sin(c.t * 9.5)), 0.44], hsL: HS.relax, hsR: HS.point }),
  tap: (c) => ({ hr: [-0.16, -0.12 - 0.06 * Math.max(0, Math.sin(c.lt * 8)), 0.55], hsR: HS.point }),
  flick: (c) => { const u = Math.min(1, c.lt / 0.25); return { hr: [-0.2 - 0.25 * u, -0.1 + 0.08 * u, 0.5 + 0.25 * u], hsR: HS.open }; },
  place: (c) => { const u = Math.min(1, c.lt / 0.3); return { hl: [0.25 + 0.45 * u, -0.1, 0.5], hsL: HS.open, hr: [-0.15, -0.6, 0.25], hsR: HS.soft }; },
  next: () => ({ hr: [-0.2, 0.45, 0.28], hsR: HS.point, hl: [0.16, -0.62, 0.22], hsL: HS.soft }),
  chin: () => ({ hr: [-0.05, 0.28, 0.3], hsR: HS.soft, hl: [0.1, -0.35, 0.32], hsL: HS.soft }),
  brow: () => ({ hr: [-0.1, 0.4, 0.32], hsR: HS.open, hl: [0.16, -0.62, 0.2], hsL: HS.soft }),
  globe: (c) => { const a = (c.lt / 0.395) * Math.PI * 2; return { hl: [0.2 + 0.06 * Math.cos(a), 0.02 + 0.08 * Math.sin(a), 0.55], hr: [-0.2 - 0.06 * Math.cos(a), 0.02 - 0.08 * Math.sin(a), 0.55], hsL: HS.claw, hsR: HS.claw }; },
  pushup: () => ({ hl: [0.17, 0.38, 0.78], hr: [-0.17, 0.38, 0.78], hsL: HS.open, hsR: HS.open }),
  palmup: () => ({ hr: [-0.18, -0.2, 0.55], hsR: HS.open }),
  wait: () => ({ hr: [-0.34, -0.16, 0.6], hsR: HS.open, hl: [0.16, -0.62, 0.2], hsL: HS.soft }),
  catch: () => ({ hl: [0.08, -0.05, 0.55], hr: [-0.08, -0.05, 0.55], hsL: HS.open, hsR: HS.open }),
  // trig: layered hands (numerator high / denominator low), V-sign "2" by the cheek, index "1", small triangle
  numer: () => ({ hr: [-0.1, 0.16, 0.62], hsR: HS.open, hl: HIPF, hsL: HS.relax }),
  denom: () => ({ hl: [0.1, -0.34, 0.58], hsL: HS.open, hr: M(HIPF), hsR: HS.relax }),
  vsign: () => ({ hr: [-0.16, 0.3, 0.44], hsR: HS.peace, hl: HIPF, hsL: HS.relax }),
  vsignL: () => ({ hl: [0.16, 0.3, 0.44], hsL: HS.peace, hr: M(HIPF), hsR: HS.relax }),
  one: () => ({ hr: [-0.1, 0.12, 0.6], hsR: HS.point, hl: HIPF, hsL: HS.relax }),
  oneL: () => ({ hl: [0.1, 0.12, 0.6], hsL: HS.point, hr: M(HIPF), hsR: HS.relax }),
  tri: () => ({ hl: [-0.14, -0.12, 0.64], hr: M([-0.14, -0.12, 0.64]), hsL: HS.claw, hsR: HS.claw }),
  upR: () => ({ hr: [-0.42, 0.84, 0.28], hsR: HS.point, hl: HIPF, hsL: HS.relax }),
  downL: () => ({ hl: [0.5, -0.62, 0.42], hsL: HS.open, hr: M(HIPF), hsR: HS.relax }),
};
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
    if (key === 'hl' || key === 'hr') o[key] = H3(va, vb, u);
    else if (Array.isArray(va)) o[key] = va.map((x, i) => lerp(x, vb[i], u));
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
  const h3 = (key, d) => H3(g(ka, key, d), g(kb, key, d), e);
  const hs = (key) => { const a = HS[g(ka, key, 'relax')], b = HS[g(kb, key, 'relax')]; return a.map((q, i) => lerp(q, b[i], e)); };
  const dirL = s.mirror ? 'r' : 'l', dirR = s.mirror ? 'l' : 'r';
  let hl = h3(dirL, A.DOWN), hr = h3(dirR, M(A.DOWN));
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
// turn hips/spine/chest/head toward a target instead of forcing the arm behind the body
function turnToward(c, target, side) {
  const v = dirTo(c, new THREE.Vector3(...target), side);
  const ang = Math.atan2(v[0], v[2]); // +: toward char-left
  const ty = Math.max(-0.9, Math.min(0.9, ang * 0.8));
  return { v, rot: { hipRot: [0, ty * 0.3, 0], spine: [0, ty * 0.3, 0], chest: [0, ty * 0.4, 0], head: [0, Math.max(-0.6, Math.min(0.6, (ang - ty) * 0.6)), 0], hipX: -0.03 * Math.sign(ty) } };
}
function walkArms(c, amt = 1) {
  const sw = (c.low.swingR >= 0 ? Math.sin(c.low.swingR * Math.PI) : 0) - (c.low.swingL >= 0 ? Math.sin(c.low.swingL * Math.PI) : 0);
  return { hl: [0.18, -0.9, 0.08 + 0.42 * sw * amt], hr: [-0.18, -0.9, 0.08 - 0.42 * sw * amt], hsL: HS.soft, hsR: HS.soft };
}

// phase envelope over a segment: rise (anticipation), hold, settle
function env3(c, rise = 0.35, settle = 0.3) {
  const d = c.seg.t1 - c.seg.t0, lt = c.lt;
  return Math.min(sstep(0, rise, lt), 1 - sstep(d - settle, d, lt));
}
// mirror a pose left <-> right (moves authored for the right hand; seg.side === 'L' uses the left)
function mirrorPose(p) {
  const o = { ...p };
  o.hl = M(p.hr); o.hr = M(p.hl); o.pl = M(p.pr); o.pr = M(p.pl); o.hsL = p.hsR; o.hsR = p.hsL;
  for (const key of ['spine', 'chest', 'neck', 'head', 'hipRot']) if (p[key]) o[key] = [p[key][0], -p[key][1], -p[key][2]];
  o.hipX = -(p.hipX || 0);
  return o;
}
// piecewise keys [[lt, value], ...] -> index of the active key and the eased blend from the previous one
function keyAt(keys, lt, d = 0.16) {
  let i = 0; for (let j = 0; j < keys.length; j++) if (lt >= keys[j][0]) i = j;
  const u = i === 0 ? sstep(0, d, lt - keys[0][0]) : sstep(0, d, lt - keys[i][0]);
  return [i, u];
}
const COUNT_LV = [[-0.2, 0.04, 0.58], [-0.26, 0.38, 0.48], [-0.3, 0.7, 0.36]]; // right hand: chin, eye, above the head (outside the face)
const COUNT_HS = [null, HS.point, HS.peace, HS.three];
const trigMoves = {
  // finger counting beside the face: seg.counts [[lt, n (1..3), level (0..2)], ...]; rising levels = sin ↑, falling = cos ↓
  count: (c) => {
    const ks = c.seg.counts || [[0, 1, 0]];
    const [i, u] = keyAt(ks, c.lt, 0.12);
    const prev = ks[Math.max(0, i - 1)], cur = ks[i];
    const lv = L3(COUNT_LV[prev[2]], COUNT_LV[cur[2]], i === 0 ? 1 : u);
    const pre = i === 0 ? sstep(0, 0.2, c.lt) : 1;
    const hr = H3([-0.15, -0.95, 0.05], lv, pre);
    const lvl = lerp(prev[2], cur[2], i === 0 ? 1 : u);
    const hit = Math.exp(-Math.max(0, c.lt - cur[0]) * 8);
    let p = P({ hr, pr: M(POLE.down), hsR: COUNT_HS[cur[1]] || HS.point, hl: HIPF, pl: POLE.out, hsL: HS.relax,
      head: [-0.06 * lvl + 0.04, -0.12, 0.1 + 0.03 * hit], chest: [-0.03 * lvl, -0.08, 0], spine: [-0.02 * lvl, 0, 0], hipY: -0.05 + 0.025 * lvl - 0.02 * hit, wrist: 0.2, expr: c.seg.expr || { happy: 0.5 } });
    p = addG(p, groove(c, 0.35));
    return c.seg.side === 'L' ? mirrorPose(p) : p;
  },
  // the arm is the hypotenuse: raised out to the side at θ degrees. seg.angles [[lt, deg], ...]
  angleArm: (c) => {
    const ks = c.seg.angles || [[0, 30]];
    const [i, u] = keyAt(ks, c.lt, 0.18);
    const d0 = i === 0 ? -60 : ks[i - 1][1], d1 = ks[i][1], deg = lerp(d0, d1, u) * Math.PI / 180;
    const hr = [-Math.cos(deg) * 0.9, Math.sin(deg) * 0.9, 0.3];
    let p = P({ hr, pr: M(POLE.down), hsR: HS.open, hl: HIPF, pl: POLE.out, hsL: HS.relax, chest: [0, -0.06, 0.05 * Math.sin(deg)], head: [-0.04, -0.22, 0.06], hipX: 0.03, wrist: 0.05, expr: c.seg.expr || { happy: 0.5 } });
    p = addG(p, groove(c, 0.3));
    return c.seg.side === 'L' ? mirrorPose(p) : p;
  },
  // follow a triangle side with a pointing hand: seg.path [[x,y,z], [x,y,z]] (world), seg.u [u0, u1] (fraction of the segment)
  trace: (c) => {
    const d = c.seg.t1 - c.seg.t0, [u0, u1] = c.seg.u || [0.15, 0.85];
    const u = smooth((c.lt / d - u0) / (u1 - u0));
    const [a, b] = c.seg.path; const tgt = L3(a, b, u);
    const side = c.seg.side || 'R';
    const tw = turnToward(c, tgt, side);
    const lift = sstep(0, 0.25, c.lt);
    const rest = side === 'R' ? [-0.2, -0.5, 0.55] : [0.2, -0.5, 0.55];
    const hand = H3(rest, tw.v, lift);
    const p = P({ [side === 'R' ? 'hr' : 'hl']: hand, [side === 'R' ? 'pr' : 'pl']: side === 'R' ? [-0.4, -0.85, -0.2] : [0.4, -0.85, -0.2],
      [side === 'R' ? 'hl' : 'hr']: side === 'R' ? HIPF : M(HIPF), [side === 'R' ? 'pl' : 'pr']: side === 'R' ? POLE.out : M(POLE.out),
      [side === 'R' ? 'hsR' : 'hsL']: HS.point, [side === 'R' ? 'hsL' : 'hsR']: HS.relax, ...tw.rot, expr: c.seg.expr || { happy: 0.45 } });
    return addG(p, groove(c, 0.3));
  },
  // open palm presenting toward a world target (softer than point)
  present: (c) => {
    const side = c.seg.side || 'R', tw = c.seg.target ? turnToward(c, c.seg.target, side) : { v: side === 'R' ? [-0.55, -0.1, 0.75] : [0.55, -0.1, 0.75], rot: {} };
    const e = sstep(0, 0.3, c.lt), v = H3(side === 'R' ? [-0.2, -0.85, 0.2] : [0.2, -0.85, 0.2], [tw.v[0] * 0.92, tw.v[1] - 0.12, tw.v[2] * 0.92], e);
    const p = P({ [side === 'R' ? 'hr' : 'hl']: v, [side === 'R' ? 'hl' : 'hr']: side === 'R' ? HIPF : M(HIPF), [side === 'R' ? 'hsR' : 'hsL']: HS.open, pl: POLE.out, pr: M(POLE.out), ...tw.rot, expr: c.seg.expr || { happy: 0.5 } });
    return addG(p, groove(c, 0.35));
  },
  // "사인은 up": anticipation dip, then the sin hand sweeps up-and-out, chest lifts, eyes follow the hand up
  sinUp: (c) => {
    const d = c.seg.t1 - c.seg.t0, a = sstep(0, 0.22, c.lt), r = sstep(0.18, Math.min(0.9, d * 0.6), c.lt);
    const hr = H3(H3([-0.15, -0.95, 0.05], [-0.18, -0.3, 0.55], a), [-0.42, 0.86, 0.26], r);
    let p = P({ hr, pr: M(POLE.out), hsR: HS.point, hl: L3(A.DOWN, [0.42, -0.42, 0.42], r), pl: POLE.down, hsL: HS.open,
      chest: [-0.12 * r, -0.08 * r, -0.04 * r], spine: [-0.05 * r + 0.06 * a * (1 - r), 0, 0], head: [-0.26 * r + 0.08 * a * (1 - r), -0.1 * r, 0.05 * r], hipY: -0.07 * a * (1 - r), expr: c.seg.expr || { happy: 0.7 } });
    p = addG(p, groove(c, 0.25));
    return c.seg.side === 'L' ? mirrorPose(p) : p;
  },
  // "코사인은 down": the cos hand rises to the shoulder, then presses down-and-out with a slow knee dip; eyes follow
  // the hand down, then come back to the lens (seg.lookUp: lt when the head returns)
  cosDown: (c) => {
    const d = c.seg.t1 - c.seg.t0, a = sstep(0, 0.25, c.lt), r = sstep(0.2, Math.min(1.4, d * 0.6), c.lt), back = sstep(c.seg.lookUp ?? d * 0.75, (c.seg.lookUp ?? d * 0.75) + 0.5, c.lt);
    const hr = H3(H3([-0.15, -0.95, 0.05], [-0.25, 0.2, 0.5], a), [-0.5, -0.6, 0.42], r);
    let p = P({ hr, pr: M(POLE.down), hsR: HS.open, hl: L3(A.DOWN, M([-0.32, -0.36, 0.5]).map((v, i) => (i === 0 ? -v : v)), 0.0), pl: POLE.out, hsL: HS.relax,
      chest: [0.06 * r, -0.06 * r, 0.03 * r], spine: [0.05 * r * (1 - back), 0, 0], head: [(0.22 * r) * (1 - back) - 0.02 * back, -0.08 * r, 0.08 * back], hipY: -0.13 * r, expr: c.seg.expr || { happy: 0.4 } });
    p = addG(p, groove(c, 0.15));
    return c.seg.side === 'L' ? mirrorPose(p) : p;
  },
};
// ---------------- Differentiate Me: duet acting (docs/DIFFERENTIATE_DIRECTION.md) ----------------
// keyed scalar: [[lt, v], ...] eased between keys (first key holds before it)
function keyVal(keys, lt, d) {
  if (!keys || !keys.length) return 1;
  let i = 0; for (let j = 0; j < keys.length; j++) if (lt >= keys[j][0]) i = j;
  if (lt < keys[0][0]) return keys[0][1];
  const nb = keys[i + 1]; if (!nb) return keys[i][1];
  const dd = d ?? (nb[0] - keys[i][0]);
  return lerp(keys[i][1], nb[1], sstep(nb[0] - dd, nb[0], lt));
}
const REST_R = [-0.15, -0.95, 0.05], HEART_R = [0.24, -0.34, 0.4];   // right hand at rest / over the heart (left via M())
// meeting point of the two members' hands: between the near shoulders, seg.dy below the lower shoulder,
// seg.fwd forward along both members' mean facing. Both members compute the same point, so the hands meet.
// palm-to-palm hold: my wrist stops a palm's thickness short of the meeting point on my side, and my palm faces the
// partner (horizontal direction from my shoulder to hers). Returns { pt, n } (n null without a partner).
const CLASP_GAP = 0.024;
function claspAt(c, side, pt) {
  const s = c.seg, me = c.idol, partner = c.idols && c.idols[s.with], V3 = THREE.Vector3;
  if (!partner || s.target || s.clasp === false) return { pt, n: null };
  // fingertip touch (seg.tip): the wrists stop a hand's length short of the meeting point, fingers toward each other
  const myS = me.b(side === 'L' ? 'leftUpperArm' : 'rightUpperArm').getWorldPosition(new V3());
  const ps = s.pside || (side === 'L' ? 'R' : 'L');
  const pS = partner.b(ps === 'L' ? 'leftUpperArm' : 'rightUpperArm').getWorldPosition(new V3());
  const u = pS.sub(myS); u.y = 0; if (u.lengthSq() < 1e-6) return { pt, n: null };
  u.normalize();
  if (s.tip) return { pt: pt.clone().addScaledVector(u, -(s.gap ?? 0.17)), n: null };
  return { pt: pt.clone().addScaledVector(u, -(s.gap ?? CLASP_GAP)), n: [u.x, u.y, u.z] };
}
function meetPoint(c, side) {
  const s = c.seg, me = c.idol, V3 = THREE.Vector3;
  if (s.target) return new V3(...s.target);
  const partner = c.idols && c.idols[s.with];
  const myS = me.b(side === 'L' ? 'leftUpperArm' : 'rightUpperArm').getWorldPosition(new V3());
  if (!partner) return myS.clone().add(new V3(0, -0.4, 0.3));
  const ps = s.pside || (side === 'L' ? 'R' : 'L');
  const pS = partner.b(ps === 'L' ? 'leftUpperArm' : 'rightUpperArm').getWorldPosition(new V3());
  const p = myS.clone().add(pS).multiplyScalar(0.5);
  p.y = Math.min(myS.y, pS.y) + (s.dy ?? -0.44);
  const f1 = new V3(0, 0, 1).applyQuaternion(me.root.quaternion), f2 = new V3(0, 0, 1).applyQuaternion(partner.root.quaternion);
  const fw = f1.add(f2); if (fw.lengthSq() > 1e-4) p.addScaledVector(fw.normalize(), s.fwd ?? 0.1);
  if (s.lift) p.y += s.lift;
  return p;
}
const duetMoves = {
  // reach toward / touch / hold the partner's hand. seg: with (member), side ('R' default), keys [[lt, k]] with
  // k = 0 rest .. 1 at the meeting point (0.8 = fingertips almost touching), dy / fwd (meeting point), hs (hand
  // shape name; default open while reaching, soft once held), other: 'heart' | 'rest' | 'cheek' (free hand),
  // lean (body lean toward the partner, default 0.5)
  handTo: (c) => {
    const s = c.seg, side = s.side || 'R', R_ = side === 'R';
    const me = c.idol, cl = claspAt(c, side, meetPoint(c, side)), pt = cl.pt;
    if(s.reviewDrop) pt.y+=(c.portrait ? .15 : .02)-keyVal(s.reviewDrop,c.lt);
    const sh = me.b(R_ ? 'rightUpperArm' : 'leftUpperArm').getWorldPosition(new THREE.Vector3());
    const d = pt.clone().sub(sh).applyQuaternion(me.root.quaternion.clone().invert());
    const len = Math.min(0.97, d.length() / me.armLen), dir = d.normalize().multiplyScalar(len);
    const k = keyVal(s.keys || [[0, 0], [0.7, 1]], c.lt);
    const rest = R_ ? REST_R : M(REST_R);
    const hand = H3(rest, [dir.x, dir.y, dir.z], k);
    const held = k > 0.92;
    const hs = s.hs ? HS[s.hs] : held ? HS.soft : k > 0.2 ? HS.open : HS.relax;
    const otherHand = s.other === 'heart' ? (R_ ? M(HEART_R) : HEART_R) : s.other === "cheek" ? (R_ ? [-0.18, 0.2, 0.36] : [0.18, 0.2, 0.36]) : (R_ ? M(REST_R).map((v, i) => (i === 2 ? 0.08 : v)) : REST_R.map((v, i) => (i === 2 ? 0.08 : v)));
    const ang = Math.atan2(d.x, d.z), lean = (s.lean ?? 0.5) * k;
    let p = P({ [R_ ? 'hr' : 'hl']: hand, [R_ ? 'pr' : 'pl']: R_ ? M(POLE.down) : POLE.down, [R_ ? 'hsR' : 'hsL']: hs,
      [R_ ? 'hl' : 'hr']: otherHand, [R_ ? 'pl' : 'pr']: R_ ? POLE.out : M(POLE.out), [R_ ? 'hsL' : 'hsR']: s.other === 'heart' || s.other === 'cheek' ? HS.soft : HS.relax,
      spine: [0.03 * lean, Math.max(-0.25, Math.min(0.25, ang * 0.12 * lean)), (R_ ? 1 : -1) * 0.03 * lean], chest: [0, Math.max(-0.2, Math.min(0.2, ang * 0.1 * lean)), 0], wrist: 0.15, expr: s.expr || { happy: 0.4 } });
    const kc = smooth((k - 0.7) / 0.25);   // palms turn to each other as the hands arrive
    if (cl.n) { p[R_ ? 'claspR' : 'claspL'] = { n: cl.n, w: kc, fingers: s.fingers }; if (kc > 0.5) p[R_ ? 'hsR' : 'hsL'] = HS.press; }
    if(s.reviewDrop) p.claspR={n:[-.23,-.89,-.22],along:[-.83,.14,-.55],w:.86*kc};
    if (s.both) { // facing each other: the free hand meets the partner's other hand too
      const os = R_ ? 'L' : 'R', cl2 = claspAt(c, os, meetPoint({ ...c, seg: { ...s, pside: undefined } }, os)), pt2 = cl2.pt;
      if (cl2.n) { p[R_ ? 'claspL' : 'claspR'] = { n: cl2.n, w: kc, fingers: s.fingers }; }
      const sh2 = me.b(R_ ? 'leftUpperArm' : 'rightUpperArm').getWorldPosition(new THREE.Vector3());
      const d2 = pt2.sub(sh2).applyQuaternion(me.root.quaternion.clone().invert()), l2 = Math.min(0.97, d2.length() / me.armLen); d2.normalize().multiplyScalar(l2);
      p[R_ ? 'hl' : 'hr'] = H3(R_ ? M(REST_R) : REST_R, [d2.x, d2.y, d2.z], k); p[R_ ? 'hsL' : 'hsR'] = cl2.n && kc > 0.5 ? HS.press : hs; p[R_ ? 'pl' : 'pr'] = R_ ? POLE.down : M(POLE.down);
    }
    return addG(p, groove(c, s.groove ?? 0.12));
  },
  // Δ hands: index fingertips touch on top, thumbs below, palms out in front of the chest (seg.h height, seg.keys)
  delta: (c) => {
    const s = c.seg, me = c.idol, k = keyVal(s.keys || [[0, 0], [0.45, 1]], c.lt), h = s.h ?? -0.4, V3 = THREE.Vector3;
    const TRI_R = [0.1, h, 0.62];
    const q = me.root.quaternion, fw = new V3(0, 0, 1).applyQuaternion(q);
    const up = (sx) => new V3(sx * 0.42, 0.9, 0.12).normalize().applyQuaternion(q);   // fingers up and in (char +x = left)
    const p = P({ hr: H3(REST_R, TRI_R, k), hl: H3(M(REST_R), M(TRI_R), k), pr: M(POLE.down), pl: POLE.down,
      hsR: k > 0.6 ? HS.tri : HS.relax, hsL: k > 0.6 ? HS.tri : HS.relax, wrist: 0.05, chest: [0, 0, 0], expr: s.expr || { happy: 0.5 } });
    const w = smooth((k - 0.5) / 0.4);
    // right hand sits on the char-right (-x) side, its fingers lean toward +x; the left hand mirrors
    p.claspR = { n: [fw.x, fw.y, fw.z], along: up(1).toArray(), w };
    p.claspL = { n: [fw.x, fw.y, fw.z], along: up(-1).toArray(), w };
    return addG(p, groove(c, s.groove ?? 0.08));
  },
  // slope pose: both arms on one straight line at seg.deg degrees (number or keys [[lt, deg]]), '/' rising to the
  // member's left (screen-right when she faces the camera). seg.with + seg.inner ('L'|'R'): that hand instead joins the
  // partner's at the midpoint of the two near shoulders (joinKeys [[lt, 0..1]]), the outer arm keeps the line.
  slope: (c) => {
    const s = c.seg, me = c.idol, V3 = THREE.Vector3;
    const dk = s.deg ?? 45, deg = (Array.isArray(dk) ? keyVal(dk, c.lt) : dk) * Math.PI / 180;
    const k = keyVal(s.keys || [[0, 0], [0.45, 1]], c.lt), Lr = 0.93;
    const up = [Math.cos(deg) * Lr, Math.sin(deg) * Lr, 0.2], dn = [-Math.cos(deg) * Lr, -Math.sin(deg) * Lr, 0.2];
    let hl = H3(M(REST_R), up, k), hr = H3(REST_R, dn, k), hsL = HS.open, hsR = HS.open;
    const partner = s.with && c.idols && c.idols[s.with];
    if (partner) {
      const inner = s.inner || 'L';
      const myS = me.b(inner === 'L' ? 'leftUpperArm' : 'rightUpperArm').getWorldPosition(new V3());
      const pS = partner.b(inner === 'L' ? 'rightUpperArm' : 'leftUpperArm').getWorldPosition(new V3());
      const pt = myS.clone().add(pS).multiplyScalar(0.5); pt.y += s.dy ?? -0.06;
      const f1 = new V3(0, 0, 1).applyQuaternion(me.root.quaternion); pt.addScaledVector(f1, s.fwd ?? 0.12);
      const d = pt.sub(myS).applyQuaternion(me.root.quaternion.clone().invert());
      const v = d.clone().normalize().multiplyScalar(Math.min(0.97, d.length() / me.armLen));
      const kj = keyVal(s.joinKeys || [[0, 1]], c.lt), held = kj > 0.92 ? HS.soft : HS.open;
      if (inner === 'L') { hl = H3(M(REST_R), [v.x, v.y, v.z], kj); hsL = held; } else { hr = H3(REST_R, [v.x, v.y, v.z], kj); hsR = held; }
    }
    const p = P({ hl, hr, pl: POLE.out, pr: M(POLE.down), hsL, hsR, chest: [0, 0, -0.04 * k], head: [-0.03 * k, 0, -0.05 * k], wrist: 0.05, expr: s.expr || { happy: 0.5 } });
    return addG(p, groove(c, s.groove ?? 0.1));
  },
  // reach toward the partner: the arm stretches along the line between the two near shoulders, so the line from hand
  // to hand has the slope of the line between the members (seg.side 'L'|'R' = my hand on her side, keys [[lt, 0..1]])
  reachTo: (c) => {
    const s = c.seg, me = c.idol, side = s.side || 'L', R_ = side === 'R', V3 = THREE.Vector3;
    const partner = c.idols && c.idols[s.with];
    const k = keyVal(s.keys || [[0, 0], [0.5, 1]], c.lt);
    let dir = [R_ ? -0.6 : 0.6, 0, 0.45], close = false;
    if (partner) {
      const myS = me.b(R_ ? 'rightUpperArm' : 'leftUpperArm').getWorldPosition(new V3());
      const pS = partner.b(R_ ? 'leftUpperArm' : 'rightUpperArm').getWorldPosition(new V3());
      const d = pS.sub(myS), half = d.length() / 2; close = half < me.armLen * 0.95;
      d.applyQuaternion(me.root.quaternion.clone().invert()).normalize(); d.z += s.fwd ?? 0.18; d.normalize();
      const len = Math.min(0.95, half / me.armLen); dir = [d.x * len, d.y * len, d.z * len];
    }
    const rest = R_ ? REST_R : M(REST_R), other = R_ ? M(REST_R) : REST_R;
    const p = P({ [R_ ? 'hr' : 'hl']: H3(rest, dir, k), [R_ ? 'pr' : 'pl']: R_ ? M(POLE.down) : POLE.down, [R_ ? 'hsR' : 'hsL']: close && k > 0.95 ? HS.soft : HS.open,
      [R_ ? 'hl' : 'hr']: other, [R_ ? 'pl' : 'pr']: R_ ? POLE.out : M(POLE.out), [R_ ? 'hsL' : 'hsR']: HS.relax,
      chest: [0, (R_ ? -1 : 1) * 0.06 * k, (R_ ? 1 : -1) * 0.03 * k], wrist: 0.1, expr: s.expr || { happy: 0.35 } });
    return addG(p, groove(c, s.groove ?? 0.08));
  },
  // back hug: I stand behind seg.with and wrap both arms around her waist (hands meet in front of her hips).
  // seg.front / seg.hy / seg.spread move the hand targets, seg.tilt leans my head toward her (+ = to my right).
  hug: (c) => {
    const s = c.seg, me = c.idol, V3 = THREE.Vector3, partner = c.idols && c.idols[s.with];
    const k = keyVal(s.keys || [[0, 0], [0.6, 1]], c.lt);
    let hr = REST_R, hl = M(REST_R);
    if (partner) {
      const hip = partner.b('hips').getWorldPosition(new V3()), q = partner.root.quaternion;
      const f = new V3(0, 0, 1).applyQuaternion(q), l = new V3(1, 0, 0).applyQuaternion(q), inv = me.root.quaternion.clone().invert();
      const tgt = (sg, up) => hip.clone().addScaledVector(f, s.front ?? 0.14).addScaledVector(l, sg * (s.spread ?? 0.04)).add(new V3(0, up, 0));
      const loc = (bone, w) => { const sh = me.b(bone).getWorldPosition(new V3()); const d = w.sub(sh).applyQuaternion(inv); const n = Math.min(0.97, d.length() / me.armLen); d.normalize().multiplyScalar(n); return [d.x, d.y, d.z]; };
      if (s.wrap === 'side') {
        // standing beside-behind her: the outer arm goes around her near flank to her belly, the inner arm stays behind
        // her back to her far hip (arms encircle the waist; the inner arm never passes through her torso)
        const rel = hip.clone().sub(me.root.position).applyQuaternion(inv), innerL = rel.x > 0;   // char-left = +x
        const away = innerL ? 1 : -1;   // partner-left direction pointing away from me
        const belly = hip.clone().addScaledVector(f, s.front ?? 0.15).addScaledVector(l, -away * (s.near ?? 0.07)).add(new V3(0, s.hy ?? 0.12, 0));   // near front of her waist: the forearm curves round her flank instead of cutting through it
        const back = hip.clone().addScaledVector(f, -0.11).addScaledVector(l, away * 0.12).add(new V3(0, 0.06, 0));   // round her back to the far side (closer in, the elbow folded behind me); the palm lies flat on her back (clasp) so the fingers do not poke out
        const outer = innerL ? 'rightUpperArm' : 'leftUpperArm', inner = innerL ? 'leftUpperArm' : 'rightUpperArm';
        const vo = loc(outer, belly), vi = loc(inner, back);
        if (innerL) { hr = H3(REST_R, vo, k); hl = H3(M(REST_R), vi, k); } else { hl = H3(M(REST_R), vo, k); hr = H3(REST_R, vi, k); }
        s._innerL = innerL;
        // the outer palm lies flat on her belly (palm toward her spine), so her own hands can rest on top of it
        const rad = belly.clone().sub(hip); rad.y = 0; rad.normalize().multiplyScalar(-1);
        s._clasp = { [innerL ? 'claspL' : 'claspR']: { n: [f.x, 0, f.z], w: 0.6 * smooth((k - 0.5) / 0.4) } };   // inner palm turned toward her back; the outer hand follows its forearm (forcing it flat on her belly bent the wrist sharply)
      } else {
        hr = H3(REST_R, loc('rightUpperArm', tgt(-1, s.hy ?? 0.1)), k);
        hl = H3(M(REST_R), loc('leftUpperArm', tgt(1, (s.hy ?? 0.1) + 0.05)), k);
      }
    }
    const tl = s.tilt ?? 0.16;
    // seg.nuzzle [[lt, 0..1]]: the cheek rubs slowly against hers (small head yaw / roll sway, ~1.3 s period)
    const nz = s.nuzzle ? keyVal(s.nuzzle, c.lt) : 0, ph = Math.sin(c.lt * Math.PI * 2 / 1.3);
    const side = s.wrap === 'side', iL = !!s._innerL;
    const pr = side && !iL ? M(POLE.back) : M(POLE.out), pl = side && iL ? POLE.back : POLE.out;
    const p = P({ hr, hl, pr, pl, hsR: side ? HS.lay : HS.soft, hsL: side ? HS.lay : HS.soft, spine: [(s.lean ?? 0.05) * k, 0, 0], chest: [(s.lean ?? 0.06) * k, 0, 0],
      head: [0.05 * k, -tl * 0.6 * k + 0.12 * nz * ph, tl * k + 0.06 * nz * ph], wrist: 0.1, expr: s.expr || { happy: 0.4 } });
    return { ...addG(p, groove(c, s.groove ?? 0.05)), ...(side ? s._clasp : {}) };
  },
  // being held from behind: both hands rest over the hugger's hands in front of my waist
  // seg.stroke {with, side 'R'|'L', keys}: that hand strokes her forearm (wrapped around my waist) and my head leans into her cheek
  held: (c) => {
    const s = c.seg, k = keyVal(s.keys || [[0, 0], [0.7, 1]], c.lt);
    let hr = H3(REST_R, [0.18, -0.66, 0.36], k), hl = H3(M(REST_R), [-0.18, -0.6, 0.36], k), pr = M(POLE.down), pl = POLE.down, head = [0.03, 0, 0];
    if (s.arms === 'down') {
      // held quietly: arms relaxed at the sides, the arm on her side (seg.side) hanging a little out so her arm passes
      // under it; the head nestles back into her cheek (seg.nestle [[lt, 0..1]])
      const R_ = (s.side || 'R') === 'R', ks = s.nestle ? keyVal(s.nestle, c.lt) : 0, out = [-0.27, -0.91, 0.07];
      const p = P({ hr: H3(REST_R, R_ ? out : REST_R, k), hl: H3(M(REST_R), R_ ? M(REST_R) : M(out), k), pr: M(POLE.out), pl: POLE.out,
        hsR: HS.relax, hsL: HS.relax, head: [0.03, (R_ ? -1 : 1) * 0.2 * ks, (R_ ? -1 : 1) * 0.16 * ks], wrist: 0.1, expr: s.expr || { happy: 0.4 } });
      return addG(p, groove(c, c.seg.groove ?? 0.05));
    }
    const st = s.stroke, partner = st && c.idols && c.idols[st.with], cl = {};
    if (partner) {
      const me = c.idol, V3 = THREE.Vector3, ks = keyVal(st.keys || [[0, 1]], c.lt), R_ = (st.side || 'R') === 'R';
      const inv = me.root.quaternion.clone().invert(), hip = me.b('hips').getWorldPosition(new V3());
      // lay a hand ON a point of her arm: lifted off along the outward normal of my body there, palm toward my spine
      const onto = (pt, off) => { const rad = pt.clone().sub(hip); rad.y = 0; rad.normalize(); return { tgt: pt.clone().addScaledVector(rad, off), n: [-rad.x, 0, -rad.z] }; };
      const reach = (bone, w) => { const sh = me.b(bone).getWorldPosition(new V3()); const d = w.sub(sh).applyQuaternion(inv); const n = Math.min(0.95, d.length() / me.armLen); d.normalize().multiplyScalar(n); return [d.x, d.y, d.z]; };
      // her wrapped arm is on my side st.side: that hand strokes her forearm back and forth (~1.6 s)
      const pS = R_ ? 'right' : 'left', a0 = partner.b(pS + 'LowerArm').getWorldPosition(new V3()), a1 = partner.b(pS + 'Hand').getWorldPosition(new V3());
      const u = 0.35 + 0.25 * ks * Math.sin(c.lt * Math.PI * 2 / 1.6);   // the hand rests on her forearm from the start; ks = stroking
      const sk = onto(a0.clone().lerp(a1, u).add(new V3(0, 0.02, 0)), 0.05);
      // the other hand goes shyly to my chest (reaching across to her hand would push my forearm through my own body)
      const vS = reach(R_ ? 'rightUpperArm' : 'leftUpperArm', sk.tgt);
      const R0 = REST_R, kk = k;
      if (R_) { hr = H3(R0, vS, kk); pr = H3(M(POLE.down), M(POLE.out), kk); hl = H3(M(R0), M(HEART_R), kk); cl.claspR = { n: sk.n, w: kk }; }
      else { hl = H3(M(R0), vS, kk); pl = H3(POLE.down, POLE.out, kk); hr = H3(R0, HEART_R, kk); cl.claspL = { n: sk.n, w: kk }; }
      head = [0.03, (R_ ? -1 : 1) * 0.2 * ks, (R_ ? -1 : 1) * 0.16 * ks];   // lean the head back into her cheek
    }
    const p = P({ hr, hl, pr, pl, hsR: partner ? HS.lay : HS.soft, hsL: partner ? HS.lay : HS.soft, head, wrist: 0.1, expr: s.expr || { happy: 0.4 } });
    return { ...addG(p, groove(c, c.seg.groove ?? 0.05)), ...cl };
  },
  // lying on the back (seg.lie) beside seg.with: the near arm reaches out across the floor toward her, lifted a little,
  // the other hand rests on the waist. Side found from the root positions (local x is unchanged by the lie rotation).
  // seg.keys [[lt, 0..1]] = how far the arm reaches (1 = full stretch, fingertips meet at ~0.75 m between shoulders).
  lieReach: (c) => {
    const s = c.seg, me = c.idol, partner = c.idols && c.idols[s.with];
    const k = keyVal(s.keys || [[0, 0.3], [1, 1]], c.lt);
    let sgn = 1;
    if (partner) { const dx = partner.root.position.x - me.root.position.x, dz = partner.root.position.z - me.root.position.z, y = c.low ? c.low.yaw : 0;
      sgn = (dx * Math.cos(y) - dz * Math.sin(y)) >= 0 ? 1 : -1; }
    const L_ = sgn > 0, reach = [sgn * (0.76 + 0.2 * k), -0.2 + 0.05 * k, 0.1 + 0.1 * k], rest = [-sgn * 0.3, -0.85, -0.02];   // the other arm lies on the floor along her side
    const p = P({ hl: L_ ? reach : rest, hr: L_ ? rest : reach, pl: POLE.down, pr: M(POLE.down),
      hsL: L_ ? (k > 0.95 ? HS.soft : HS.relax) : HS.relax, hsR: L_ ? HS.relax : (k > 0.95 ? HS.soft : HS.relax), wrist: 0.12, expr: s.expr || { happy: 0.4 } });
    return p;
  },
  // two hands show a gap: seg.axis 'x' (Δx: hands side by side) | 'y' (Δy: one above the other) | 'pts' (two index
  // fingers = two points); seg.gap [[lt, g]] in arm lengths (0.05 .. 0.9); seg.h hand height (arm lengths, -0.2)
  span: (c) => {
    const s = c.seg, g = keyVal(s.gap || [[0, 0.6]], c.lt), h = s.h ?? -0.2, z = s.z ?? 0.62, e = sstep(0, 0.3, c.lt);
    let hl, hr;
    if (s.axis === 'y') { hr = [0.2, h + g / 2, z]; hl = [-0.2, h - g / 2, z]; }
    else { hl = [-0.33 + g / 2, h, z]; hr = [0.33 - g / 2, h, z]; }
    const shape = s.axis === 'pts' ? HS.point : HS.open;
    let p = P({ hl: H3(M(REST_R), hl, e), hr: H3(REST_R, hr, e), pl: POLE.down, pr: M(POLE.down), hsL: shape, hsR: shape,
      head: [0.06, 0, 0.04], chest: [-0.02, 0, 0], wrist: 0.12, expr: s.expr || { happy: 0.4 } });
    return addG(p, groove(c, 0.18));
  },
  // a hand rests over the heart (seg.side 'L' = left hand); gentle sway; pairs with shy / tender faces
  heart: (c) => {
    const R_ = (c.seg.side || 'R') === 'R', e = sstep(0, 0.4, c.lt);
    const p = P({ [R_ ? 'hr' : 'hl']: H3(R_ ? REST_R : M(REST_R), R_ ? HEART_R : M(HEART_R), e), [R_ ? 'hsR' : 'hsL']: HS.soft, [R_ ? 'pr' : 'pl']: R_ ? M(POLE.down) : POLE.down,
      head: [0.05, 0, 0.06], expr: c.seg.expr || { happy: 0.3 } });
    return addG(p, groove(c, 0.12));
  },
};

export const MOVES = {
  gitGather(c) {
    const k=keyVal([[0,0],[.25,0],[1.15,1],[1.54,.88]],c.lt);
    const x=.28-.405*k;
    return P({hl:[x,-.19+.065*k,.68],hr:[-x,-.19+.065*k,.68],
      pl:POLE.down,pr:M(POLE.down),hsL:HS.soft,hsR:HS.soft,
      claspL:{n:[-1,.27,0],along:[0,.16,1]},claspR:{n:[1,.27,0],along:[0,.16,1]}});
  },
  gitShoulder(c) {
    const v=smooth(c.lt/.72);
    const arm=new THREE.Vector3(-.337,.072,.215).applyQuaternion(c.idol.root.quaternion.clone().invert()).divideScalar(c.idol.armLen);
    return P({hr:arm.toArray(),pr:[-.25,.14,-1],hsR:HS.soft,
      claspR:{n:[.79,-.58,-.16],along:[-.28,-.67,1]},head:[.01,0,.12*v]});
  },
  gitNest(c) {
    const v=smooth((c.lt-.2)/.72);
    return P({head:[.035-.07*v,0,-.12*v],spine:[0,0,-.043*v]});
  },
  gitLean(c) {
    const v=smooth((c.lt-c.seg.delay)/.83);
    return P({spine:[.21*v,0,-.145*v],head:[-.04*v,0,(c.seg.softPair?.082:.035)*v],
      hr:REST_R,hl:M(REST_R),hsL:HS.soft,hsR:HS.soft});
  },
  gitRecoil(c) {
    const v=keyVal([[0,0],[.28,1],[.55,.8],[.92,.16]],c.lt);
    return P({spine:[.06-.29*v,.08*v,0],head:[-.15*v,.09*v,.09*v],
      hr:H3(REST_R,HEART_R,v),hsR:HS.soft,pr:M(POLE.down)});
  },
  gitCover(c) {
    const v=keyVal([[0,0],[.37,.53],[.77,1]],c.lt);
    return P({hl:H3([.08,-.56,.42],[.49,-.13,.62],v),pl:POLE.down,
      claspL:{n:[0,.08,1],along:[.15,1,0],w:v},hsL:HS.open,
      spine:[.05,.14*v,0],head:[.09,-.14*v,.03]});
  },
  gitGasp(c) {
    const dt=c.lt-c.seg.hit;
    const pop=smooth(dt/.14)*(1-smooth((dt-.17)/.24));
    return P({spine:[.105-.23*pop,0,0],head:[.06-.16*pop,0,.03*pop],
      hl:[.18,-.68+.26*pop,.49],hr:[-.18,-.68+.26*pop,.49],
      pl:POLE.down,pr:M(POLE.down),hsL:HS.soft,hsR:HS.soft});
  },
  gitWork(c) {
    const i=c.seg.worker,t=c.lt,phase=t*(18+2*i)+1.7*i;
    const read=keyVal([[0,i%2],[.33+.21*i,0],[.64+.24*i,1],[.97+.23*i,1],[1.21+.22*i,0],[2.32,1]],t);
    const hand=s=>.5+.5*Math.sin(phase+s*1.57);
    const fingers=s=>[.13,.14+.15*hand(s),.24-.11*hand(s),.18,.16];
    const palm={n:[0,-1,0],along:[0,0,1],w:1};
    const reach=s=>[s*(-.10+.043*Math.sin(t*6+i+s)),-.424-.016*hand(s)*(1-read),.62+.03*Math.cos(phase*.32+s)];
    return P({hl:reach(1),hr:reach(-1),pl:POLE.down,pr:M(POLE.down),
      hsL:fingers(1),hsR:fingers(-1),claspL:palm,claspR:palm,
      head:[.39-.26*read,.12*Math.sin(5*t+i)*read,.038*Math.sin(4*t+i)]});
  },
  gitType(c) {
    const k = Math.max(...c.seg.press.map(t=>Math.exp(-(((t-c.t)/.074)**2))));
    const tap = .5+.5*Math.cos(26*c.t);
    const palm = {n:[0,-1,0],along:[0,0,1],w:1};
    return P({hl:[.115,-.464,.62],hr:[.09,-.434-.002*k,.62],pl:POLE.down,pr:M(POLE.down),
      hsL:[.13,.16+.07*tap,.19,.17,.16],hsR:[.12,.224+.061*k,.15,.14,.13],
      claspL:palm,claspR:palm,head:[.06+.035*k,.035*Math.sin(c.t*3),.04]});
  },
  gitOffer(c) {
    const left=c.seg.offer>0;
    const u=smooth((c.lt-c.seg.delay)/.62);
    const v=u*(1-.45*smooth((c.lt-1.04)/.42));
    const side=left?'L':'R', sign=left?1:-1;
    const a=H3(left?M(REST_R):REST_R,[-sign*(c.seg.softPair?.084:.211),-.37,.72],v);
    return addG(P({[left?'hl':'hr']:a,[left?'pl':'pr']:left?POLE.down:M(POLE.down),
      ['hs'+side]:HS.soft,spine:[.06*v,0,.03*sign*v],head:[.09*(1-u),0,.07*sign*u]}),groove(c,.11));
  },
  ...trigMoves,
  ...duetMoves,
  // thinking: fist to temple (or chin), head tilts, eyes look up; breathes while holding
  think: (c) => {
    const e = env3(c, 0.45, 0.35), chin = c.seg.chin;
    const hand = chin ? [-0.3, -0.12, 0.5] : [-0.1, 0.18, 0.4];
    return addG(P({ hr: L3(M(A.DOWN), M(hand), e), pr: M(POLE.down), hl: L3(A.DOWN, chin ? [-0.25, -0.45, 0.4] : A.HIP, e), pl: chin ? POLE.down : POLE.out,
      hsR: HS.fist, hsL: chin ? HS.soft : HS.relax, head: [-0.12 * e, -0.12 * e, 0.16 * e], neck: [0, -0.05 * e, 0.05 * e], chest: [0, -0.06 * e, 0],
      expr: c.seg.expr || { relaxed: 0.25 * e, sad: 0.1 } }), groove(c, 0.15));
  },
  // discovery: anticipation dip, then index finger up, eyes widen, smile, small lean toward the idea
  eureka: (c) => {
    const lt = c.lt, dip = Math.sin(Math.min(1, lt / 0.25) * Math.PI) * (lt < 0.25 ? 1 : 0);
    const up = sstep(0.18, 0.45, lt) * (1 - sstep(c.seg.t1 - c.seg.t0 - 0.3, c.seg.t1 - c.seg.t0, lt));
    return addG(P({ hr: L3(M(A.CHEST), M([0.18, 0.62, 0.55]), up), pr: M(POLE.down), hsR: HS.point, hl: L3(A.DOWN, A.CHEST, up * 0.6), hsL: HS.soft,
      spine: [0.06 * up - 0.04 * dip, 0, 0], head: [-0.1 * up + 0.08 * dip, 0, -0.08 * up], hipY: -0.04 * dip,
      expr: { surprised: 0.45 * up, happy: 0.55 * up } }), groove(c, 0.25));
  },
  confused: (c) => {
    const e = env3(c, 0.3, 0.3), w = Math.sin(c.lt * 2.2);
    return addG(P({ hl: L3(A.DOWN, [0.45, -0.35, 0.55], e), hr: L3(M(A.DOWN), M([0.45, -0.35, 0.55]), e), pl: POLE.down, pr: M(POLE.down), hsL: HS.open, hsR: HS.open,
      head: [0.02, 0.18 * w * e, 0.2 * e], chest: [0, 0.06 * w * e, 0], hipY: 0.02 * e,
      expr: { surprised: 0.3 * e, sad: 0.25 * e } }), groove(c, 0.15));
  },
  // determination: breath in, fist to chest, eyes close then open with confidence
  determined: (c) => {
    const e = env3(c, 0.5, 0.35), d = c.seg.t1 - c.seg.t0;
    const shut = c.lt > 0.3 && c.lt < Math.min(1.1, d * 0.5) ? 1 : 0;
    return addG(P({ hr: L3(M(A.DOWN), M([-0.3, -0.42, 0.42]), e), pr: M(POLE.down), hsR: HS.fist, hl: L3(A.DOWN, [0.2, -0.85, 0.15], e), hsL: HS.fist,
      spine: [-0.05 * e, 0, 0], chest: [-0.08 * e, 0, 0], head: [-0.06 * e, 0, 0],
      expr: shut ? { relaxed: 0.6, blink: 0.9 } : { happy: 0.35 * e, angry: 0.12 * e } }), groove(c, 0.2));
  },
  fistpump: (c) => {
    const k2 = Math.floor(c.lb) % 2, u = sstep(0.25, 0.9, c.lb % 1);
    const hi = k2 === 0 ? u : 1 - u;
    return addG(P({ hr: L3(M([0.25, -0.45, 0.4]), M([0.15, 0.85, 0.3]), hi), pr: M(POLE.down), hsR: HS.fist, hl: A.HIP, pl: POLE.out, hsL: HS.relax,
      head: [-0.1 * hi, 0, 0], expr: { happy: 0.85 } }), groove(c, 1.0));
  },
  // ---- v6 acting vocabulary (hands always in front of the torso; anatomical ranges only) ----
  // shy: hands clasped low in front, shoulders lift a little, head tilts down and aside, small sway
  shy: (c) => {
    const e = env3(c, 0.4, 0.3), sw = Math.sin(c.lt * 2.4);
    const hand = [0.05, -0.62, 0.42];
    return addG(P({ hl: L3(A.DOWN, hand, e), hr: L3(M(A.DOWN), M(hand), e), pl: POLE.down, pr: M(POLE.down), hsL: HS.soft, hsR: HS.soft,
      spine: [0.05 * e, 0.05 * sw * e, 0], chest: [0.04 * e, 0.06 * sw * e, 0], head: [0.1 * e, -0.08 * e, 0.14 * e], hipX: 0.02 * sw * e,
      expr: c.seg.expr || {} }), groove(c, 0.15));
  },
  // flustered: quick little "no no" waves of both open hands in front of the chest, then settle
  flustered: (c) => {
    const e = env3(c, 0.2, 0.3), d = c.seg.t1 - c.seg.t0, act = 1 - sstep(Math.min(1.2, d * 0.6), Math.min(1.6, d * 0.8), c.lt);
    const w = Math.sin(c.lt * 15) * 0.09 * act;
    return addG(P({ hl: L3(A.DOWN, [0.2 + w, -0.12, 0.62], e), hr: L3(M(A.DOWN), M([0.2 - w, -0.12, 0.62]), e), pl: POLE.down, pr: M(POLE.down), hsL: HS.open, hsR: HS.open,
      spine: [0.03 * e, 0, 0], head: [0.06 * e, 0.12 * Math.sin(c.lt * 7.5) * act * e, 0.1 * e], hipY: 0.015 * e,
      expr: c.seg.expr || {} }), groove(c, 0.2));
  },
  // proud: hands on hips (elbows out), chest up, chin lifted, weight shifted onto one leg
  proud: (c) => {
    const e = env3(c, 0.35, 0.3);
    return addG(P({ hl: L3(A.DOWN, [0.4, -0.5, 0.12], e), hr: L3(M(A.DOWN), M([0.4, -0.5, 0.12]), e), pl: POLE.out, pr: M(POLE.out), hsL: HS.fist, hsR: HS.fist,
      spine: [-0.05 * e, 0, 0], chest: [-0.09 * e, 0.05 * e, 0], head: [-0.09 * e, -0.06 * e, 0.05 * e], hipX: 0.035 * e, hipRot: [0, 0.08 * e, 0.04 * e],
      expr: c.seg.expr || {} }), groove(c, 0.35));
  },
  // relief: open hand to the chest, exhale (shoulders soften, small nod), smile warms
  relief: (c) => {
    const e = env3(c, 0.45, 0.35), ex = Math.sin(Math.min(1, c.lt / 0.9) * Math.PI);
    return addG(P({ hr: L3(M(A.DOWN), M([-0.28, -0.4, 0.45]), e), pr: M(POLE.down), hsR: HS.open, hl: L3(A.DOWN, [0.22, -0.88, 0.12], e), hsL: HS.soft,
      spine: [0.06 * ex, 0, 0], chest: [0.05 * ex - 0.03 * e, 0, 0], head: [0.12 * ex - 0.03, 0, 0.06 * e], hipY: -0.02 * ex,
      expr: c.seg.expr || {} }), groove(c, 0.2));
  },
  // amazed: both open hands lift in front of the chest, slight lean back, eyes up toward the light
  amazed: (c) => {
    const e = env3(c, 0.35, 0.35);
    return addG(P({ hl: L3(A.DOWN, [0.3, 0.02, 0.62], e), hr: L3(M(A.DOWN), M([0.3, 0.02, 0.62]), e), pl: POLE.down, pr: M(POLE.down), hsL: HS.open, hsR: HS.open,
      spine: [-0.07 * e, 0, 0], chest: [-0.06 * e, 0, 0], head: [-0.2 * e, 0, 0.04 * e], hipY: 0.01 * e,
      expr: c.seg.expr || {} }), groove(c, 0.15));
  },
  // curious: lean in toward the idea, head tilt, one hand at the chin
  curious: (c) => {
    const e = env3(c, 0.4, 0.3);
    return addG(P({ hr: L3(M(A.DOWN), M([-0.26, -0.15, 0.5]), e), pr: M(POLE.down), hsR: HS.soft, hl: L3(A.DOWN, [-0.22, -0.48, 0.42], e), pl: POLE.down, hsL: HS.soft,
      spine: [0.1 * e, 0, 0], chest: [0.05 * e, 0.05 * e, 0], head: [0.04 * e, 0.06 * e, 0.16 * e],
      expr: c.seg.expr || {} }), groove(c, 0.2));
  },
  // cute recovery after a stumble: pat the chest, small embarrassed laugh bounce, head tilt
  recover: (c) => {
    const e = env3(c, 0.25, 0.3), pat = Math.max(0, Math.sin(c.lt * 9)) * (1 - sstep(0.6, 1.0, c.lt));
    const laugh = Math.abs(Math.sin(c.lt * 7)) * (1 - sstep(0.8, 1.4, c.lt));
    return addG(P({ hr: L3(M(A.DOWN), M([-0.26 + 0.03 * pat, -0.38, 0.44 + 0.04 * pat]), e), pr: M(POLE.down), hsR: HS.open, hl: L3(A.DOWN, [0.3, -0.7, 0.3], e), pl: POLE.down, hsL: HS.soft,
      spine: [0.04 * laugh, 0, 0], head: [0.05 * laugh, 0.05, 0.12 * e], hipY: -0.015 * laugh,
      expr: c.seg.expr || {} }), groove(c, 0.2));
  },
  // balance (layer normalization): arms out to the sides, a gentle seesaw that settles to centre
  balance: (c) => {
    const e = env3(c, 0.3, 0.3), d = c.seg.t1 - c.seg.t0, damp = 1 - sstep(0, d * 0.85, c.lt);
    const sw = Math.sin(c.lt * 5.2) * damp;
    return addG(P({ hl: L3(A.DOWN, [0.92, -0.08 + 0.18 * sw, 0.22], e), hr: L3(M(A.DOWN), M([0.92, -0.08 - 0.18 * sw, 0.22]), e), pl: POLE.down, pr: M(POLE.down), hsL: HS.open, hsR: HS.open,
      spine: [0.02 * e, 0, 0.09 * sw * e], chest: [0, 0, 0.05 * sw * e], head: [0, 0, -0.06 * sw * e], hipX: 0.03 * sw * e, expr: c.seg.expr || {} }), groove(c, 0.15));
  },
  // ---- v7 board reactions (TEACH framing: the board is on screen-right = the performer's left).
  // seg.board === false keeps the head on camera. Hands stay in front of the torso, never over the face.
  // surprised take at the board: tiny anticipation dip, head snaps to the board, both open hands pop up in
  // front of the chest, small lean back; later turns back to camera, still amazed
  boardWow: (c) => {
    const d = c.seg.t1 - c.seg.t0, lt = c.lt, e = env3(c, 0.18, 0.3);
    const snap = sstep(0.06, 0.2, lt), tb = Math.min(1.3, d * 0.55), back = 1 - sstep(tb, tb + 0.35, lt);
    const look = c.seg.board === false ? 0 : snap * back;
    const dip = Math.sin(Math.min(1, lt / 0.22) * Math.PI) * (lt < 0.22 ? 1 : 0);
    const hand = L3([0.16, -0.05, 0.6], [0.2, 0.12, 0.55], snap * back);
    return addG(P({ hl: L3(A.DOWN, hand, e), hr: L3(M(A.DOWN), M(hand), e), pl: POLE.down, pr: M(POLE.down), hsL: HS.open, hsR: HS.open,
      spine: [-0.09 * snap * back - 0.03 * e + 0.05 * dip, 0.08 * look, 0], chest: [-0.05 * e, 0.2 * look, 0], head: [-0.07 * e, 0.42 * look, 0.05 * e], hipY: -0.035 * dip,
      expr: c.seg.expr || {} }), groove(c, 0.15));
  },
  // enthusiastic: claps on every beat while bouncing, looking at the board, then points at it ("look!")
  boardCheer: (c) => {
    const d = c.seg.t1 - c.seg.t0, lt = c.lt, e = env3(c, 0.2, 0.3), ph = c.lb % 1;
    const pt = sstep(d * 0.62, d * 0.62 + 0.25, lt);
    const sep = 0.04 + 0.34 * Math.sin(Math.PI * Math.min(1, ph * 1.4)) ** 2;
    const clapL = [-0.3 + sep, -0.22, 0.62];
    const look = c.seg.board === false ? 0 : 1;
    return addG(P({ hl: L3(A.DOWN, L3(clapL, [0.82, 0.3, 0.45], pt), e), hr: L3(M(A.DOWN), M(L3(clapL, [0.25, -0.3, 0.45], pt)), e), pl: POLE.down, pr: M(POLE.down),
      hsL: pt > 0.5 ? HS.point : HS.open, hsR: pt > 0.5 ? HS.fist : HS.open,
      spine: [0.03 * e, 0.06 * look, 0], chest: [0, (0.12 + 0.12 * pt) * look * e, 0], head: [0.04 * Math.abs(Math.sin(c.lb * Math.PI)) * e, (0.3 + 0.15 * pt) * look * e, 0.08 * e],
      hipY: -0.03 * Math.abs(Math.sin(c.lb * Math.PI)) * e, expr: c.seg.expr || {} }), groove(c, 0.55));
  },
  // motivated ("hwaiting!"): a glance at the board, then both fists pull down to the waist with a nod on
  // every second beat
  hwaiting: (c) => {
    const lt = c.lt, e = env3(c, 0.25, 0.3), glance = (1 - sstep(0.35, 0.65, lt)) * (c.seg.board === false ? 0 : 1);
    const k = (c.lb / 2) % 1, pull = sstep(0.0, 0.18, k) * (1 - sstep(0.55, 0.95, k)) * sstep(0.5, 0.7, lt);
    const fist = L3([-0.18, -0.28, 0.58], [0.06, -0.72, 0.42], pull);
    return addG(P({ hl: L3(A.DOWN, fist, e), hr: L3(M(A.DOWN), M(fist), e), pl: POLE.down, pr: M(POLE.down), hsL: HS.fist, hsR: HS.fist,
      spine: [0.06 * pull * e, 0.06 * glance, 0], chest: [0.04 * pull * e, 0.18 * glance, 0], head: [0.12 * pull * e, 0.38 * glance, 0.04 * e], hipY: -0.04 * pull * e,
      expr: c.seg.expr || {} }), groove(c, 0.35));
  },
  // impressed: hand at the chin, head turned to the board, slow nods, the other arm folded under
  boardNod: (c) => {
    const e = env3(c, 0.35, 0.3), look = c.seg.board === false ? 0 : 1, nod = Math.max(0, Math.sin(c.lt * 4.2)) * sstep(0.4, 0.8, c.lt);
    return addG(P({ hr: L3(M(A.DOWN), M([-0.26, -0.15, 0.5]), e), pr: M(POLE.down), hsR: HS.soft, hl: L3(A.DOWN, [-0.24, -0.5, 0.42], e), pl: POLE.down, hsL: HS.soft,
      spine: [0.04 * e, 0.06 * look * e, 0], chest: [0, 0.18 * look * e, 0], head: [0.1 * nod * e, 0.4 * look * e, 0.1 * e],
      expr: c.seg.expr || {} }), groove(c, 0.2));
  },
  // soft idle for reaction shots: weight shifts, breathing, gentle sway, hands relaxed
  react: (c) => {
    const sw = Math.sin(c.lt * 1.6), br = Math.sin(c.lt * 2.2);
    return addG(P({ hl: [0.18, -0.92, 0.12 + 0.02 * br], hr: [-0.18, -0.92, 0.12 - 0.02 * br], hsL: HS.soft, hsR: HS.soft,
      spine: [0.01 * br, 0.03 * sw, 0], head: [0, 0.04 * sw, 0.06], hipX: 0.025 * sw, expr: c.seg.expr || {} }), groove(c, 0.25));
  },
  // before the slide: look down the slope, hesitate, knees bend, arms out
  peek: (c) => {
    const u = sstep(0, c.seg.t1 - c.seg.t0, c.lt);
    return P({ hl: [0.75, -0.2 + 0.1 * u, 0.4], hr: [-0.75, -0.2 + 0.1 * u, 0.0], pl: POLE.down, pr: M(POLE.down), hsL: HS.open, hsR: HS.open,
      spine: [0.12 + 0.1 * u, 0, -0.06 * u], chest: [0.05, 0.25, 0], head: [0.35 - 0.15 * u, 0.55, 0], hipY: -0.06 - 0.12 * u, hipRot: [0, 0.15, 0],
      expr: u < 0.5 ? { surprised: 0.55 } : { happy: 0.3, surprised: 0.3 } });
  },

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
    const d = c.seg.t1 - c.seg.t0, u = Math.min(1, c.lt / d);
    const speed = Math.sin(u * Math.PI); // 0 at start/end, max mid-slope
    const s1 = Math.sin(c.t * 2.3), s2 = Math.sin(c.t * 1.7 + 1);
    const end = sstep(0.82, 1.0, u);
    return P({ hl: [0.9, 0.05 + 0.12 * s1 + 0.15 * speed, 0.35], hr: [-0.88, 0.1 - 0.12 * s1 + 0.1 * speed, 0.28], hsL: HS.open, hsR: HS.open, pl: POLE.down, pr: M(POLE.down),
      spine: [0.14 + 0.08 * speed, 0, -0.14 * speed + 0.04 * s2], chest: [0.04, 0.3, -0.04 * speed], head: [0.08, 0.7 - 0.3 * end, 0.05 * speed],
      hipY: -0.13 - 0.08 * speed + 0.06 * end, hipRot: [0, 0.18, 0],
      expr: c.seg.expr || { happy: 0.5 + 0.3 * speed, surprised: 0.4 * speed } });
  },
  stumble: (c) => {
    const u = smooth(c.lt / 0.35);
    return P({ hl: [0.15, lerp(-0.9, 0.1, u), lerp(0.05, 0.75, u)], hr: [-0.15, lerp(-0.9, 0.1, u), lerp(0.05, 0.75, u)], pl: POLE.down, pr: M(POLE.down), hsL: HS.open, hsR: HS.open,
      spine: [-0.15 * u, 0, 0], chest: [-0.1 * u, 0, 0], head: [-0.12 * u, 0, 0.1 * u], hipY: -0.06 * u, expr: c.seg.expr || { surprised: 0.85 } });
  },
  point: (c) => {
    const tw = c.seg.target ? turnToward(c, c.seg.target, 'R') : { v: [-0.3, 0.25, 0.9], rot: {} };
    return addG(P({ hr: tw.v, pr: [-0.4, -0.85, -0.2], hl: A.HIP, pl: POLE.out, hsR: HS.point, hsL: HS.relax, ...tw.rot, expr: c.seg.expr || { happy: 0.4 } }), groove(c, 0.6));
  },
  reach: (c) => {
    const lift = smooth(c.lt / 0.8);
    const tw = c.seg.target ? turnToward(c, c.seg.target, 'R') : null;
    const hr = tw ? H3([-0.2, -0.6, 0.6], tw.v, lift) : [-0.25, 0.1 + 0.6 * lift, 0.85 - 0.3 * lift];
    const rot = tw ? Object.fromEntries(Object.entries(tw.rot).map(([k2, v]) => [k2, Array.isArray(v) ? v.map((q) => q * lift) : v * lift])) : {};
    return addG(P({ hl: [0.25, 0.1 + 0.5 * lift, 0.85 - 0.3 * lift], hr, pl: POLE.down, pr: M(POLE.down), hsL: HS.open, hsR: HS.open, head: [-0.2 * lift, 0, 0], spine: [-0.06 * lift, 0, 0], ...rot, expr: c.seg.expr || { happy: 0.4 } }), groove(c, 0.3));
  },
  // look back over the right shoulder: hips/torso/head rotate toward the past, arm extends side-back
  lookback: (c) => {
    const u = smooth(c.lt / 0.9);
    return addG(P({ hipRot: [0, -0.15 * u, 0], spine: [0, -0.18 * u, 0], chest: [0, -0.25 * u, 0], neck: [0, -0.2 * u, 0], head: [0.05, -0.45 * u, 0.04],
      hr: H3([-0.15, -0.95, 0.06], [-0.85, -0.12, -0.12], u), pr: [-0.3, -0.9, -0.3], hl: A.CHEST, hsR: HS.point, hsL: HS.soft, hipX: -0.03 * u, expr: c.seg.expr || { sad: 0.45 } }), groove(c, 0.15));
  },
  freeze: (c) => {
    const br = 0.012 * Math.sin(c.lt * 2.2);
    const kind = c.seg.pose || 'reachUp';
    if (kind === 'lookBack') return P({ hipRot: [0, -0.12, 0], spine: [br, -0.15, 0], chest: [0, -0.22, 0], neck: [0, -0.2, 0], head: [0.08, -0.4, 0.06], hr: [-0.8, -0.35, -0.12], pr: [-0.3, -0.9, -0.3], hl: A.CHEST, hsR: HS.soft, hsL: HS.soft, expr: c.seg.expr || { sad: 0.3 } });
    if (kind === 'heart') return P({ spine: [br, 0, 0], hl: [-0.25, -0.15, 0.75], hr: [0.25, -0.15, 0.75], pl: [0.8, -0.5, 0], pr: [-0.8, -0.5, 0], hsL: HS.claw, hsR: HS.claw, head: [0, 0, 0.14], expr: c.seg.expr || { happy: 0.9 } });
    if (kind === 'hit') { // drop hit: sharp low V with fists, chest up, chin lifted, weight down
      return P({ spine: [-0.08 + br, 0, 0], chest: [-0.1, 0, 0], head: [-0.12, 0, 0], hipY: -0.07,
        hl: [0.62, -0.7, 0.22], hr: M([0.62, -0.7, 0.22]), pl: POLE.down, pr: M(POLE.down), hsL: HS.fist, hsR: HS.fist, expr: c.seg.expr || { happy: 0.4 } });
    }
    if (kind === 'palm') { // open palm offered toward the partner (side 'L' mirrors)
      const L = c.seg.side === 'L';
      const fwdHand = [0.12, -0.02, 0.92], chest = [-0.28, -0.42, 0.45];
      return P({ spine: [br, 0, 0], hl: L ? fwdHand : chest, hr: L ? M(chest) : M(fwdHand), pl: POLE.down, pr: M(POLE.down), hsL: L ? HS.open : HS.soft, hsR: L ? HS.soft : HS.open, head: [0.02, 0, L ? -0.08 : 0.08], chest: [-0.03, 0, 0], expr: c.seg.expr || { happy: 0.7, surprised: 0.2 } });
    }
    if (kind === 'wake') return P({ spine: [0.22 + br, 0, 0], chest: [0.08, 0, 0], head: [-0.12, 0.1, 0.12], hl: [-0.3, -0.4, 0.5], hr: [0.2, -0.1, 0.62], hsL: HS.soft, hsR: HS.open, hipY: -0.22, expr: c.seg.expr || { relaxed: 0.5, surprised: 0.15 } });
    if (kind === 'curl') return P({ spine: [0.35 + br, 0, 0], chest: [0.2, 0, 0], head: [0.4, 0, 0], hl: [-0.3, -0.35, 0.5], hr: [0.3, -0.35, 0.5], hsL: HS.fist, hsR: HS.fist, hipY: -0.25, expr: { sad: 0.4, relaxed: 0.3 } });
    if (kind === 'hold') return P({ spine: [br, 0, 0], hl: [-0.1, -0.25, 0.7], hr: [0.1, -0.2, 0.72], pl: POLE.down, pr: M(POLE.down), hsL: HS.open, hsR: HS.open, head: [0.1, 0, 0], expr: c.seg.expr || { surprised: 0.4 } });
    return P({ spine: [-0.05 + br, 0.1, 0], chest: [-0.06, 0.08, 0], head: [-0.3, 0.1, 0.08], hr: [-0.25, 0.92, 0.25], pr: [-0.6, -0.3, -0.6], hl: [-0.3, -0.45, 0.4], pl: [0.7, -0.5, -0.2], hsR: HS.open, hsL: HS.soft, wrist: 0.25, expr: c.seg.expr || { relaxed: 0.4 } });
  },
};
