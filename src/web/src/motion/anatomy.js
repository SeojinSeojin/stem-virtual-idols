// vrm-anatomy-guard: joint validation in each model's rest-pose anatomical frames (swing-twist decomposition of
// normalized-bone rotations; never world Euler angles), plus continuous soft-limit corrections (no snapping).
import * as THREE from 'three';
import { V, DEG, clamp, swingTwist, softLimit } from './geom.js';

// Limits in degrees: warn outside [lo, hi], block outside [LO, HI]. Calibrated on the positive-control poses
// (docs/IDOL_MOTION.md, tests/motion/README.md). Signs: see measure() comments.
export const LIMITS = {
  elbowFlex: { lo: -3, hi: 150, LO: -10, HI: 158 },      // + flexion about the rest hinge; < 0 hyperextension
  elbowDev: { lo: -12, hi: 12, LO: -25, HI: 25 },        // bending sideways off the hinge (carrying-angle drift)
  forearmSup: { lo: -100, hi: 175, LO: -140, HI: 195 },  // forearm+hand roll from T-pose palm-down (= thumb-forward neutral); + supination. Pronation ~90 deg is physiological (palm back); the upper bound stays loose because roll in a hanging arm is often humeral
  wristTwist: { lo: -30, hi: 30, LO: -50, HI: 50 },      // roll inside the hand bone itself (candy-wrapper wrist)
  wristFlex: { lo: -70, hi: 75, LO: -85, HI: 90 },       // + palmar flexion, - extension
  wristDev: { lo: -32, hi: 22, LO: -45, HI: 35 },        // + radial (thumb side), - ulnar
  kneeFlex: { lo: -3, hi: 150, LO: -10, HI: 158 },
  kneeDev: { lo: -8, hi: 8, LO: -18, HI: 18 },
  kneeTwist: { lo: -30, hi: 30, LO: -45, HI: 45 },
  hipFlex: { lo: -25, hi: 120, LO: -40, HI: 135 },       // + forward
  hipAbd: { lo: -25, hi: 50, LO: -40, HI: 70 },          // + outward
  hipTwist: { lo: -40, hi: 40, LO: -60, HI: 60 },
  shoulderBehind: { lo: -90, hi: 40, LO: -90, HI: 55 },  // degrees the upper arm points behind the torso's frontal plane
  shoulderTwist: { lo: -95, hi: 95, LO: -125, HI: 125 }, // humeral roll relative to the minimal-arc swing from rest
  elbowBackward: { lo: -1, hi: 0.55, LO: -1, HI: 0.8 },  // (unitless) forearm bend direction pointing backward with the arm lowered
  neckYaw: { lo: -75, hi: 75, LO: -90, HI: 90 },
  neckPitch: { lo: -50, hi: 60, LO: -65, HI: 75 },       // + looking down
  neckRoll: { lo: -38, hi: 38, LO: -50, HI: 50 },
  spineYaw: { lo: -55, hi: 55, LO: -70, HI: 70 },
  spinePitch: { lo: -35, hi: 50, LO: -50, HI: 70 },
  spineRoll: { lo: -30, hi: 30, LO: -42, HI: 42 },
  fingerFlex: { lo: -18, hi: 105, LO: -35, HI: 120 },
  fingerDev: { lo: -22, hi: 22, LO: -35, HI: 35 },
  fingerTwist: { lo: -18, hi: 18, LO: -35, HI: 35 },
  boneLength: { lo: -1, hi: 1, LO: -3, HI: 3 },          // percent change of segment length
  angVel: { lo: 0, hi: 24, LO: 0, HI: 45 },              // degrees per frame (30 fps) of a bone's world orientation
};

const SIDES = { L: 'left', R: 'right' };
const FING = ['Index', 'Middle', 'Ring', 'Little'];
const SEGS = ['Proximal', 'Intermediate', 'Distal'];

// Rest-pose anatomy, per model (character frame: +X left, +Y up, +Z forward; root identity at calibration).
export function calibrateAnatomy(idol) {
  const wp = (n) => { const b = idol.b(n); return b ? b.getWorldPosition(V()) : null; };
  const dir = (a, b) => { const p = wp(a), q = wp(b); return p && q ? q.sub(p).normalize() : null; };
  const Sq = idol.b('hips').getWorldQuaternion(new THREE.Quaternion()); // normalized rest frame == scene frame
  const A = { Sq, Sqi: Sq.clone().invert(), joints: {}, lengths: [] };
  for (const [s, S] of Object.entries(SIDES)) {
    const dArm = dir(S + 'LowerArm', S + 'Hand'), dUp = dir(S + 'UpperArm', S + 'LowerArm');
    const dHand = dir(S + 'Hand', S + 'MiddleProximal') || dArm;
    const dLeg = dir(S + 'LowerLeg', S + 'Foot'), dThigh = dir(S + 'UpperLeg', S + 'LowerLeg');
    // supination sign: + twist about the forearm axis turns the palm normal (-Y) toward +Z (forward)?
    const test = V(0, -1, 0).applyAxisAngle(dArm, 0.1);
    A.joints[s] = {
      dUp, dArm, dHand, dLeg, dThigh, supSign: test.z > 0 ? 1 : -1,
      elbowH: dArm.clone().cross(V(0, 0, 1)).normalize(), kneeH: dLeg.clone().cross(V(0, 0, -1)).normalize(),
      fingers: FING.map((f) => SEGS.map((sg, k) => {
        const a = S + f + sg, b = k < 2 ? S + f + SEGS[k + 1] : null;
        const d = b ? dir(a, b) : dir(S + f + SEGS[1], a);
        return d ? { bone: a, d, h: d.clone().cross(V(0, -1, 0)).normalize() } : null;
      }).filter(Boolean)).flat(),
    };
  }
  // rest segment lengths (bone length preservation)
  const chains = [['hips', 'spine'], ['spine', 'chest'], ['chest', 'neck'], ['neck', 'head']];
  for (const S of Object.values(SIDES)) chains.push([S + 'UpperArm', S + 'LowerArm'], [S + 'LowerArm', S + 'Hand'], [S + 'UpperLeg', S + 'LowerLeg'], [S + 'LowerLeg', S + 'Foot']);
  for (const [a, b] of chains) { const p = wp(a), q = wp(b); if (p && q) A.lengths.push([a, b, p.distanceTo(q)]); }
  idol.anat = A;
  return A;
}

// local rotation of a normalized bone, expressed in the character rest frame
function qc(idol, name, out = new THREE.Quaternion()) {
  const n = idol.b(name); if (!n) return out.identity();
  const A = idol.anat;
  return out.copy(A.Sq).multiply(n.quaternion).multiply(A.Sqi);
}
function swingParts(q, d, h) {
  const st = swingTwist(q, d);
  const d2 = d.clone().applyQuaternion(st.swing);
  const phi = d.angleTo(d2);
  if (phi < 1e-6) return { twist: st.twist, flex: 0, dev: 0 };
  const a = d.clone().cross(d2).normalize(), e = h.clone().cross(d).normalize();
  return { twist: st.twist, flex: phi * a.dot(h), dev: phi * a.dot(e) };
}

// Measure every joint metric for the idol's current pose. Returns [{joint, metric, value, lim}] for every metric
// (value in degrees unless noted); callers filter with classify().
export function measure(idol, opts = {}) {
  const A = idol.anat, out = [];
  const push = (joint, metric, value, extra) => out.push({ joint, metric, value, ...extra });
  const tmp = new THREE.Quaternion(), tmp2 = new THREE.Quaternion();
  for (const [s, S] of Object.entries(SIDES)) {
    const J = A.joints[s];
    // elbow (lower arm relative to upper arm)
    const el = swingParts(qc(idol, S + 'LowerArm', tmp), J.dArm, J.elbowH);
    push('elbow' + s, 'elbowFlex', el.flex / DEG); push('elbow' + s, 'elbowDev', el.dev / DEG);
    // wrist (hand relative to forearm)
    const hq = qc(idol, S + 'Hand', tmp2);
    const palmAxis = J.dHand.clone().cross(V(0, -1, 0)).normalize();          // rotation about this moves d toward -Y
    const radAxis = J.dHand.clone().cross(V(0, 0, 1)).normalize();            // rotation about this moves d toward +Z (thumb)
    const st = swingTwist(hq, J.dHand), d2 = J.dHand.clone().applyQuaternion(st.swing), phi = J.dHand.angleTo(d2);
    const ax = phi > 1e-6 ? J.dHand.clone().cross(d2).normalize() : V();
    push('wrist' + s, 'wristFlex', phi * ax.dot(palmAxis) / DEG); push('wrist' + s, 'wristDev', phi * ax.dot(radAxis) / DEG);
    push('wrist' + s, 'wristTwist', J.supSign * st.twist / DEG);
    push('forearm' + s, 'forearmSup', J.supSign * (el.twist + st.twist) / DEG);
    // shoulder: upper arm direction + humeral roll in the chest frame (shoulder bone included)
    const qs = qc(idol, S + 'Shoulder', new THREE.Quaternion()).multiply(qc(idol, S + 'UpperArm', new THREE.Quaternion()));
    const u = J.dUp.clone().applyQuaternion(qs);
    const behind = Math.asin(clamp(-u.z, -1, 1)) / DEG;
    push('shoulder' + s, 'shoulderBehind', behind);
    const minArc = new THREE.Quaternion().setFromUnitVectors(J.dUp, u);
    const roll = swingTwist(minArc.clone().invert().multiply(qs), J.dUp).twist / DEG;
    push('shoulder' + s, 'shoulderTwist', roll);
    // reversed elbow: with the arm lowered and the elbow bent, the forearm must not fold backward behind the body
    if (el.flex > 25 * DEG && u.y < -0.45) {
      const fArm = J.dArm.clone().applyQuaternion(qc(idol, S + 'LowerArm', new THREE.Quaternion())).applyQuaternion(qs);
      const perp = fArm.clone().addScaledVector(u, -fArm.dot(u)).normalize();
      push('elbow' + s, 'elbowBackward', -perp.z, { unit: 'cos' });
    }
    // knee + hip
    const kn = swingParts(qc(idol, S + 'LowerLeg', tmp), J.dLeg, J.kneeH);
    push('knee' + s, 'kneeFlex', kn.flex / DEG); push('knee' + s, 'kneeDev', kn.dev / DEG); push('knee' + s, 'kneeTwist', kn.twist / DEG);
    const qh = qc(idol, S + 'UpperLeg', tmp2), ul = J.dThigh.clone().applyQuaternion(qh);
    const lat = s === 'L' ? 1 : -1;
    push('hip' + s, 'hipFlex', Math.atan2(ul.z, -ul.y) / DEG);
    push('hip' + s, 'hipAbd', Math.atan2(ul.x * lat, -ul.y) / DEG);
    const ma = new THREE.Quaternion().setFromUnitVectors(J.dThigh, ul);
    push('hip' + s, 'hipTwist', swingTwist(ma.clone().invert().multiply(qh), J.dThigh).twist / DEG);
    // fingers
    if (opts.fingers !== false) for (const F of J.fingers) {
      const fp = swingParts(qc(idol, F.bone, tmp), F.d, F.h);
      const short = F.bone.replace(S, '');
      push('finger' + s + ':' + short, 'fingerFlex', fp.flex / DEG); push('finger' + s + ':' + short, 'fingerDev', fp.dev / DEG);
      push('finger' + s + ':' + short, 'fingerTwist', fp.twist / DEG);
    }
  }
  // neck+head relative to the chest, spine chain relative to the hips
  const e = new THREE.Euler();
  const nh = qc(idol, 'neck', new THREE.Quaternion()).multiply(qc(idol, 'head', new THREE.Quaternion()));
  e.setFromQuaternion(nh, 'YXZ');
  push('neck', 'neckYaw', e.y / DEG); push('neck', 'neckPitch', e.x / DEG); push('neck', 'neckRoll', e.z / DEG);
  const sp = qc(idol, 'spine', new THREE.Quaternion()).multiply(qc(idol, 'chest', new THREE.Quaternion()));
  if (idol.b('upperChest')) sp.multiply(qc(idol, 'upperChest', new THREE.Quaternion()));
  e.setFromQuaternion(sp, 'YXZ');
  push('spine', 'spineYaw', e.y / DEG); push('spine', 'spinePitch', e.x / DEG); push('spine', 'spineRoll', e.z / DEG);
  // bone lengths
  for (const [a, b, L0] of A.lengths) {
    const L = idol.b(a).getWorldPosition(V()).distanceTo(idol.b(b).getWorldPosition(V()));
    push(a + '-' + b, 'boneLength', (L / L0 - 1) * 100, { unit: '%' });
  }
  return out;
}

// Angular velocity of key bones' world orientation between consecutive evaluated frames (deg/frame).
const VEL_BONES = ['hips', 'chest', 'neck', 'head', 'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm', 'leftHand', 'rightHand', 'leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg', 'leftFoot', 'rightFoot'];
export function angularVelocity(idol) {
  const prev = idol._velPrev || (idol._velPrev = {}), out = [];
  const q = new THREE.Quaternion();
  for (const n of VEL_BONES) {
    const b = idol.b(n); if (!b) continue;
    b.getWorldQuaternion(q);
    if (prev[n]) out.push({ joint: n, metric: 'angVel', value: prev[n].angleTo(q) / DEG });
    prev[n] = (prev[n] || new THREE.Quaternion()).copy(q);
  }
  return out;
}
export function resetVelocity(idol) { idol._velPrev = {}; }

export function classify(m, limits = LIMITS) {
  const L = limits[m.metric]; if (!L) return null;
  const v = m.value;
  if (!Number.isFinite(v)) return { sev: 'block', tol: 0, nonFinite: true }; // NaN/inf pose: never a silent pass
  if (v < L.LO || v > L.HI) return { sev: 'block', tol: v < L.LO ? L.LO : L.HI };
  if (v < L.lo || v > L.hi) return { sev: 'warn', tol: v < L.lo ? L.lo : L.hi };
  return null;
}

// ---------------- corrections (continuous soft limits; applied to the normalized skeleton) ----------------
function setQc(idol, name, q) { const n = idol.b(name); if (n) n.quaternion.copy(idol.anat.Sqi).multiply(q).multiply(idol.anat.Sq); }

// Wrist: soft-limit flexion / deviation / roll, keeping the hand continuous with the forearm.
// exact: rebuild the bend as the same single rotation it was measured as, so the hand does not jump when a limit engages
export function correctWrists(idol, limits = LIMITS, exact = false) {
  let changed = 0;
  for (const [s, S] of Object.entries(SIDES)) {
    const J = idol.anat.joints[s];
    const hq = qc(idol, S + 'Hand');
    const st = swingTwist(hq, J.dHand), d2 = J.dHand.clone().applyQuaternion(st.swing), phi = J.dHand.angleTo(d2);
    const palmAxis = J.dHand.clone().cross(V(0, -1, 0)).normalize(), radAxis = J.dHand.clone().cross(V(0, 0, 1)).normalize();
    const ax = phi > 1e-6 ? J.dHand.clone().cross(d2).normalize() : V();
    const fl = phi * ax.dot(palmAxis) / DEG, dv = phi * ax.dot(radAxis) / DEG, tw = J.supSign * st.twist / DEG;
    const fl2 = softLimit(fl, limits.wristFlex.lo, limits.wristFlex.hi), dv2 = softLimit(dv, limits.wristDev.lo, limits.wristDev.hi);
    const tw2 = softLimit(tw, limits.wristTwist.lo, limits.wristTwist.hi);
    if (Math.abs(fl2 - fl) + Math.abs(dv2 - dv) + Math.abs(tw2 - tw) < 0.05) continue;
    const rv = palmAxis.clone().multiplyScalar(fl2 * DEG).addScaledVector(radAxis, dv2 * DEG), ra = rv.length();
    const swing = exact ? new THREE.Quaternion().setFromAxisAngle(ra > 1e-6 ? rv.normalize() : palmAxis, ra)
      : new THREE.Quaternion().setFromAxisAngle(palmAxis, fl2 * DEG).multiply(new THREE.Quaternion().setFromAxisAngle(radAxis, dv2 * DEG));
    const twist = new THREE.Quaternion().setFromAxisAngle(J.dHand, J.supSign * tw2 * DEG);
    setQc(idol, S + 'Hand', swing.multiply(twist));
    changed++;
  }
  return changed;
}

// Fingers: soft-limit each segment (bend only along the curl hinge; little lateral play; no roll).
export function correctFingers(idol, limits = LIMITS) {
  let changed = 0;
  for (const s of Object.keys(SIDES)) for (const F of idol.anat.joints[s].fingers) {
    const q = qc(idol, F.bone), p = swingParts(q, F.d, F.h);
    const fl = p.flex / DEG, dv = p.dev / DEG, tw = p.twist / DEG;
    const fl2 = softLimit(fl, limits.fingerFlex.lo, limits.fingerFlex.hi), dv2 = softLimit(dv, limits.fingerDev.lo, limits.fingerDev.hi), tw2 = softLimit(tw, limits.fingerTwist.lo, limits.fingerTwist.hi);
    if (Math.abs(fl2 - fl) + Math.abs(dv2 - dv) + Math.abs(tw2 - tw) < 0.05) continue;
    const e = F.h.clone().cross(F.d).normalize();
    const nq = new THREE.Quaternion().setFromAxisAngle(F.h, fl2 * DEG).multiply(new THREE.Quaternion().setFromAxisAngle(e, dv2 * DEG)).multiply(new THREE.Quaternion().setFromAxisAngle(F.d, tw2 * DEG));
    setQc(idol, F.bone, nq); changed++;
  }
  return changed;
}

// Neck/head (pose level, before IK so the arms still reach their targets): soft-limit the summed neck+head Euler
// (char convention: x = nod down, y = turn left, z = tilt right); the excess yaw/roll is handed to the chest, the way
// people turn further. Returns true when the pose changed.
export function correctNeckPose(pose, limits = LIMITS) {
  const n = pose.neck || [0, 0, 0], h = pose.head || [0, 0, 0];
  const tot = [0, 1, 2].map((i) => (n[i] + h[i]) / DEG);
  const L = [limits.neckPitch, limits.neckYaw, limits.neckRoll];
  const lim = tot.map((v, i) => softLimit(v, L[i].lo, L[i].hi));
  if (lim.every((v, i) => Math.abs(v - tot[i]) < 0.05)) return false;
  const k = lim.map((v, i) => (Math.abs(tot[i]) > 1e-6 ? v / tot[i] : 1));
  pose.neck = n.map((v, i) => v * k[i]); pose.head = h.map((v, i) => v * k[i]);
  const c = pose.chest || [0, 0, 0];
  pose.chest = [c[0], c[1] + (tot[1] - lim[1]) * DEG * 0.6, c[2] + (tot[2] - lim[2]) * DEG * 0.4];
  return true;
}

// Spine chain (pose level): soft-limit the summed hips+spine+chest Euler per axis by scaling spine and chest.
export function correctSpinePose(pose, limits = LIMITS) {
  const hr = pose.hipRot || [0, 0, 0], sp = pose.spine || [0, 0, 0], ch = pose.chest || [0, 0, 0];
  const L = [limits.spinePitch, limits.spineYaw, limits.spineRoll];
  let changed = false;
  const k = [0, 1, 2].map((i) => {
    const tot = (hr[i] + sp[i] + ch[i]) / DEG, lim = softLimit(tot, L[i].lo, L[i].hi), part = (sp[i] + ch[i]) / DEG;
    if (Math.abs(lim - tot) < 0.05 || Math.abs(part) < 1e-6) return 1;
    changed = true; return Math.max(0, (part - (tot - lim)) / part);
  });
  if (changed) { pose.spine = sp.map((v, i) => v * k[i]); pose.chest = ch.map((v, i) => v * k[i]); }
  return changed;
}
