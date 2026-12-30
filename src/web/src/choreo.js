// Semantic choreography engine.
//  * Routines: 8-count (or N-beat) keyframed dance phrases — arm hits on the beat, hand shapes,
//    torso/hip isolations and explicit footwork (feet planted between steps => no sliding).
//  * Locomotion moves: walk / backwalk / goto (wander) / leap (overshoot) / spin / slide (ride
//    the loss surface along the real gradient-descent path) / stumble.
//  * Ground can be the flat stage or the 3D loss terrain (feet + root follow its height).
import * as THREE from 'three';
import { FootPlan } from './character.js';
import { faceAt } from './face.js';
import { planTravel, planPivot, commit, lowerGait } from './gait.js';
import { stepSwingY, stepSwingXZ } from './motion/ground.js';
// idol-ground-contact: foot yaw relative to the body, from the yaw the foot was planted with (motion-fix songs only;
// clamped to +-50 deg so a lagging foot never looks broken)
let PLANT_YAW = false;
export function setPlantYaw(on) { PLANT_YAW = !!on; }
function plantYaw(f, bodyYaw) {
  if (!PLANT_YAW || f.yaw === undefined) return 0;
  let d = f.yaw - bodyYaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  return Math.max(-0.87, Math.min(0.87, d));
}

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
const clampU = (x) => Math.max(0, Math.min(1, x));
const NEAR = [0.16, -0.82, -0.55]; // elbow hangs beside the ribs and points back
const HIPF = [0.36, -0.5, 0.22];
const POLE = { out: [0.92, -0.25, -0.22], down: [0.3, -0.9, -0.2], back: [0.4, -0.3, -0.9], up: [0.5, 0.5, -0.6], fwd: [0.4, -0.5, 0.6] };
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
  // SHORTCUT signature: DOWN (palms press the barrier down), UP (hands climb past the shoulders: faster), OPEN (the route
  // opens to both sides), SAME (both hands level, side by side: equal). Two beats each; the second beat is the accent's
  // follow-through. Weight changes sides on every word and the chest rotates against the hips. `phase` starts it on any word.
  shortcut8: {
    n: 8, travel: [0, 0],
    steps: [[0, 'R', [-0.3, 0.04], 0.07], [1, 'L', [0.0, 0.1], 0.05], [2, 'L', [0.32, 0.02], 0.08], [3, 'R', [0.02, 0.1], 0.05], [4, 'R', [-0.34, 0.16], 0.07], [5, 'L', [0.3, 0.16], 0.05], [6, 'L', [0.14, 0.0], 0.05], [7, 'R', [-0.14, 0.0], 0.04]],
    keys: [
      k(0, { l: [0.16, -0.4, 0.8], r: M([0.2, -0.46, 0.76]), ls: 'open', rs: 'open', lp: POLE.down, rp: M(POLE.down), hr: [0, 0.12, 0.05], sp: [0.12, -0.08, 0], ch: [0.12, -0.16, 0.05], hd: [0.12, 0.1, 0.05], hy: -0.1, hx: -0.06 }),
      k(1, { l: [0.2, -0.56, 0.7], r: M([0.2, -0.56, 0.7]), ls: 'open', rs: 'open', lp: POLE.down, rp: M(POLE.down), hr: [0, -0.06, 0], sp: [0.1, 0, 0], ch: [0.1, 0.06, 0], hd: [0.02, -0.08, -0.05], hy: -0.13, hx: 0.01 }),
      k(2, { l: [0.36, 0.78, 0.4], r: M([0.4, 0.3, 0.62]), ls: 'open', rs: 'open', lp: POLE.down, rp: M(POLE.down), hr: [0, -0.12, -0.06], sp: [-0.04, 0.08, 0], ch: [-0.12, 0.18, 0.07], hd: [-0.12, 0.12, 0.08], hy: -0.01, hx: 0.06 }),
      k(3, { l: [0.4, 0.56, 0.58], r: M([0.36, 0.84, 0.32]), ls: 'open', rs: 'open', lp: POLE.down, rp: M(POLE.down), hr: [0, 0.1, 0.05], sp: [-0.04, -0.08, 0], ch: [-0.14, -0.16, -0.06], hd: [-0.14, -0.12, -0.08], hy: 0.0, hx: -0.02 }),
      k(3.6, { l: [-0.12, -0.12, 0.66], r: M([-0.12, -0.22, 0.6]), ls: 'soft', rs: 'soft', lp: POLE.down, rp: M(POLE.down), sp: [0.06, 0, 0], ch: [0.1, 0, 0], hd: [0.06, 0, 0], hy: -0.08, e: 'flow' }),
      k(4, { l: [0.84, 0.12, 0.42], r: M([0.84, 0.12, 0.42]), ls: 'open', rs: 'open', lp: POLE.down, rp: M(POLE.down), hr: [0, 0.08, 0], sp: [-0.05, 0, 0], ch: [-0.12, 0.06, 0], hd: [-0.1, 0.1, 0.06], hy: -0.06, hx: -0.03 }),
      k(5, { l: [0.88, 0.24, 0.3], r: M([0.88, 0.02, 0.36]), ls: 'open', rs: 'open', lp: POLE.down, rp: M(POLE.down), hr: [0, -0.08, 0.04], sp: [-0.05, 0, 0.04], ch: [-0.1, -0.1, 0.08], hd: [-0.06, -0.12, -0.08], hy: -0.05, hx: 0.05, e: 'flow' }),
      k(6, { l: [0.3, -0.16, 0.78], r: M([0.3, -0.16, 0.78]), ls: 'open', rs: 'open', lp: POLE.down, rp: M(POLE.down), hr: [0, 0.06, 0], sp: [0.05, 0, 0], ch: [0.04, 0.1, 0], hd: [0.02, 0.14, 0.1], hy: -0.07, hx: 0.03 }),
      k(7, { l: [0.32, -0.2, 0.74], r: M([0.32, -0.2, 0.74]), ls: 'open', rs: 'open', lp: POLE.down, rp: M(POLE.down), hr: [0, -0.06, 0], sp: [0.05, 0, 0], ch: [0.04, -0.1, 0], hd: [0.02, -0.14, -0.1], hy: -0.09, hx: -0.03 }),
    ],
  },
  // the same four words in one beat each (final hook). SAME closes the bar.
  shortcut4: {
    n: 4, travel: [0, 0],
    steps: [[0, 'R', [-0.3, 0.04], 0.07], [1, 'L', [0.3, 0.04], 0.07], [2, 'R', [-0.32, 0.16], 0.06], [3, 'R', [-0.14, 0.02], 0.05]],
    keys: [
      k(0, { l: [0.16, -0.4, 0.8], r: M([0.2, -0.46, 0.76]), ls: 'open', rs: 'open', lp: POLE.down, rp: M(POLE.down), hr: [0, 0.12, 0.05], sp: [0.12, -0.08, 0], ch: [0.12, -0.16, 0.05], hd: [0.1, 0.1, 0.05], hy: -0.11, hx: -0.05 }),
      k(1, { l: [0.36, 0.78, 0.4], r: M([0.4, 0.5, 0.56]), ls: 'open', rs: 'open', lp: POLE.down, rp: M(POLE.down), hr: [0, -0.12, -0.06], sp: [-0.04, 0.08, 0], ch: [-0.12, 0.18, 0.07], hd: [-0.12, 0.12, 0.08], hy: -0.01, hx: 0.05 }),
      k(2, { l: [0.84, 0.12, 0.42], r: M([0.84, 0.12, 0.42]), ls: 'open', rs: 'open', lp: POLE.down, rp: M(POLE.down), hr: [0, 0.08, 0], sp: [-0.05, 0, 0], ch: [-0.12, 0.06, 0], hd: [-0.1, 0.1, 0.06], hy: -0.06, hx: -0.03 }),
      k(3, { l: [0.3, -0.16, 0.78], r: M([0.3, -0.16, 0.78]), ls: 'open', rs: 'open', lp: POLE.down, rp: M(POLE.down), hr: [0, 0.06, 0], sp: [0.05, 0, 0], ch: [0.04, 0.1, 0], hd: [0.02, 0.14, 0.1], hy: -0.08, hx: 0.02 }),
    ],
  },
  // counting rap: a hand counts beside the face while the body keeps a side-to-side groove (seg.count = fingers up, 1..5)
  count4: {
    n: 4, travel: [0, 0],
    steps: [[0, 'R', [-0.24, 0.05], 0.06], [1, 'L', [0.03, 0.08], 0.04], [2, 'L', [0.26, 0.05], 0.06], [3, 'R', [-0.03, 0.08], 0.04]],
    keys: [
      k(0, { l: [0.3, -0.62, 0.42], r: M([0.36, 0.16, 0.56]), ls: 'soft', rs: 'open', lp: POLE.out, rp: M(POLE.down), hr: [0, 0.12, 0.05], ch: [0.02, -0.18, 0.05], hd: [0.02, 0.12, 0.08], hy: -0.05, hx: -0.05 }),
      k(1, { l: [0.36, -0.5, 0.52], r: M([0.3, 0.04, 0.62]), ls: 'soft', rs: 'open', lp: POLE.out, rp: M(POLE.down), hr: [0, -0.04, 0], ch: [0.08, 0, 0], hd: [0.08, 0.02, -0.04], hy: -0.08 }),
      k(2, { l: [0.62, -0.28, 0.6], r: M([0.4, 0.2, 0.52]), ls: 'open', rs: 'open', lp: POLE.down, rp: M(POLE.down), hr: [0, -0.12, -0.05], ch: [-0.02, 0.16, -0.05], hd: [-0.02, -0.12, -0.08], hy: -0.04, hx: 0.06 }),
      k(3, { l: [0.4, -0.5, 0.5], r: M([0.3, 0.06, 0.6]), ls: 'soft', rs: 'open', lp: POLE.out, rp: M(POLE.down), hr: [0, 0.04, 0], ch: [0.08, 0, 0], hd: [0.08, 0, 0.03], hy: -0.08 }),
    ],
  },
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

// ---------------- stroll: continuous walking ----------------
// `walk` plants a foot in half a beat and then waits, with the root at the mean of the feet, so the body stops and
// starts. `stroll` moves the root at a steady speed and derives every foothold from that path. It is a pure function
// of time (seek-safe) and is already mid-stride at a cut.
//   stride: metres per step, pace: seconds per step, stop: seconds of slowing down at the end, endYaw: curved path,
//   go/rest: seconds standing before/after the walk, turnAt: [start, duration]; a negative stride backs away
//   phase: 0..1 offset of the first footfall, lead: side of that footfall
const SW = 0.76; // swing time in steps (38% of the two-step cycle)
export function strollPlan(s, stance) {
  const T = s.pace || 0.56, v = (s.stride || 0.34) / T, dt = 1 / 120, a = s.t0 - 1.5, n = Math.ceil((s.t1 - s.t0 + 3) / dt);
  const y0 = s.yaw ?? 0, y1 = s.endYaw ?? y0, stop = s.stop || 0;
  const go = s.go || 0, [ta, td] = s.turnAt || [0, s.t1 - s.t0]; // go: stand still first; turnAt: [start, duration] of the turn
  const yaw = (t) => lerp(y0, y1, smooth((t - s.t0 - ta) / td));
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const speed = (t) => v * (stop ? clamp01((s.t1 - (s.rest || 0) - t) / stop) : 1) * (go ? clamp01((t - s.t0 - go) / 0.12) : 1);
  const xs = [[0, 0]];
  for (let i = 1; i <= n; i++) { const t = a + (i - 0.5) * dt, d = speed(t) * dt, q = xs[i - 1]; xs.push([q[0] + Math.sin(yaw(t)) * d, q[1] + Math.cos(yaw(t)) * d]); }
  const raw = (t) => { const f = Math.min(n - 1e-6, Math.max(0, (t - a) / dt)), i = Math.floor(f); return [lerp(xs[i][0], xs[i + 1][0], f - i), lerp(xs[i][1], xs[i + 1][1], f - i)]; };
  const o = raw(s.t0), at = s.at, pos = (t) => { const q = raw(t); return [at[0] + q[0] - o[0], at[1] + q[1] - o[1]]; };
  const tk0 = s.t0 - (s.phase ?? 0.3) * T, leadL = (s.lead || 'L') === 'L', w = stance * 0.8;
  const hold = (k, sg) => { const m = tk0 + (k + 1 - SW / 2) * T, q = pos(m), y = yaw(m); return { p: [q[0] + Math.cos(y) * w * sg, q[1] - Math.sin(y) * w * sg], y }; };
  const foot = (t, side) => {
    const sg = side === 'L' ? 1 : -1, off = (side === 'L') === leadL ? 0 : 1;
    const k = Math.floor(((t - tk0) / T - off) / 2) * 2 + off, x = (t - tk0) / T - k, h = hold(k, sg);
    if (x <= 2 - SW) return { pos: h.p, yaw: h.y, lift: 0, pitch: 0, swing: -1 };
    const u = (x - 2 + SW) / SW, e = smooth(u), g = hold(k + 2, sg), d = Math.hypot(g.p[0] - h.p[0], g.p[1] - h.p[1]);
    const amt = Math.min(1, d / 0.3);
    return { pos: [lerp(h.p[0], g.p[0], e), lerp(h.p[1], g.p[1], e)], yaw: lerp(h.y, g.y, e), lift: 0.045 * amt * Math.sin(Math.PI * u) ** 2 + 0.024 * amt * Math.sin(Math.PI * u), pitch: 0.1 * amt * Math.sin(Math.PI * u), swing: u };
  };
  // gait: +1 left foot fully forward, -1 right; side: +1 weight over the left foot. Both fade out while stopping.
  const cyc = (t) => { const p = Math.PI * ((t - tk0) / T - (leadL ? 0 : 1)), m = speed(t) / v; return { gait: Math.cos(p) * m, side: Math.sin(p) * m }; };
  return { pos, yaw, foot, cyc };
}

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
        let dY = s.yaw - P.cur.yaw; while (dY > Math.PI) dY -= 2 * Math.PI; while (dY < -Math.PI) dY += 2 * Math.PI;
        if (PLANT_YAW && Math.abs(dY) > 1.75) { // a big turn in place is two stepped pivots, never a crossed-feet swap
          const y0 = P.cur.yaw, mid = y0 + dY / 2, d = Math.min(bl, 0.5), first = dY > 0 ? 'L' : 'R';
          P.setYaw(s.t0 + d, mid); P.settle(s.t0, d, P.cur.pos, mid, first); // body yaw lands with the second foot
          P.setYaw(s.t0 + 2 * d, y0 + dY); P.settle(s.t0 + d, d, P.cur.pos, y0 + dY, first);
        } else {
          P.setYaw(s.t0 + 0.25, s.yaw);
          P.settle(s.t0, Math.min(bl, 0.5), P.cur.pos, s.yaw);
        }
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
            // seg.cut: the cue starts on a cut, so no step may begin in the previous shot
            P.step(s.cut ? Math.max(tb - sw * 0.55, s.t0 + 0.001) : tb - sw * 0.55, sw * 0.9, foot, W(xx, z, home), lift ?? 0.06);
          }
          home = W(R.travel[0], R.travel[1] * (s.scale || 1), home);
          P.cur.pos = home.slice();
        }
        // where the routine ends: center between feet
        P.cur.pos = [(P.cur.L[0] + P.cur.R[0]) / 2, (P.cur.L[1] + P.cur.R[1]) / 2];
      } else if (s.move === 'stroll') {
        if (!s.at) s.at = P.cur.pos.slice();
        const G = s._stroll = strollPlan({ ...s, yaw }, stc);
        P.cur.L = G.foot(s.t1, 'L').pos; P.cur.R = G.foot(s.t1, 'R').pos;
        P.cur.pos = G.pos(s.t1); P.setYaw(s.t1 - 0.002, G.yaw(s.t1), true);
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
      } else if (s.move === 'travel' || s.move === 'pivot') { // continuous gait (gait.js)
        s._gait = s.move === 'travel' ? planTravel(s, P, stc, bl) : planPivot(s, P, stc);
        commit(s._gait, P); P.setYaw(s.t1, s._gait.endYaw, true);
      } else if (s.move === 'stairs' && this.grounds.__surfaces && this.grounds.__surfaces.stairs[s.surface]) {
        // idol-ground-contact: step-over-step on tread centres (one tread per beat); the trailing foot joins on the
        // last tread. Faces up or down the flight; s.lateral offsets the path across the flight (stair frame, m).
        const SF = this.grounds.__surfaces, stS = SF.stairs[s.surface], up = s.to > s.from;
        const yawS = stS.yaw + (up ? 0 : Math.PI), lfS = P.left(yawS);
        if (Math.abs(yawS - P.cur.yaw) > 1e-3) P.setYaw(s.t0, yawS);
        let k = s.from, joined = false;
        const place = (kk, side) => {
          // the whole sole must sit on the tread (ankle ~6 cm in front of the heel, toe up to ~21 cm ahead): clamp the
          // authored along-offset per tread and walking direction, else toes go into the next riser / heels hang off
          const tr = SF.tread(s.surface, kk), half = tr ? tr.depth / 2 : 0.2, BACK = 0.06, FWD = 0.215, M = 0.01; // FWD covers the male shoes (HAEON/YUL ~21 cm ankle-to-toe)
          const lo = up ? -half + BACK + M : -half + FWD + M, hi = up ? half - FWD - M : half - BACK - M;
          const al = lo <= hi ? Math.min(hi, Math.max(lo, s.along || 0)) : (lo + hi) / 2;
          const c = SF.onTread(s.surface, kk, s.lateral || 0, al), sg = side === 'L' ? 1 : -1;
          return [c[0] + lfS[0] * stc * sg, c[1] + lfS[1] * stc * sg];
        };
        bts.forEach((b) => {
          if (joined || b + sw > s.t1) return;
          const side = P.cur.next;
          if (k !== s.to) k += up ? 1 : -1; else joined = true;
          P.step(b - sw * 0.6, sw * 1.25, side, place(k, side), 0.05);
          P.cur.next = side === 'L' ? 'R' : 'L';
          // body centre for later turns/settles: the tread centre on a narrow tread (a pivot there keeps both feet on
          // it in any orientation); the authored offset only on a landing
          const tk = SF.tread(s.surface, k), c = SF.onTread(s.surface, k, s.lateral || 0, tk && tk.depth > 0.6 ? s.along || 0 : 0); P.cur.pos = [c[0], c[1]];
        });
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
    if (seg && seg._gait) {
      const g = lowerGait(seg._gait, t, this.idol.legLen);
      if (seg.ground) { const y = this.ground(seg, ...g.root); g.rootY = y; g.feet.L[1] += y; g.feet.R[1] += y; }
      return g;
    }
    if (seg && seg._stroll) {
      const G = seg._stroll, l = G.foot(t, 'L'), r = G.foot(t, 'R'), root = G.pos(t), yaw = G.yaw(t), c = G.cyc(t);
      const gL = this.ground(seg, ...l.pos), gR = this.ground(seg, ...r.pos), f = (q, g) => [q.pos[0], g + q.lift, q.pos[1], q.pitch, q.yaw - yaw];
      return { root, rootY: (gL + gR) / 2, yaw, hipX: 0.016 * c.side, drop: 0.012, gait: c.gait, swingL: l.swing, swingR: r.swing, air: false, feet: { L: f(l, gL), R: f(r, gR) } };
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
    // idol-ground-contact: on stepped support the swing lifts first, travels at clearance height, then sets down
    let gOverride = null;
    const gp = seg && seg.ground && this.grounds[seg.ground];
    if (gp && gp.stepAware) {
      gOverride = {};
      for (const [side, f] of [['L', fl], ['R', fr]]) {
        if (f.swing < 0 || !f.ev) continue;
        const e = f.ev, gF = gp(e.from[0], e.from[1]), gT = gp(e.to[0], e.to[1]);
        let gM = Math.max(gF, gT);
        for (let i = 1; i < 8; i++) gM = Math.max(gM, gp(lerp(e.from[0], e.to[0], i / 8), lerp(e.from[1], e.to[1], i / 8)));
        if (gM - Math.min(gF, gT) < 0.02) continue; // flat swing: keep the authored arc
        const xu = stepSwingXZ(f.swing), p = [lerp(e.from[0], e.to[0], xu), lerp(e.from[1], e.to[1], xu)];
        if (side === 'L') { feetL = p; liftL = 0; } else { feetR = p; liftR = 0; }
        gOverride[side] = stepSwingY(gF, gT, gM, f.swing, e.lift);
        gOverride[side + 'w'] = lerp(gF, gT, smooth(f.swing)); // weight-bearing height for the pelvis (continuous)
      }
    }
    let hipX = 0;
    if (fl.swing >= 0 && fr.swing < 0) hipX = -Math.sin(fl.swing * Math.PI) * 0.04;
    if (fr.swing >= 0 && fl.swing < 0) hipX = Math.sin(fr.swing * Math.PI) * 0.04;
    const air = fl.swing >= 0 && fr.swing >= 0 ? Math.min(fl.lift, fr.lift) : 0; // both feet up => jump
    const spread = Math.hypot(feetL[0] - feetR[0], feetL[1] - feetR[1]);
    const drop = Math.max(0, spread - stc * 2.2) * 0.25;
    let gL = this.ground(seg, ...feetL), gR = this.ground(seg, ...feetR);
    if (gOverride && gOverride.L !== undefined) gL = gOverride.L;
    if (gOverride && gOverride.R !== undefined) gR = gOverride.R;
    let rootY = (gL + gR) / 2;
    if (gOverride) rootY = ((gOverride.Lw ?? gL) + (gOverride.Rw ?? gR)) / 2; // not the swing apex: no pelvis bob
    return {
      root, rootY: rootY + air * 0.85, yaw, hipX, drop, swingL: fl.swing, swingR: fr.swing, air: air > 0,
      feet: { L: [feetL[0], gL + liftL, feetL[1], fl.pitch, plantYaw(fl, yaw)], R: [feetR[0], gR + liftR, feetR[1], fr.pitch, plantYaw(fr, yaw)] },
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
    if (i > 0 && c.lt < blendT && !s.calm) { // calm cues start on cuts: blending would drag in the previous shot's pose
      const p = this.segs[i - 1];
      const prev = evalMove(p, { ...c, seg: p, lt: t - p.t0, lb: c.b - this.beatF(p.t0) }, this);
      up = blendPose(prev, up, smooth(c.lt / blendT));
    }
    const out = { ...up, low, root: low.root, rootY: low.rootY, yaw: low.yaw, feet: low.feet,
      hipY: (up.hipY || 0) - (s.calm ? 0.012 : 0.04) - low.drop, hipX: low.hipX + (up.hipX || 0) };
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
};
function evalMove(s, c, ch) {
  const R = ROUTINES[s.move];
  const base = R ? routinePose(R, s, c, ch) : (MOVES[s.move] || MOVES.idle)(c);
  if (s.count) base.hsR = [s.count > 4 ? 0.02 : 0.95, ...[1, 2, 3, 4].map((i) => (s.count >= i ? 0 : 1))]; // fingers counted from the index
  if (s.expr) base.expr = { ...base.expr, ...s.expr };
  if (s.arms && ARMS[s.arms]) { const A = ARMS[s.arms](c); for (const k of Object.keys(A)) base[k] = A[k]; }
  // Relaxed duet gestures. Guide the upper arm down while keeping the
  // wrist free to offer the crystal or meet a partner's hand.
  if (s.relaxedElbows && s.move !== 'stroll') { base.pl = NEAR; base.pr = M(NEAR); }
 // Flinch at `startle` seconds into the cue: shoulders up, weight back, hands in front of the chest with the elbows
  // down, then a wary crouch. `away` twists the torso from the threat (+ = to her right).
  if (s.startle !== undefined && c.lt > s.startle) {
    const x = c.lt - s.startle, k = smooth(x / 0.15), settle = smooth((x - 0.4) / 0.6), shake = 0.008 * Math.sin(x * 41) * k * (1 - 0.6 * settle);
    const w = s.away || 0, add3 = (v, d) => (v || [0, 0, 0]).map((q, j) => q + d[j] * k);
    const hand = [0.03, -0.4 - 0.06 * settle + shake, 0.42 - 0.03 * settle];
    base.hl = H3(base.hl, hand, k); base.hr = H3(base.hr, M(hand), k); base.pl = L3(base.pl, NEAR, k); base.pr = L3(base.pr, M(NEAR), k);
    base.hsL = base.hsR = settle < 0.5 ? HS.open : HS.soft; base.shrug = 0.55 * k * (1 - 0.55 * settle);
    base.hipY = (base.hipY || 0) - (0.035 + 0.02 * settle) * k;
    base.spine = add3(base.spine, [-0.15 + 0.2 * settle, -0.1 * w, 0]); base.chest = add3(base.chest, [-0.06 + 0.06 * settle, -0.12 * w, 0]);
    base.head = add3(base.head, [0.05 - 0.02 * settle, 0.2 * w, shake * 2]);
  }
  // named face (or face timeline [[t, name], ...]) -> face-rig channels + a small head tilt
  const f = faceAt(s.face || (!s.expr && DEFAULT_FACE[s.move]) || null, c.lt);
  if (f) {
    const { tilt, ...ch } = f;
    base.expr = { ...(s.keepExpr ? base.expr : {}), ...ch, ...(base.expr && base.expr.blink ? { blink: base.expr.blink } : {}) };
    if (tilt) base.head = (base.head || [0, 0, 0]).map((v, i) => v + tilt[i]);
  }
  return base;
}

// arm overlays (seg.arms) for story props: replace only the hand targets/shapes, keep the move's body
const ARMS = {
  // Low open palms while walking up to the partner; the upper arms stay beside the body.
  welcome: c => {
    const u = smooth(c.lt / 0.7), g = c.low.gait || 0;
    return { hl: [0.18 + 0.05 * u, -0.9 + 0.12 * u, 0.12 + 0.2 * u - 0.06 * g], hr: [-0.18 - 0.05 * u, -0.9 + 0.12 * u, 0.12 + 0.2 * u + 0.06 * g], hsL: HS.soft, hsR: HS.soft, pl: NEAR, pr: M(NEAR) };
  },
  leadR: c => { const g = c.low.gait || 0; return { hr: [-0.36, -0.42 - 0.03 * g, 0.66], hsR: HS.open, pr: M(POLE.down) }; },
  leadL: c => { const g = c.low.gait || 0; return { hl: [0.36, -0.42 + 0.03 * g, 0.66], hsL: HS.open, pl: POLE.down }; }, // leading someone on: the free hand shows the way
  farewell: c => {
    const u = smooth((c.lt - .18) / .77);
    return { head: [.08, .55 * u, -.05 * u], neck: [0, .21 * u, 0], chest: [.04, .22 * u, 0], spine: [.02, .12 * u, 0] };
  },
  push: () => ({ hl: [0.2, 0.12, 0.72], hr: [-0.2, 0.12, 0.72], hsL: HS.open, hsR: HS.open }),
  book: (c) => ({ hl: [0.13, -0.32, 0.5 + 0.01 * Math.sin(c.t * 1.3)], hr: [-0.13, -0.32, 0.5], hsL: HS.soft, hsR: HS.soft }),
  hold: () => ({ hl: [0.1, -0.35, 0.45], hr: [-0.1, -0.35, 0.45], hsL: HS.soft, hsR: HS.soft }),
  holdL: () => ({ hl: [0.5, -0.78, 0.18], hsL: HS.soft }),
  holdR: () => ({ hr: [-0.5, -0.78, 0.18], hsR: HS.soft }),
  card: () => ({ hr: [-0.5, 0.12, 0.42], hsR: HS.peace }),
  stream: (c) => ({ hl: [0.3, 0.05 + 0.03 * Math.sin(c.t * 2), 0.66], hr: [-0.3, 0.05 + 0.03 * Math.sin(c.t * 2 + 1), 0.66], hsL: HS.open, hsR: HS.open }),
  chest: () => ({ hr: [0.25, -0.42, 0.42], hsR: HS.soft }),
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
  lookpalm: () => ({ hl: [0.0, -0.42, 0.5], hr: [-0.05, -0.4, 0.52], hsL: HS.open, hsR: HS.open, pl: POLE.down, pr: M(POLE.down) }),
  palmup: () => ({ hr: [-0.18, -0.2, 0.55], hsR: HS.open }),
  wait: () => ({ hr: [-0.34, -0.16, 0.6], hsR: HS.open, hl: [0.16, -0.62, 0.2], hsL: HS.soft }),
  catch: () => ({ hl: [0.08, -0.05, 0.55], hr: [-0.08, -0.05, 0.55], hsL: HS.open, hsR: HS.open }),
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
  if (c.seg && c.seg.calm) amt = 0; // storyboard opt-out: no bounce, sway or nod on the beat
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
export const MOVES = {
  stroll: (c) => {
    const g = c.low.gait || 0, a = c.seg.swing ?? 0.2;
    const pole = [0.22, -0.92, -0.25]; // the arm swings a little further forward than back, elbow never far behind the ribs
    return P({ hl: [0.17, -0.94, 0.17 - a * g], hr: [-0.17, -0.94, 0.17 + a * g], pl: pole, pr: M(pole), hsL: HS.soft, hsR: HS.soft,
      hipY: 0.006 * (1 - 2 * g * g), hipRot: [0, -0.06 * g, 0], spine: [0.02, 0.03 * g, 0], chest: [0.01, 0.08 * g, 0], head: [0, -0.04 * g, 0] });
  },
  // Watching the collector and the board. turn > 0 looks to her left (screen right). The free hand may open low.
  attend: (c) => {
    const y = c.seg.turn ?? 0.5, u = smooth(c.lt / 0.5), br = Math.sin(c.lt * 1.7), g = c.seg.gesture ? smooth((c.lt - (c.seg.delay || 0)) / 0.6) : 0;
    const left = y > 0, rest = [0.17, -0.93, 0.1], open = [0.3, -0.56, 0.5], fold = [-0.04, -0.52, 0.42];
    const near = c.seg.gesture === 'hold' ? fold : open, hand = H3(rest, near, g);
    const other = c.seg.gesture === 'hold' ? H3(rest, [0.02, -0.58, 0.4], g) : rest;
    return P({ hl: left ? hand : other, hr: M(left ? other : hand), pl: NEAR, pr: M(NEAR), hsL: HS.soft, hsR: HS.soft,
      hipX: -0.02 * Math.sign(y), spine: [0.012 * br, 0.1 * y * u, 0], chest: [0.01 * br, 0.16 * y * u, 0], neck: [0, 0.2 * y * u, 0], head: [0.05 + (c.seg.down || 0), 0.42 * y * u, 0.03 * Math.sign(y)] });
  },
  // bending down to a shorter partner, close; weight on one leg, never still. seg.down: how far (0..1)
  leanIn: (c) => {
    const k = smooth(c.lt / 0.8) * (c.seg.down ?? 1), sw = Math.sin(c.lt * 1.9) * 0.5;
    return P({ hl: [0.2, -0.9, 0.16], hr: [-0.2, -0.9, 0.14], hsL: HS.soft, hsR: HS.soft, hipY: -0.03 * k, hipX: 0.03 * sw, spine: [0.13 * k, 0.03 * sw, 0], chest: [0.1 * k, 0.03 * sw, 0], neck: [0.06 * k, 0, 0], head: [0.04 * k, 0.02 * sw, 0.05] });
  },
  // SHORTCUT. One word, one held position (seg.step). 'down' stays down: the palms press once and never come back up.
  // seg.from: the position the word starts from, so a cut does not snap.
  word: (c) => {
    const W = {
      ready: { l: [0.2, -0.86, 0.26], r: [-0.2, -0.86, 0.26], y: -0.02, sp: 0.02, ch: 0, hd: 0 },
      down: { l: [0.3, -0.76, 0.42], r: [-0.3, -0.76, 0.42], y: -0.3, sp: 0.16, ch: 0.1, hd: -0.16 },
      up: { l: [0.4, 0.72, 0.42], r: [-0.4, 0.72, 0.42], y: 0.0, sp: -0.05, ch: -0.14, hd: -0.14 },
      open: { l: [0.86, 0.14, 0.36], r: [-0.86, 0.14, 0.36], y: -0.05, sp: -0.05, ch: -0.12, hd: -0.08 },
      same: { l: [0.3, -0.2, 0.76], r: [-0.3, -0.2, 0.76], y: -0.06, sp: 0.04, ch: 0.03, hd: 0 },
    }, a = { ...W[c.seg.from || 'ready'] }, b = { ...W[c.seg.step] }, T = c.seg.over || 0.36, x = clampU((c.lt - (c.seg.delay || 0)) / T), u = smooth(x), m = c.seg.mirror ? -1 : 1, after = Math.max(0, c.lt - (c.seg.delay || 0) - T), sw = Math.sin(after * 3.0) * smooth(after / 0.5) * m, low = c.seg.step === 'down' ? 1 : 0;
    for (const k of [a, b]) if (k.y === -0.3 && c.seg.depth) { k.y = -c.seg.depth; if (c.seg.skirt) { k.l = [0.12, -0.8, 0.36]; k.r = [-0.12, -0.8, 0.36]; } }
    const dip = Math.sin(Math.PI * x) * (c.seg.step === 'up' ? -0.05 : 0.02), L = (k) => lerp(a[k], b[k], u);
    return P({ hl: H3(a.l, b.l, u), hr: H3(a.r, b.r, u), pl: POLE.down, pr: M(POLE.down), hsL: HS.open, hsR: HS.open, hipY: L('y') + dip - (low ? 0.02 * Math.abs(sw) : 0.012 * Math.abs(sw)), hipX: 0.035 * sw, hipRot: [0, 0.07 * sw, 0.03 * sw],
      spine: [L('sp'), -0.05 * sw, 0], chest: [L('ch'), 0.09 * sw, -0.04 * sw], head: [L('hd'), 0.08 * sw, 0.07 * sw] });
  },
  // "the catalyst itself": the right palm comes to rest on the heart
  heart: (c) => {
    const k = smooth((c.lt - (c.seg.delay || 0)) / 0.5), br = Math.sin(c.lt * 2.0) * 0.012;
    const o = c.seg.from === 'open'; return P({ hr: H3(o ? [-0.86, 0.14, 0.36] : [-0.2, -0.86, 0.26], [0.24, -0.27 + br * 0.3, 0.36], k), hl: H3(o ? [0.86, 0.14, 0.36] : [0.18, -0.93, 0.1], [0.18, -0.93, 0.1], k), pr: [-0.55, -0.8, 0.12], pl: NEAR, hsR: HS.soft, hsL: HS.soft, wrist: 0.05,
      spine: [0.01 + br, 0, 0], chest: [-0.04 * k + br, 0.05 * k, 0], head: [0.07 * k, -0.05 * k, 0.07 * k], hipX: 0.015 * k });
  },
  // SHORTCUT. One arm shows a direction, then the other one the way back (seg.swap: seconds of each change of side).
  bothways: (c) => {
    let u = 0; for (const [i, q] of (c.seg.swap || [0, 0.8]).entries()) { const v = smooth((c.lt - q) / 0.38); u = u * (1 - v) + (i % 2 ? -1 : 1) * v; }
    const a = Math.max(0, u), b = Math.max(0, -u), lo = [0.24, -0.56, 0.46], hi = [0.78, 0.0, 0.52];
    return addG(P({ hr: M(H3(lo, hi, a)), hl: H3(lo, hi, b), pl: POLE.down, pr: M(POLE.down), hsL: HS.open, hsR: HS.open, hipX: -0.035 * u, hipRot: [0, -0.06 * u, -0.04 * u],
      spine: [0.03, -0.08 * u, 0], chest: [-0.03, -0.14 * u, 0], head: [-0.02, -0.16 * u, 0.07 * u] }), groove(c, 0.7));
  },
  // closing pose: the outer arm opens high, the inner hand stays low toward the partner (seg.inner: 'L' | 'R')
  hero: (c) => {
    const k = smooth(c.lt / 0.45), m = c.seg.inner === 'L' ? 1 : -1, br = Math.sin(c.lt * 2.2) * 0.012, up = H3([0.3, -0.5, 0.5], [0.56, 0.74, 0.3], k), low = [0.3, -0.72, 0.36];
    return P({ hl: m > 0 ? low : up, hr: M(m > 0 ? up : low), pl: POLE.down, pr: M(POLE.down), hsL: HS.open, hsR: HS.open, hipX: 0.03 * m * k, hipRot: [0, -0.08 * m * k, 0.03 * m * k],
      spine: [-0.03 * k + br, 0.05 * m * k, 0], chest: [-0.09 * k + br, 0.08 * m * k, -0.04 * m * k], head: [-0.05 * k, 0.05 * m, 0.09 * m * k] });
  },
  // LET ME GO.
  gather: (c) => {
    const k = smooth(c.lt / .5), d = c.seg.at[0] < 0 ? 1 : -1;
    const open = c.seg.relaxedElbows ? [.16, -.88 + .1 * k, .14 + .14 * k] : d > 0 ? [.36, -.66, .36] : [.13 - .1 * k, -.7 + .19 * k, .36 + .11 * k];
    return P({ hl: open, hr: M(open), pl: c.seg.relaxedElbows ? NEAR : [.32, -.9, -.2], pr: M(c.seg.relaxedElbows ? NEAR : [.32, -.9, -.2]), hsL: HS.soft, hsR: HS.soft,
      hipX: d * .014 * k, chest: [.03 * k, .06 * d * k, 0], spine: [.03 * k, 0, -d * .03 * k], head: [.05 * k, d > 0 ? -.3 : -.2 * k, -d * .08 * k] });
  },
  plead: (c) => {
    const k = smooth(c.lt / .8);
    return P({ hl: [.17, -.93, .12], hr: H3([-.17, -.93, .12], [-.1, -.55, .6], k), pl: NEAR, pr: M(NEAR), hsR: HS.soft, hsL: HS.soft,
      hipX: -.02 * k, spine: [.04 * k, 0, 0], chest: [.03 * k, -.08 * k, 0], head: [.06, -.1, .05] });
  },
  // Both pointers of the cycle: arm level at the partner, index finger out, elbow under the arm. hand: 'L' | 'R'
  pointer: (c) => {
    const k = smooth(c.lt / 0.42), L = c.seg.hand === 'L', br = 0.012 * Math.sin(c.lt * 2.1), arm = H3([0.17, -0.93, 0.12], [0.03, -0.1 + br, 0.95], k), rest = [0.2, -0.93, 0.03], pole = [0.12, -0.98, -0.1];
    return P({ hl: L ? arm : rest, hr: M(L ? rest : arm), pl: L ? pole : NEAR, pr: M(L ? NEAR : pole), hsL: L ? HS.point : HS.soft, hsR: L ? HS.soft : HS.point,
      chest: [0.02, (L ? -0.14 : 0.14) * k, 0], spine: [0.03 * k, 0, 0], head: [0.03, 0, 0.03] });
  },
  // One arm stretched after somebody who is leaving, the whole body leaning into it.
  yearn: (c) => {
    const k = smooth((c.lt - (c.seg.delay || 0)) / 0.55), sh = 0.006 * Math.sin(c.lt * 19) * k;
    return P({ hr: H3([-0.17, -0.93, 0.12], [-0.06, -0.24 + sh, 0.9], k), hl: H3([0.17, -0.93, 0.12], [-0.02, -0.45, 0.4], k), pl: NEAR, pr: M([0.14, -0.96, -0.15]), hsR: HS.open, hsL: HS.soft,
      hipX: -0.015 * k, spine: [0.1 * k, 0, 0], chest: [0.05 * k, 0.1 * k, 0], head: [-0.03, -0.04, 0.05] });
  },
  skyward: (c) => {
    // For a performer lying on her back (cue option recline): "forward" is the sky. One arm rises and strains for it, the other rests.
    const lt = c.lt + (c.seg.held || 0), k = smooth(lt / 0.75), strain = Math.sin(lt * 13) * 0.007 * k, grasp = smooth((lt - 0.95) / 0.3);
    return P({ hl: H3([0.12, -0.45, 0.6], [0.02 + strain, 0.05 + 0.05 * grasp, 0.985], k), hr: [-0.34, -0.72, 0.16], pl: M([-0.5, -0.8, 0]), pr: M([0.8, -0.2, -0.3]), hsL: HS.open, hsR: HS.soft,
      shrug: 0.1 * k, spine: [0, 0.03 * k, 0], chest: [0, -0.06 * k, 0], head: [0.05, 0.1, -0.05] });
  },
  keepsake: (c) => {
    // Hold the stone at the waist, then bring it in and cover it with the other hand.
    // held: seconds already spent in the pose (cut inside the gesture), lift: head raised towards us, with a small sob
    const lt = c.lt + (c.seg.held || 0), lift = c.seg.lift || 0, close = smooth((lt - .5) / 1.1), breath = Math.sin(lt * 1.6);
    return P({ hr: H3([-.06, -.54, .5], [.14, -.44, .44], close), hl: H3([.17, -.92, .12], [-.02, -.52, .43], close), pl: NEAR, pr: M(NEAR), hsR: HS.soft, hsL: HS.soft,
      hipX: -.015 + (c.seg.tug || 0) * .02 * Math.sin(lt * 5.2), spine: [.03 + .03 * close, (c.seg.tug || 0) * .09 * Math.sin(lt * 5.2), 0], chest: [.012 * breath, (c.seg.tug || 0) * .08 * Math.sin(lt * 5.2 + .5), (c.seg.tug || 0) * .05 * Math.sin(lt * 5.2)], head: [.08 + .16 * close - lift + (lift ? .02 * Math.max(0, Math.sin(lt * 9)) : 0), -.06, .05 * close], shrug: lift ? .12 + .1 * Math.max(0, Math.sin(lt * 9)) : 0 });
  },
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
  // continuous walk / turn on the spot (gait.js): counter-swinging arms, shoulders against hips, soft elbows
  travel: (c) => {
    const g = c.low.gait ?? 0, a = c.low.gaitAmp ?? 0, sw = c.seg.swing ?? 1; // g = +1: right foot forward, left arm forward
    return addG(P({ hl: [0.2, -0.88, 0.1 + 0.34 * g * sw], hr: [-0.2, -0.88, 0.1 - 0.34 * g * sw], hsL: HS.soft, hsR: HS.soft,
      hipRot: [0, 0.09 * g, 0], spine: [0.02 + 0.03 * a, -0.06 * g, 0], chest: [0.02, -0.09 * g, 0], neck: [0, 0.03 * g, 0], head: [-0.03, 0.03 * g, 0], expr: c.seg.expr || {} }), groove(c, 0.1));
  },
  pivot: (c) => MOVES.travel(c),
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
    if (kind === 'cradle') return P({ spine:[br,0,0], hl:[.29,-.54,.68], hr:[-.06,-.55,.67], pl:POLE.down, pr:M(POLE.down), hsL:HS.soft, hsR:HS.soft });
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
