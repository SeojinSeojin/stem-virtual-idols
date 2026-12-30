// idol-partner-contact: physically plausible duet interactions. Every primitive computes explicit contact targets
// from the partners' actual bones and calibrated (wardrobe-aware) proxies, blends from the authored pose through
// approach -> contact/hold -> release, aims hands and fingers, declares its intended contact regions for the
// collision guard, sets gaze, and reports contact metrics. Storyboard: "interactions": [{type, a, b, t0, t1, ...}].
import * as THREE from 'three';
import { V, clamp, smooth, lerp } from './geom.js';

const UP = V(0, 1, 0), DOWN = V(0, -1, 0);
const HS_ = { // finger curls [thumb, index, middle, ring, little]
  clasp: [0.42, 0.42, 0.48, 0.52, 0.56], touch: [0.32, 0.02, 0.45, 0.55, 0.62], flat: [0.1, 0.04, 0.05, 0.07, 0.1],
  rest: [0.2, 0.18, 0.24, 0.3, 0.36], cup: [0.25, 0.22, 0.26, 0.3, 0.34],
};
const mixArr = (a, b, w) => a.map((v, i) => lerp(v, b[i], w));

// ---------------- skeleton helpers (world space, current pose) ----------------
export const wp = (idol, n) => idol.b(n).getWorldPosition(V());
export function axes(idol) {
  const y = idol.root.rotation.y;
  return { fwd: V(Math.sin(y), 0, Math.cos(y)), left: V(Math.cos(y), 0, -Math.sin(y)) };
}
export function eyes(idol) {
  const l = idol.b('leftEye'), r = idol.b('rightEye');
  const c = l && r ? wp(idol, 'leftEye').add(wp(idol, 'rightEye')).multiplyScalar(0.5) : wp(idol, 'head').add(V(0, 0.07, 0));
  return c.add(axes(idol).fwd.multiplyScalar(0.012));
}
export function handInfo(idol, side) {
  const S = side === 'L' ? 'left' : 'right';
  const wrist = wp(idol, S + 'Hand'), knuck = wp(idol, S + 'MiddleProximal');
  const q = idol.b(S + 'Hand').getWorldQuaternion(new THREE.Quaternion());
  const palm = DOWN.clone().applyQuaternion(idol.anat.Sqi).applyQuaternion(q).normalize();
  const fingers = knuck.clone().sub(wrist).normalize();
  const center = wrist.clone().lerp(knuck, 0.6).addScaledVector(palm, 0.012);
  const id = wp(idol, S + 'IndexDistal'), ii = wp(idol, S + 'IndexIntermediate');
  const tip = id.clone().add(id.clone().sub(ii).multiplyScalar(0.85));
  return { wrist, knuck, palm, fingers, center, tip };
}
// rest distances used to place wrists from palm/fingertip targets (model-specific proportions)
function handLens(idol, side) {
  const k = '_hl' + side; if (idol[k]) return idol[k];
  const S = side === 'L' ? 'left' : 'right', b = (n) => idol.b(n).position.length();
  const palm = b(S + 'MiddleProximal') * 0.6;
  const tip = b(S + 'IndexProximal') + b(S + 'IndexIntermediate') + b(S + 'IndexDistal') * 1.85;
  return (idol[k] = { palm, tip });
}
function proxy(idol, region) { return (idol.proxies || []).find((p) => p.region === region || p.id === region); }
function sideToward(A, B) { return B.root.position.clone().sub(A.root.position).dot(axes(A).left) >= 0 ? 'L' : 'R'; }
const facing = (A, B) => axes(A).fwd.dot(axes(B).fwd) < -0.5;
// hands used by a two-hand contact: facing pairs use mirrored hands (A right meets B left) so arms never cross;
// side-by-side pairs use their near hands.
function pickSides(s, A, B) {
  if (facing(A, B)) { const sa = s.sideA || 'R'; return { sa, sb: s.sideB || other(sa) }; }
  return { sa: s.sideA || sideToward(A, B), sb: s.sideB || sideToward(B, A) };
}
// shared forward direction of a pair; zero for a facing pair (their contact sits between them, not in front)
function pairFwd(A, B) { const f = axes(A).fwd.add(axes(B).fwd); f.y = 0; return f.length() > 0.5 ? f.normalize() : V(); }
const S_ = (s) => (s === 'L' ? 'left' : 'right');
const other = (s) => (s === 'L' ? 'R' : 'L');
function horiz(v) { v.y = 0; return v.lengthSq() > 1e-9 ? v.normalize() : V(0, 0, 1); }

// phase weight: approach (in) -> hold -> release (out); hold = full weight
// elbow pole blended from the pose's current pole by the interaction weight (an unblended pole snaps the elbow)
function setPole(pose, idol, side, dir, w) {
  const cur = idol.poleFor ? idol.poleFor(pose, side) : dir.clone();
  // rotate (not lerp) toward the new pole: a lerp between near-opposite poles passes through zero and flips the elbow
  const q = new THREE.Quaternion().setFromUnitVectors(cur.normalize(), dir.clone().normalize());
  const out = cur.clone().applyQuaternion(new THREE.Quaternion().slerp(q, clamp(w, 0, 1)));
  pose.poleWorld = { ...(pose.poleWorld || {}), [side]: out };
}

export function phase(spec, t) {
  const tin = spec.in ?? 0.6, tout = spec.out ?? 0.5;
  if (t < spec.t0 || t > spec.t1) return { w: 0, ph: 'off' };
  const a = smooth((t - spec.t0) / tin), r = 1 - smooth((t - (spec.t1 - tout)) / tout);
  const w = Math.min(a, r);
  return { w, ph: a < 1 ? 'approach' : r < 1 ? 'release' : 'hold' };
}

// set a hand to a world wrist target + orientation, blended with the authored hand position by w
function placeHand(pose, idol, side, wrist, fingers, palm, w, hs) {
  if (w <= 0) return;
  const cur = (pose._authWrist && pose._authWrist[side] ? pose._authWrist[side].clone() : handInfo(idol, side).wrist); // authored wrist
  pose.handWorld = pose.handWorld || {}; pose.handAim = pose.handAim || {};
  // approach/release along an arc that bulges away from the own body (a straight wrist path cuts through the hip
  // or belly when a hanging hand travels to the front or across): the bulge peaks mid-blend and vanishes at w=0/1
  const mid = cur.clone().lerp(wrist, 0.5), body = wp(idol, 'spine'); body.y = mid.y;
  const out = mid.sub(body); out.y = 0;
  const arc = out.lengthSq() > 1e-6 ? out.normalize().multiplyScalar(0.07 * Math.sin(Math.PI * clamp(w, 0, 1))) : V();
  pose.handWorld[side] = cur.lerp(wrist, w).add(arc);
  pose.handAim[side] = { fingers: fingers.clone().normalize(), palm: palm.clone().normalize(), weight: w };
  const key = side === 'L' ? 'hsL' : 'hsR';
  if (hs) pose[key] = mixArr(pose[key] || HS_.rest, hs, w);
}
const _leanMemo = new WeakMap(); // spec -> {t, acc}: pose clones per pass must not re-solve from a leaned skeleton
function addRot(pose, key, v, w) { pose[key] = (pose[key] || [0, 0, 0]).map((x, i) => x + v[i] * w); }

// ---------------- gaze ----------------
const _look = new WeakMap();
export function lookObj(idol) { let o = _look.get(idol); if (!o) { o = new THREE.Object3D(); _look.set(idol, o); } return o; }
// Turn head+neck to carry `share` of the angle to the target (rest in the eyes, which VRoid maps to a small range),
// set the look-at target. Accounts for the authored torso yaw/pitch so the head ends where it must.
export function gazeAt(idol, pose, target, w, share = 0.7) {
  if (w <= 0) return;
  const e = eyes(idol), d = target.clone().sub(e), ax = axes(idol);
  const yaw = Math.atan2(d.dot(ax.left), d.dot(ax.fwd)), pitch = Math.atan2(-d.y, Math.hypot(d.dot(ax.left), d.dot(ax.fwd)));
  const torsoYaw = (pose.hipRot?.[1] || 0) + (pose.spine?.[1] || 0) + (pose.chest?.[1] || 0);
  const torsoPitch = (pose.spine?.[0] || 0) + (pose.chest?.[0] || 0) + (pose.hipRot?.[0] || 0);
  const hy = clamp((yaw - torsoYaw) * share, -1.1, 1.1), hp = clamp((pitch - torsoPitch) * share, -0.7, 0.8);
  pose.neck = mixArr(pose.neck || [0, 0, 0], [hp * 0.35, hy * 0.35, (pose.neck || [0, 0, 0])[2]], w);
  pose.head = mixArr(pose.head || [0, 0, 0], [hp * 0.65, hy * 0.65, (pose.head || [0, 0, 0])[2]], w);
  const o = lookObj(idol); o.position.copy(target); o.updateMatrixWorld();
  if (w > 0.35) pose.look = o;
  pose._gazeTarget = target.clone();
}
// small breathing and weight-shift layer for holds (keeps contact scenes alive)
export function breathe(pose, t, w, seed = 0) {
  if (w <= 0) return;
  const b = Math.sin((t + seed * 0.7) * 2 * Math.PI / 3.6), s = Math.sin((t + seed) * 2 * Math.PI / 7.3);
  addRot(pose, 'chest', [0.014 * b, 0, 0], w); addRot(pose, 'spine', [0.006 * b, 0, 0.006 * s], w);
  addRot(pose, 'head', [-0.008 * b, 0.01 * s, 0.006 * s], w);
  pose.hipX = (pose.hipX || 0) + 0.006 * s * w;
}

// ---------------- primitives ----------------
// Each: { contacts(spec, t) -> declared contacts, apply(spec, ctx, t, pass), metrics(spec, ctx, t) }.
// ctx = { idols: {id: Idol}, poses: {id: pose} }. All targets are recomputed every pass from the current skeletons.
// how far the palm goes past the coarse chest capsule to reach the cloth: a number, or [[song time, metres], ...] while the bodies lean
function pressAt(s, t) {
  const p = s.press || 0; if (typeof p === 'number') return p; let i = 0; while (i < p.length - 2 && t >= p[i + 1][0]) i++;
  const [a, x] = p[i], [b, y] = p[i + 1]; return x + (y - x) * Math.max(0, Math.min(1, (t - a) / (b - a)));
}
export const PRIMITIVES = {
  // Two members hold hands: shared contact anchor below the near shoulders, palms facing each other, fingers
  // crossing diagonally and wrapping the partner's hand; elbows soft and slightly back.
  holdHands: {
    contacts: (s) => [{ a: s.a, b: s.b, ra: ['hand', 'finger', 'forearm'], rb: ['hand', 'finger', 'forearm'] }],
    anchor(s, A, B) {
      const { sa, sb } = pickSides(s, A, B);
      const shA = wp(A, S_(sa) + 'UpperArm'), shB = wp(B, S_(sb) + 'UpperArm');
      const n = facing(A, B) ? axes(A).fwd : horiz(shB.clone().sub(shA)), fw = pairFwd(A, B);
      const half = shA.distanceTo(shB) / 2, arm = (A.armLen + B.armLen) / 2;
      // close together the clasp has no room between the hips: carry it forward (and so higher) by the missing gap
      const hipGap = wp(B, 'hips').setY(0).distanceTo(wp(A, 'hips').setY(0)) - 0.3;
      const fo = (s.forward ?? 0.08) + (facing(A, B) ? 0 : clamp((0.14 - hipGap) * 1.3, 0, 0.2)), reach = (s.reach ?? 0.86) * arm;
      const drop = Math.sqrt(Math.max(0.01, reach * reach - half * half - fo * fo));
      const M = shA.clone().add(shB).multiplyScalar(0.5).addScaledVector(fw, fo).addScaledVector(DOWN, drop);
      return { sa, sb, n, fw, M };
    },
    apply(s, { idols, poses }, t) {
      const { w } = phase(s, t); if (w <= 0) return;
      const A = idols[s.a], B = idols[s.b], { sa, sb, n, fw, M } = this.anchor(s, A, B);
      const fA = DOWN.clone().multiplyScalar(0.85).addScaledVector(fw, 0.28).addScaledVector(n, 0.42);
      const fB = DOWN.clone().multiplyScalar(0.85).addScaledVector(fw, 0.28).addScaledVector(n, -0.42);
      const th = 0.013;
      // Side by side, a palm can't face the partner (that is ~180 deg of forearm roll). Real hand-holding clasps
      // front-to-back: A's palm turns back toward B (pronated ~70 deg), B's palm turns forward toward A (supinated).
      // (palm-back is ~90 deg pronation, palm-forward ~90 deg supination: both comfortable; a tiny medial tilt keeps
      // the roll solution away from the +-180 ambiguity)
      const pA = (fw.lengthSq() > 0.5 ? fw.clone().multiplyScalar(0.96).addScaledVector(n, -0.12) : n.clone()).normalize(), pB = pA.clone().negate();
      placeHand(poses[s.a], A, sa, M.clone().addScaledVector(pA, -th).addScaledVector(fA.clone().normalize(), -handLens(A, sa).palm), fA, pA, w, HS_.clasp);
      placeHand(poses[s.b], B, sb, M.clone().addScaledVector(pB, -th).addScaledVector(fB.clone().normalize(), -handLens(B, sb).palm), fB, pB, w, HS_.clasp);
      setPole(poses[s.a], A, sa, fw.clone().negate().addScaledVector(n, -0.5).addScaledVector(DOWN, 0.4), w);
      setPole(poses[s.b], B, sb, fw.clone().negate().addScaledVector(n, 0.5).addScaledVector(DOWN, 0.4), w);
    },
    metrics(s, { idols }, t) {
      if (phase(s, t).ph !== 'hold') return [];
      const A = idols[s.a], B = idols[s.b], { sa, sb, M } = this.anchor(s, A, B);
      const ha = handInfo(A, sa), hb = handInfo(B, sb);
      return [{ type: 'contactError', what: 'palm-palm', value: Math.max(0, ha.center.distanceTo(hb.center) - 0.03), tol: 0.03 },
        { type: 'contactError', what: 'anchor', value: ha.center.clone().add(hb.center).multiplyScalar(0.5).distanceTo(M), tol: 0.04 }];
    },
  },

  // Index fingertips gradually meet at a point between the members, a little below the chin line.
  fingertipTouch: {
    contacts: (s) => [{ a: s.a, b: s.b, ra: ['finger', 'hand'], rb: ['finger', 'hand'] }],
    anchor(s, A, B) {
      const { sa, sb } = pickSides(s, A, B);
      const shA = wp(A, S_(sa) + 'UpperArm'), shB = wp(B, S_(sb) + 'UpperArm');
      const n = facing(A, B) ? axes(A).fwd : horiz(shB.clone().sub(shA)), fw = pairFwd(A, B);
      const M = shA.clone().add(shB).multiplyScalar(0.5).addScaledVector(DOWN, s.drop ?? 0.16).addScaledVector(fw, s.forward ?? 0.16);
      return { sa, sb, n, fw, M };
    },
    apply(s, { idols, poses }, t) {
      const { w } = phase({ ...s, in: s.in ?? 1.4 }, t); if (w <= 0) return;
      const A = idols[s.a], B = idols[s.b], { sa, sb, n, fw, M } = this.anchor(s, A, B);
      const gap = (1 - smooth(w)) * 0.12 + 0.002; // fingertips close in gradually
      const fA = n.clone().addScaledVector(UP, 0.18).addScaledVector(fw, 0.1).normalize(), fB = n.clone().negate().addScaledVector(UP, 0.18).addScaledVector(fw, 0.1).normalize();
      const pA = DOWN.clone().addScaledVector(fw, -0.3), pB = pA.clone();
      const tipA = M.clone().addScaledVector(n, -gap / 2), tipB = M.clone().addScaledVector(n, gap / 2);
      placeHand(poses[s.a], A, sa, tipA.addScaledVector(fA, -handLens(A, sa).tip), fA, pA, Math.min(1, w * 1.6), HS_.touch);
      placeHand(poses[s.b], B, sb, tipB.addScaledVector(fB, -handLens(B, sb).tip), fB, pB, Math.min(1, w * 1.6), HS_.touch);
      const outA = axes(A).left.multiplyScalar(sa === 'L' ? 1 : -1), outB = axes(B).left.multiplyScalar(sb === 'L' ? 1 : -1);
      setPole(poses[s.a], A, sa, DOWN.clone().addScaledVector(outA, 0.8).addScaledVector(n, -0.2), w);
      setPole(poses[s.b], B, sb, DOWN.clone().addScaledVector(outB, 0.8).addScaledVector(n, 0.2), w);
    },
    metrics(s, { idols }, t) {
      if (phase({ ...s, in: s.in ?? 1.4 }, t).ph !== 'hold') return [];
      const A = idols[s.a], B = idols[s.b], { sa, sb } = this.anchor(s, A, B);
      return [{ type: 'contactError', what: 'fingertips', value: Math.max(0, handInfo(A, sa).tip.distanceTo(handInfo(B, sb).tip) - 0.012), tol: 0.025 }];
    },
  },

  // One member reaches toward the partner's hand (or chest) and stops short (gap), e.g. before a touch.
  reach: {
    contacts: () => [],
    apply(s, { idols, poses }, t) {
      const { w } = phase(s, t); if (w <= 0) return;
      const A = idols[s.a], B = idols[s.b], sa = s.sideA || sideToward(A, B);
      const tgt = s.to === 'chest' ? wp(B, 'chest').addScaledVector(axes(B).fwd, 0.16) : handInfo(B, s.sideB || sideToward(B, A)).center;
      const shA = wp(A, S_(sa) + 'UpperArm'), d = tgt.clone().sub(shA), L = Math.min(d.length() - (s.gap ?? 0.06), A.armLen * 0.95);
      const f = d.normalize(), tip = shA.clone().addScaledVector(f, L + handLens(A, sa).tip * 0.3);
      placeHand(poses[s.a], A, sa, tip.addScaledVector(f, -handLens(A, sa).tip), f, DOWN.clone().addScaledVector(f, -0.2), w, HS_.cup);
    },
    metrics: () => [],
  },

  // A rests the side of her head on B's near shoulder: torso and neck tilt (not the partner shoved away), knees give
  // if A is taller; B answers with a small head tilt toward A.
  shoulderLean: {
    contacts: (s) => [{ a: s.a, b: s.b, ra: ['head', 'neck', 'upperArm', 'torso', 'pelvis', 'forearm'], rb: ['upperArm', 'neck', 'torso', 'head', 'pelvis', 'forearm'] }],
    target(s, A, B) {
      const sb = sideToward(B, A), up = proxy(B, 'upperArm' + sb) || { a: wp(B, S_(sb) + 'UpperArm'), r: 0.04 };
      const away = horiz(wp(A, 'hips').sub(wp(B, 'hips'))), hp = proxy(A, 'head');
      const hr = hp ? hp.r : 0.09;
      const hb = proxy(B, 'head'), HB = hb ? hb.a.clone().lerp(hb.b, 0.5) : wp(B, 'head').add(V(0, 0.08, 0));
      const ha = hp ? hp.a.clone().lerp(hp.b, 0.5) : wp(A, 'head').add(V(0, 0.08, 0));
      if (HB.y - ha.y < 0.1 && s.target !== 'shoulder') { // similar heights: temple rests against the partner's head
        return { C: HB.clone().addScaledVector(away, (hb ? hb.r : 0.065) + hr * 0.9).addScaledVector(UP, -0.035), away, what: 'temple-on-head' };
      }
      const top = up.a.clone().addScaledVector(UP, up.r).lerp(wp(B, 'neck'), 0.22);
      return { C: top.addScaledVector(away, hr * 0.92).addScaledVector(UP, hr * 0.55), away, what: 'head-on-shoulder' };
    },
    apply(s, { idols, poses }, t, pass) {
      const { w } = phase({ ...s, in: s.in ?? 0.9 }, t); if (w <= 0) return;
      const A = idols[s.a], B = idols[s.b], pa = poses[s.a];
      const memo = _leanMemo.get(s);
      if (memo && memo.t === t && pass !== 0) pa._leanAcc = memo.acc;
      if (pass === 0 || !pa._leanAcc) { // solved once per frame from the authored skeleton: no iteration, no divergence
        const { C } = this.target(s, A, B);
        const hp = proxy(A, 'head'), H = hp ? hp.a.clone().lerp(hp.b, 0.5) : wp(A, 'head').add(V(0, 0.08, 0));
        const e = C.clone().sub(H), ax = axes(A), lever = Math.max(0.35, H.distanceTo(wp(A, 'hips')));
        // spine+chest move the head ~0.85x lever per radian; the neck/head tilt adds a little more
        // weight shift first (hips toward the partner, up to 6 cm), the rest from a whole-body tilt + spine + head
        const lat = e.dot(ax.left), shift = clamp(lat * 0.35, -0.06, 0.06);
        const roll = clamp((lat - shift) / (lever * 0.6 + 0.08), -0.5, 0.5), pitch = clamp(e.dot(ax.fwd) / lever, -0.2, 0.2);
        pa._leanAcc = [roll, pitch, Math.max(e.y + 0.02, -0.06), ax.left.clone().multiplyScalar(shift)];
      }
      _leanMemo.set(s, { t, acc: pa._leanAcc });
      const [R, P, dy, sh] = pa._leanAcc;
      pa.hipShift = [(pa.hipShift?.[0] || 0) + sh.x * w, (pa.hipShift?.[1] || 0) + sh.z * w];
      addRot(pa, 'hipRot', [0, 0, -R * 0.2], w);
      addRot(pa, 'spine', [P * 0.45, 0, -R * 0.4], w); addRot(pa, 'chest', [P * 0.3, 0, -R * 0.3], w);
      addRot(pa, 'neck', [P * 0.25, 0, -R * 0.12], w); addRot(pa, 'head', [0, 0, -R * 0.35], w);
      if (dy < 0) pa.hipY = (pa.hipY || 0) + dy * w; // A taller: soften the knees instead of bending further
      const pb = poses[s.b], sgn = sideToward(B, A) === 'L' ? -1 : 1;
      addRot(pb, 'head', [0, 0, sgn * 0.08], w);
      // shoulder to shoulder there is no room for the near arms to hang: both rest the near hand in front of the
      // own lower belly (palm in, fingers down and toward the midline)
      if (s.nearHands !== false) for (const [X, px, Y] of [[A, pa, B], [B, pb, A]]) {
        const sd = sideToward(X, Y), ax = axes(X), sg = sd === 'L' ? 1 : -1;
        // in front of the calibrated (clothed) belly surface, so the forearm clears the own torso
        const H0 = wp(X, 'hips'), core = (X.proxies || []).filter((c) => c.group === 'torso' || c.group === 'pelvis');
        const front = core.length ? Math.max(...core.map((c) => c.a.clone().lerp(c.b, 0.5).sub(H0).dot(ax.fwd) + c.r)) : 0.16;
        const P = H0.addScaledVector(ax.fwd, front + 0.05).addScaledVector(ax.left, sg * 0.02).addScaledVector(UP, 0.05);
        const f = DOWN.clone().addScaledVector(ax.left, -sg * 0.6).normalize();
        placeHand(px, X, sd, P.clone().addScaledVector(f, -handLens(X, sd).palm), f, ax.fwd.clone().negate(), w * 0.95, HS_.relax || HS_.cup);
        setPole(px, X, sd, ax.left.clone().multiplyScalar(sg).addScaledVector(DOWN, 0.6).addScaledVector(ax.fwd, -0.3), w);
      }
    },
    metrics(s, { idols }, t) {
      if (phase({ ...s, in: s.in ?? 0.9 }, t).ph !== 'hold') return [];
      const A = idols[s.a], B = idols[s.b], hp = proxy(A, 'head');
      if (!hp) return [];
      const { C, what } = this.target(s, A, B), H = hp.a.clone().lerp(hp.b, 0.5);
      return [{ type: 'contactError', what, value: H.distanceTo(C), tol: 0.05 }];
    },
  },

  // A's near arm around B's shoulders; the hand rests on B's far shoulder (palm down), elbow behind B's neck.
  armAroundShoulder: {
    contacts: (s) => [{ a: s.a, b: s.b, ra: ['upperArm', 'forearm', 'hand', 'finger', 'torso'], rb: ['torso', 'neck', 'upperArm', 'head'] }],
    target(s, A, B) {
      const sa = sideToward(A, B), far = other(sideToward(B, A)), fb = axes(B).fwd;
      const up = proxy(B, 'upperArm' + far) || { a: wp(B, S_(far) + 'UpperArm'), r: 0.045 };
      // top-back of the far shoulder (shoulder blade), so the forearm lies across the upper back, not the neck
      const P = up.a.clone().lerp(wp(B, 'neck'), 0.1).addScaledVector(UP, up.r * 0.75).addScaledVector(fb, -up.r * 0.7);
      return { sa, far, P, fb };
    },
    apply(s, { idols, poses }, t) {
      const { w } = phase({ ...s, in: s.in ?? 0.8 }, t); if (w <= 0) return;
      const A = idols[s.a], B = idols[s.b], { sa, P, fb } = this.target(s, A, B);
      const nAB = horiz(wp(B, 'hips').sub(wp(A, 'hips')));
      const f = fb.clone().multiplyScalar(0.45).addScaledVector(DOWN, 0.6).addScaledVector(nAB, 0.55).normalize();
      const palm = DOWN.clone().addScaledVector(fb, 0.6);
      placeHand(poses[s.a], A, sa, P.clone().addScaledVector(f, -handLens(A, sa).palm).addScaledVector(palm, -0.012), f, palm, w, HS_.cup);
      setPole(poses[s.a], A, sa, axes(A).fwd.negate().addScaledVector(UP, 0.25).addScaledVector(nAB, -0.2), w); // elbow back and up: the upper arm passes behind the partner's near shoulder
      addRot(poses[s.a], 'chest', [0, 0, (sa === 'L' ? -1 : 1) * 0.04], w);
      addRot(poses[s.b], 'head', [0, 0, (sideToward(B, A) === 'L' ? -1 : 1) * 0.07], w);
    },
    metrics(s, { idols }, t) {
      if (phase({ ...s, in: s.in ?? 0.8 }, t).ph !== 'hold') return [];
      const A = idols[s.a], B = idols[s.b], { sa, P } = this.target(s, A, B);
      return [{ type: 'contactError', what: 'hand-on-shoulder', value: handInfo(A, sa).center.distanceTo(P), tol: 0.05 }];
    },
  },

  // Side hug: A's near arm behind B's back with the hand on B's far waist (from behind); B's near arm across A's upper
  // back to A's far shoulder blade. The arms sit at different heights so they never cross. Heads tilt in.
  sideHug: {
    contacts: (s) => [{ a: s.a, b: s.b, ra: ['upperArm', 'forearm', 'hand', 'finger', 'torso', 'pelvis', 'head'], rb: ['torso', 'pelvis', 'upperArm', 'forearm', 'hand', 'finger', 'head', 'neck'] }],
    waist(s, A, B) {
      const farB = other(sideToward(B, A)), fb = axes(B).fwd, lb = axes(B).left, sg = farB === 'L' ? 1 : -1;
      const caps = (B.proxies || []).filter((p) => p.region === 'spine' || p.region === 'pelvis');
      const back = caps.length ? Math.max(...caps.map((c) => -(c.a.clone().lerp(c.b, 0.5).sub(wp(B, 'spine')).dot(fb)) + c.r)) : 0.1;
      return wp(B, 'spine').lerp(wp(B, 'hips'), 0.35).addScaledVector(fb, -back - 0.012).addScaledVector(lb, sg * 0.07);
    },
    apply(s, ctx, t) {
      const ph = { ...s, in: s.in ?? 0.7, out: s.out ?? 0.6 }, { w } = phase(ph, t); if (w <= 0) return;
      const { idols, poses } = ctx, A = idols[s.a], B = idols[s.b];
      const sa = sideToward(A, B), farB = other(sideToward(B, A)), fb = axes(B).fwd, lb = axes(B).left;
      const P = this.waist(s, A, B), palm = fb.clone(); // palm on B's back
      const f = lb.clone().multiplyScalar(farB === 'L' ? 1 : -1).addScaledVector(DOWN, 0.55).normalize();
      placeHand(poses[s.a], A, sa, P.clone().addScaledVector(f, -handLens(A, sa).palm).addScaledVector(palm, -0.012), f, palm, w, HS_.cup);
      setPole(poses[s.a], A, sa, axes(A).fwd.negate().addScaledVector(DOWN, 0.7), w);
      PRIMITIVES.armAroundShoulder.apply({ ...ph, a: s.b, b: s.a }, ctx, t);
      addRot(poses[s.a], 'head', [0.02, 0, (sa === 'L' ? -1 : 1) * 0.1], w);
    },
    metrics(s, ctx, t) {
      const ph = { ...s, in: s.in ?? 0.7, out: s.out ?? 0.6 };
      if (phase(ph, t).ph !== 'hold') return [];
      const A = ctx.idols[s.a], B = ctx.idols[s.b];
      return [{ type: 'contactError', what: 'hand-on-waist', value: handInfo(A, sideToward(A, B)).center.distanceTo(this.waist(s, A, B)), tol: 0.05 },
        ...PRIMITIVES.armAroundShoulder.metrics({ ...ph, a: s.b, b: s.a }, ctx, t)];
    },
  },

  // Back hug: A stands behind B and wraps both arms around B's waist; hands overlap in front of B's belly, A's head
  // rests beside B's head (cheek clear of B's face and hair). Root placement comes from the choreography.
  backHug: {
    contacts: (s) => [{ a: s.a, b: s.b, ra: ['upperArm', 'forearm', 'hand', 'finger', 'torso', 'pelvis', 'head', 'neck'], rb: ['torso', 'pelvis', 'upperArm', 'forearm', 'hand', 'finger', 'neck', 'head'] }],
    apply(s, { idols, poses }, t) {
      const { w } = phase({ ...s, in: s.in ?? 0.9 }, t); if (w <= 0) return;
      const A = idols[s.a], B = idols[s.b], fb = axes(B).fwd, lb = axes(B).left;
      const caps = (B.proxies || []).filter((p) => p.region === 'spine' || p.region === 'pelvis');
      const front = caps.length ? Math.max(...caps.map((c) => c.a.clone().lerp(c.b, 0.5).sub(wp(B, 'spine')).dot(fb) + c.r)) : 0.12;
      const C = wp(B, 'spine').lerp(wp(B, 'hips'), 0.3).addScaledVector(fb, front + 0.012);
      const palm = fb.clone().negate();
      for (const side of ['L', 'R']) {
        const sg = side === 'L' ? 1 : -1;
        // A wider clasp closes around the waist from outside the ribs. Keep
        // the hands on their own sides and bring them together only at the front.
        const span = s.waistSpan;
        const P = C.clone().addScaledVector(lb, span ? sg * (span + .24*(1-w)) : -sg * 0.025).addScaledVector(UP, side === 'R' ? 0.035 : 0).addScaledVector(fb, side === 'R' ? 0.012 : 0);
        const grip = span && side === 'R' ? palm.clone().addScaledVector(DOWN,.95).normalize() : palm;
        if (span) P.addScaledVector(fb,.034).addScaledVector(UP,.038);
        const f = lb.clone().multiplyScalar(-sg).addScaledVector(fb,span?.46:0).addScaledVector(DOWN, 0.15).normalize();
        placeHand(poses[s.a], A, side, P.clone().addScaledVector(f, -handLens(A, side).palm).addScaledVector(palm, -0.012), f, grip, w, HS_.cup);
      }
      setPole(poses[s.a], A, 'L', axes(A).left.addScaledVector(DOWN, 0.5), w); setPole(poses[s.a], A, 'R', axes(A).left.negate().addScaledVector(DOWN, 0.5), w);
      addRot(poses[s.a], 'chest', [0.06, 0, 0], w);
      addRot(poses[s.a], 'head', [0.04, (s.cheek === 'R' ? -1 : 1) * 0.2, (s.cheek === 'R' ? 1 : -1) * 0.12], w);
      addRot(poses[s.b], 'head', [0, (s.cheek === 'R' ? -1 : 1) * 0.18, 0], w);
    },
    metrics(s, { idols }, t) {
      if (phase(s, t).ph !== 'hold') return [];
      const A = idols[s.a], B = idols[s.b], c = wp(B, 'spine'), fb = axes(B).fwd;
      return ['L', 'R'].map((side) => ({ type: 'contactError', what: 'hand-front-' + side, value: Math.max(0, -handInfo(A, side).center.clone().sub(c).dot(fb) + 0.05), tol: 0.05 }));
    },
  },

  // High five: palms meet above the shoulders between the members; a brief contact and an elastic release.
  highFive: {
    contacts: (s) => [{ a: s.a, b: s.b, ra: ['hand', 'finger'], rb: ['hand', 'finger'] }],
    apply(s, { idols, poses }, t) {
      const sp = { ...s, in: s.in ?? 0.35, out: s.out ?? 0.45 }, { w, ph } = phase(sp, t); if (w <= 0) return;
      const A = idols[s.a], B = idols[s.b], { sa, sb } = pickSides(s, A, B);
      const shA = wp(A, S_(sa) + 'UpperArm'), shB = wp(B, S_(sb) + 'UpperArm'), n = facing(A, B) ? axes(A).fwd : horiz(shB.clone().sub(shA));
      const M = shA.clone().add(shB).multiplyScalar(0.5).addScaledVector(UP, s.height ?? 0.3);
      const bounce = ph === 'release' ? Math.sin(Math.PI * (1 - w)) * 0.05 : 0;
      const f = UP.clone().addScaledVector(n, 0.05).normalize(), fB = UP.clone().addScaledVector(n, -0.05).normalize();
      placeHand(poses[s.a], A, sa, M.clone().addScaledVector(n, -0.013 - bounce).addScaledVector(f, -handLens(A, sa).palm), f, n, w, HS_.flat);
      placeHand(poses[s.b], B, sb, M.clone().addScaledVector(n, 0.013 + bounce).addScaledVector(fB, -handLens(B, sb).palm), fB, n.clone().negate(), w, HS_.flat);
      setPole(poses[s.a], A, sa, DOWN.clone().addScaledVector(n, -0.5), w);
      setPole(poses[s.b], B, sb, DOWN.clone().addScaledVector(n, 0.5), w);
    },
    metrics(s, { idols }, t) {
      if (phase({ ...s, in: s.in ?? 0.35, out: s.out ?? 0.45 }, t).ph !== 'hold') return [];
      const A = idols[s.a], B = idols[s.b];
      const { sa, sb } = pickSides(s, A, B);
      return [{ type: 'contactError', what: 'palms', value: Math.max(0, handInfo(A, sa).center.distanceTo(handInfo(B, sb).center) - 0.03), tol: 0.03 }];
    },
  },

  // A lays the open right palm on their own heart. Alone: b is the same member. The palm rests on the front of the chest proxy.
  ownHeart: {
    contacts: (s) => [{ a: s.a, b: s.a, ra: ['hand', 'finger', 'forearm'], rb: ['torso'] }],
    spot(A) {
      const fw = axes(A).fwd, C = wp(A, 'chest').addScaledVector(axes(A).left, 0.055).addScaledVector(UP, 0.075), caps = (A.proxies || []).filter((p) => p.region === 'torso' || p.region === 'chest' || p.region === 'spine');
      const front = caps.length ? Math.max(...caps.map((c) => c.a.clone().lerp(c.b, 0.5).sub(C).dot(fw) + c.r)) : 0.12; return C.addScaledVector(fw, Math.min(0.2, front));
    },
    apply(s, { idols, poses }, t) {
      const { w } = phase(s, t); if (w <= 0) return; const A = idols[s.a], fw = axes(A).fwd, f = axes(A).left.multiplyScalar(0.9).addScaledVector(UP, 0.38).normalize();
      placeHand(poses[s.a], A, 'R', this.spot(A).addScaledVector(fw, 0.014).addScaledVector(f, -handLens(A, 'R').palm), f, fw.clone().negate(), w, HS_.flat);
      setPole(poses[s.a], A, 'R', DOWN.clone().addScaledVector(axes(A).left, -0.7), w);
    },
    metrics(s, { idols }, t) { return phase(s, t).ph !== 'hold' ? [] : [{ type: 'contactError', what: 'palm-on-heart', value: Math.max(0, handInfo(idols[s.a], 'R').center.distanceTo(this.spot(idols[s.a])) - 0.02), tol: 0.04 }]; },
  },

  // A's open palm rests on B's chest, fingers up; the two face each other at arm's length or closer.
  palmOnChest: {
    contacts: (s) => [{ exact: true, a: s.a, b: s.b, ra: ['hand', 'finger', 'forearm'], rb: ['torso'] }],
    // the chest as a tilted plane: when B leans over, the hand lies along the cloth instead of standing upright into it
    plane(B, s, t) {
      const up = wp(B, 'neck').sub(wp(B, 'chest')).normalize(), n = axes(B).fwd; n.addScaledVector(up, -n.dot(up)).normalize();
      return { up, n, at: PRIMITIVES.ownHeart.spot(B).addScaledVector(up, s.dy ?? -0.02).addScaledVector(n, 0.016 - pressAt(s, t)) };
    },
    apply(s, { idols, poses }, t) {
      const { w } = phase(s, t); if (w <= 0) return; const A = idols[s.a], B = idols[s.b], sa = s.sideA || 'R', { up, n, at } = this.plane(B, s, t), f = up.clone().addScaledVector(axes(B).left, sa === 'R' ? -0.25 : 0.25).addScaledVector(n, s.lift ?? 0.17).normalize(); // relaxed fingertips, weight in the palm
      placeHand(poses[s.a], A, sa, at.addScaledVector(f, -handLens(A, sa).palm), f, n.clone().negate(), w, HS_.flat);
      setPole(poses[s.a], A, sa, DOWN.clone().addScaledVector(axes(A).left, sa === 'R' ? -0.4 : 0.4), w);
    },
    metrics(s, { idols }, t) { return phase(s, t).ph !== 'hold' ? [] : [{ type: 'contactError', what: 'palm-on-chest', value: Math.max(0, handInfo(idols[s.a], s.sideA || 'R').center.distanceTo(this.plane(idols[s.b], s, t).at) - 0.04), tol: 0.04 }]; },
  },

  // Close face-to-face: heads tilt to their own right (opposite in world) so the noses pass, a slight forward lean;
  // pair with eyeContact. The collision guard enforces facial clearance (nose/head proxies).
  faceToFace: {
    contacts: () => [],
    apply(s, { poses }, t) {
      const { w } = phase(s, t); if (w <= 0) return;
      for (const id of [s.a, s.b]) { addRot(poses[id], 'head', [0.03, 0, 0.13], w); addRot(poses[id], 'chest', [0.04, 0, 0], w); }
    },
    metrics(s, { idols }, t) {
      if (phase(s, t).ph !== 'hold') return [];
      const A = idols[s.a], B = idols[s.b], ha = proxy(A, 'head'), hb = proxy(B, 'head'), na = proxy(A, 'nose'), nb = proxy(B, 'nose');
      if (!ha || !hb) return [];
      const seg = (p, q) => { const r = new THREE.Line3(p.a, p.b), c = new THREE.Vector3(); r.closestPointToPoint(q.a, true, c); return c.distanceTo(q.a) - p.r - q.r; };
      const clear = Math.min(na && nb ? na.a.distanceTo(nb.a) - na.r - nb.r : 1, na ? seg(hb, na) : 1, nb ? seg(ha, nb) : 1);
      return [{ type: 'faceClearance', what: 'nose/face', value: Math.max(0, (s.minClear ?? 0.015) - clear), tol: 0.0001, measured: clear }];
    },
  },

  // Mutual eye contact (looking at the partner's eyes, not the head bone). shy: each member breaks the gaze in turn
  // (down and aside), returns, and the shared looks are short; offsets keep their timing human, not mirrored.
  eyeContact: {
    contacts: () => [],
    schedule(s, id, t) {
      if (!s.shy) return 1;
      const P = s.period ?? 2.8, off = id === s.b ? (s.offset ?? 0.9) : 0, u = (((t - s.t0 + off) % P) + P) % P / P;
      return 1 - smooth((u - 0.55) / 0.12) * (1 - smooth((u - 0.86) / 0.12));
    },
    apply(s, { idols, poses }, t) {
      const { w } = phase({ ...s, in: s.in ?? 0.5 }, t); if (w <= 0) return;
      for (const [x, y] of [[s.a, s.b], [s.b, s.a]]) {
        const X = idols[x], Y = idols[y], k = this.schedule(s, x, t);
        const away = wp(Y, 'chest').addScaledVector(axes(X).left, (x === s.a ? -1 : 1) * 0.22).addScaledVector(DOWN, 0.35);
        const target = away.lerp(eyes(Y), k);
        gazeAt(X, poses[x], target, w, s.share ?? (Math.abs(eyes(X).y - eyes(Y).y) > 0.08 ? 0.78 : 0.68));
        if (s.shy) addRot(poses[x], 'head', [0.06 * (1 - k), 0, 0], w);
      }
    },
    metrics(s, { idols }, t) {
      if (phase({ ...s, in: s.in ?? 0.5 }, t).ph !== 'hold') return [];
      const out = [];
      for (const [x, y] of [[s.a, s.b], [s.b, s.a]]) {
        if (this.schedule(s, x, t) < 0.999) continue;
        const X = idols[x], Y = idols[y], la = X.vrm.lookAt;
        out.push({ type: 'gazeError', what: x + '->' + y + ' eyes', value: lookObj(X).position.distanceTo(eyes(Y)), tol: 0.03, id: x });
        if (la) out.push({ type: 'gazeStrain', what: x + ' eye angle', value: Math.max(Math.abs(la.yaw || 0) - 22, Math.abs(la.pitch || 0) - 18, 0), tol: 0.001, id: x, measured: [la.yaw, la.pitch] });
      }
      return out;
    },
  },
};
PRIMITIVES.stairGaze = PRIMITIVES.eyeContact;

// Deliberately naive versions (benchmarks and before/after evidence only): what an unguarded agent typically writes.
// naiveHoldHands: both wrists driven to the same point, no hand orientation; naiveHug: the hand target is the
// partner's spine (arm through the torso); naiveLean: a fixed big head roll into the partner.
PRIMITIVES.naiveHoldHands = { contacts: () => [], metrics: () => [], apply(s, { idols, poses }, t) {
  const { w } = phase(s, t); if (w <= 0) return; const A = idols[s.a], B = idols[s.b], sa = sideToward(A, B), sb = sideToward(B, A);
  const M = wp(A, S_(sa) + 'Hand').lerp(wp(B, S_(sb) + 'Hand'), 0.5).addScaledVector(UP, 0.05);
  for (const [id, I, sd] of [[s.a, A, sa], [s.b, B, sb]]) { const p = poses[id]; p.handWorld = { ...(p.handWorld || {}), [sd]: (p._authWrist ? p._authWrist[sd].clone() : wp(I, S_(sd) + 'Hand')).lerp(M, w) }; }
} };
PRIMITIVES.naiveHug = { contacts: () => [], metrics: () => [], apply(s, { idols, poses }, t) {
  const { w } = phase(s, t); if (w <= 0) return; const A = idols[s.a], B = idols[s.b], sa = sideToward(A, B);
  const p = poses[s.a]; p.handWorld = { ...(p.handWorld || {}), [sa]: (p._authWrist ? p._authWrist[sa].clone() : wp(A, S_(sa) + 'Hand')).lerp(wp(B, 'spine'), w) };
} };
PRIMITIVES.naiveLean = { contacts: () => [], metrics: () => [], apply(s, { idols, poses }, t) {
  const { w } = phase(s, t); if (w <= 0) return; const sg = sideToward(idols[s.a], idols[s.b]) === 'L' ? -1 : 1;
  addRot(poses[s.a], 'chest', [0, 0, sg * 0.32], w); addRot(poses[s.a], 'head', [0, 0, sg * 0.45], w);
} };

// High-level API (JS): build interaction specs without remembering field names.
export const Duet = {
  holdHands: (a, b, t0, t1, o = {}) => ({ type: 'holdHands', a, b, t0, t1, ...o }),
  fingertips: (a, b, t0, t1, o = {}) => ({ type: 'fingertipTouch', a, b, t0, t1, ...o }),
  reach: (a, b, t0, t1, o = {}) => ({ type: 'reach', a, b, t0, t1, ...o }),
  lean: (a, b, t0, t1, o = {}) => ({ type: 'shoulderLean', a, b, t0, t1, ...o }),
  armAround: (a, b, t0, t1, o = {}) => ({ type: 'armAroundShoulder', a, b, t0, t1, ...o }),
  sideHug: (a, b, t0, t1, o = {}) => ({ type: 'sideHug', a, b, t0, t1, ...o }),
  backHug: (a, b, t0, t1, o = {}) => ({ type: 'backHug', a, b, t0, t1, ...o }),
  highFive: (a, b, t0, t1, o = {}) => ({ type: 'highFive', a, b, t0, t1, ...o }),
  faceToFace: (a, b, t0, t1, o = {}) => ({ type: 'faceToFace', a, b, t0, t1, ...o }),
  eyes: (a, b, t0, t1, o = {}) => ({ type: 'eyeContact', a, b, t0, t1, ...o }),
  shyEyes: (a, b, t0, t1, o = {}) => ({ type: 'eyeContact', a, b, t0, t1, shy: true, ...o }),
};
