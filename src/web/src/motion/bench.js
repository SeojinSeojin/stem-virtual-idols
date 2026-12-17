// idol-motion regression benchmark (runs in the page, deterministic, no rendering).
// Broken cases are built with geometric ground truth (e.g. "the elbow bends so the hand goes BACKWARD" for
// hyperextension), never by asking the detector which sign it flags. Positive controls are poses that are valid
// by construction. For each broken case the corrector is also run where one exists, to measure severity after.
import * as THREE from 'three';
import { V } from './geom.js';
import { updateProxies } from './proxies.js';
import { checkFeet } from './ground.js';
import { correctWrists, correctFingers, measure as measureJoints } from './anatomy.js';
import { handInfo, wp } from './contact.js';

// deep copy that keeps Vector3s as Vector3s and scene objects (look targets) by reference
const clone = (v) => (Array.isArray(v) ? v.map(clone) : v && v.isVector3 ? v.clone() : v && v.isObject3D ? v
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)])) : v);
function shift(p, dx, dz) { p.root[0] += dx; p.root[1] += dz; for (const s of ['L', 'R']) { p.feet[s][0] += dx; p.feet[s][2] += dz; } }

export async function runBench(S, opts = {}) {
  const ids = Object.keys(S.idols), [A, B] = ids, I = S.idols, M = S.motion;
  const t0 = opts.t ?? 1.0;
  const base = {};
  for (const id of ids) { const p = I[id].choreo.pose(t0, { E: 0.3 }); p.look = null; base[id] = p; }
  const fwdOf = (id) => I[id].dirWorld([0, 0, 1]), leftOf = (id) => I[id].dirWorld([1, 0, 0]);
  const poseAll = (P) => { for (const id of ids) { I[id].poseSkeleton(P[id]); I[id].root.updateMatrixWorld(true); updateProxies(I[id]); } };
  // a valid base: the authored idle leaves fingertips inside the skirt (a real clip, see docs), so every case and
  // control starts with the hands 6 cm clear of the thigh
  poseAll(base);
  for (const id of ids) base[id].handWorld = { L: handInfo(I[id], 'L').wrist.addScaledVector(leftOf(id), 0.06), R: handInfo(I[id], 'R').wrist.addScaledVector(leftOf(id), -0.06) };
  const near = (a, b) => (I[b].root.position.clone().sub(I[a].root.position).dot(leftOf(a)) >= 0 ? 'L' : 'R');
  const nearS = near(A, B), NEAR = nearS === 'L' ? 'left' : 'right';
  const fresh = () => Object.fromEntries(ids.map((id) => [id, clone(base[id])]));
  const measure = (P, extra = {}) => {
    const v = M.measureAll(t0, I, ids, extra.contacts || [], { fingers: true, final: !!extra.final, poses: P, active: extra.active || [], cut: true });
    return v;
  };
  // rotate a bone (local) about a world axis
  const rotWorld = (id, bone, axisW, ang) => {
    const b = I[id].b(bone), pq = b.parent.getWorldQuaternion(new THREE.Quaternion());
    const axL = axisW.clone().applyQuaternion(pq.clone().invert()).normalize();
    b.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axL, ang)); I[id].root.updateMatrixWorld(true); updateProxies(I[id]);
  };
  const boneDir = (id, a, b) => wp(I[id], b).sub(wp(I[id], a)).normalize();
  // pick the sign of a rotation by a geometric outcome (no detector involved)
  const signBy = (id, bone, axisW, ang, score) => {
    const q0 = I[id].b(bone).quaternion.clone(); let best = null;
    for (const sg of [1, -1]) { rotWorld(id, bone, axisW, sg * ang); const s = score(); I[id].b(bone).quaternion.copy(q0); I[id].root.updateMatrixWorld(true); if (!best || s > best.s) best = { sg, s }; }
    rotWorld(id, bone, axisW, best.sg * ang);
  };

  const cases = [
    { name: 'torsosIntersecting', expect: ['penetration'], build: (P) => { const d = I[B].root.position.clone().sub(I[A].root.position); d.y = 0; const l = d.length(); shift(P[B], -d.x * (1 - 0.16 / l), -d.z * (1 - 0.16 / l)); poseAll(P); }, fix: true },
    { name: 'handInsidePartnerBody', expect: ['penetration'], build: (P) => { const dx = P[A].root[0] - P[B].root[0], dz = P[A].root[1] - P[B].root[1], k = 1 - 0.45 / Math.hypot(dx, dz); shift(P[B], dx * k, dz * k); poseAll(P); /* 0.45 m apart: within reach, torsos clear */ P[A].handWorld = { ...P[A].handWorld, [nearS]: wp(I[B], 'chest').add(V(0, -0.04, 0)) }; poseAll(P); }, fix: true },
    { name: 'forearmThroughPartnerHead', expect: ['penetration'], build: (P) => { shift(P[B], (I[A].root.position.x - I[B].root.position.x) * 0.45, 0); poseAll(P); const H = wp(I[B], 'head').add(V(0, 0.07, 0)); P[A].handWorld = { ...P[A].handWorld, [nearS]: H.clone().addScaledVector(H.clone().sub(wp(I[A], NEAR + 'UpperArm')).setY(0).normalize(), 0.12) }; poseAll(P); }, fix: true },
    { name: 'reversedElbow', expect: ['anatomy:elbowBackward', 'anatomy:elbowFlex'], build: (P) => { poseAll(P); signBy(A, 'rightLowerArm', leftOf(A), 0.75, () => -handInfo(I[A], 'R').wrist.dot(fwdOf(A))); }, debugJoint: 'elbowR' }, // hanging arm: the hinge is the char left axis
    { name: 'excessShoulderTwist', expect: ['anatomy:shoulderTwist'], build: (P) => { P[A].handWorld = { R: wp(I[A], 'rightUpperArm').addScaledVector(fwdOf(A), 0.25).add(V(0, -0.15, 0)) }; poseAll(P); rotWorld(A, 'rightUpperArm', boneDir(A, 'rightUpperArm', 'rightLowerArm'), 2.6); } },
    { name: 'twistedWrist', expect: ['anatomy:wristTwist', 'anatomy:forearmSup'], build: (P) => { poseAll(P); rotWorld(A, 'rightHand', boneDir(A, 'rightLowerArm', 'rightHand'), 2.1); }, boneFix: true },
    { name: 'intersectingFingers', expect: ['selfPenetration', 'anatomy:fingerDev', 'anatomy:fingerFlex'], build: (P) => { poseAll(P); const n = boneDir(A, 'rightIndexProximal', 'rightMiddleProximal').cross(boneDir(A, 'rightHand', 'rightMiddleProximal')).normalize(); signBy(A, 'rightIndexProximal', n, 0.75, () => -wp(I[A], 'rightIndexDistal').distanceTo(wp(I[A], 'rightMiddleDistal'))); }, boneFix: true },
    { name: 'kneeHyperextension', expect: ['anatomy:kneeFlex', 'anatomy:kneeDev'], build: (P) => { poseAll(P); const th = boneDir(A, 'rightUpperLeg', 'rightLowerLeg'), sh = boneDir(A, 'rightLowerLeg', 'rightFoot'); signBy(A, 'rightLowerLeg', leftOf(A), th.angleTo(sh) + 0.4, () => wp(I[A], 'rightFoot').dot(fwdOf(A))); }, debugJoint: 'kneeR' }, // straighten the (bent) standing knee, then 23 deg past straight
    { name: 'neckOverTurned', expect: ['anatomy:neckYaw'], build: (P) => { poseAll(P); rotWorld(A, 'neck', V(0, 1, 0), 1.2); rotWorld(A, 'head', V(0, 1, 0), 0.9); } },
    { name: 'feetThroughStairs', expect: ['limbInStep', 'footSink'], needs: 'stairs', build: (P) => { const tr = M.surfaces.tread(Object.keys(M.surfaces.stairs)[0], 2); shift(P[A], tr.center[0] - P[A].root[0], tr.center[1] - P[A].root[1]); poseAll(P); }, feet: true },
    { name: 'floatingFeet', expect: ['footFloat'], build: (P) => { P[A].rootY = (P[A].rootY || 0) + 0.07; for (const s of ['L', 'R']) P[A].feet[s][1] += 0.07; poseAll(P); }, feet: true },
    { name: 'footSliding', expect: ['footSlide'], continuous: true, build: (P, k) => { if (k) shift(P[A], 0.07, 0); poseAll(P); }, feet: true },
    { name: 'contactLostInTransition', expect: ['contactError'], interaction: { type: 'holdHands', a: A, b: B, t0: 0, t1: 99, in: 0.01, out: 0.01 }, build: (P) => { shift(P[B], 0.9, 0); poseAll(P); } },
  ];
  const controls = [
    { name: 'idleStanding', build: (P) => { for (const id of ids) for (const s of ['L', 'R']) { P[id].handWorld = P[id].handWorld || {}; } poseAll(P); for (const id of ids) { P[id].handWorld = { L: handInfo(I[id], 'L').wrist.addScaledVector(leftOf(id), 0.06), R: handInfo(I[id], 'R').wrist.addScaledVector(leftOf(id), -0.06) }; } poseAll(P); } },
    { name: 'elbowFlexed90', build: (P) => { poseAll(P); P[A].handWorld = { ...P[A].handWorld, R: wp(I[A], 'rightUpperArm').add(V(0, -0.26, 0)).addScaledVector(fwdOf(A), 0.24).addScaledVector(leftOf(A), -0.08) }; poseAll(P); } },
    { name: 'headTurned40', build: (P) => { poseAll(P); rotWorld(A, 'head', V(0, 1, 0), 0.7); } },
    { name: 'standingOnTread', needs: 'stairs', build: (P) => { const st = Object.keys(M.surfaces.stairs)[0], c = M.surfaces.onTread(st, 2, 0, -0.08); const dy = c[2]; shift(P[A], c[0] - P[A].root[0], c[1] - P[A].root[1]); P[A].rootY = (P[A].rootY || 0) + dy; for (const s of ['L', 'R']) P[A].feet[s][1] += dy; const y1 = M.surfaces.stairs[st].yaw, dy0 = y1 - (P[A].yaw || 0), cs = Math.cos(dy0), sn = Math.sin(dy0);
      for (const sd of ['L', 'R']) { const f = P[A].feet[sd], ox = f[0] - P[A].root[0], oz = f[2] - P[A].root[1]; f[0] = P[A].root[0] + ox * cs + oz * sn; f[2] = P[A].root[1] - ox * sn + oz * cs; }
      P[A].yaw = y1; poseAll(P); }, feet: true }, // feet turned with the body (same rotation convention as root yaw)
    { name: 'holdHandsPrimitive', interaction: { type: 'holdHands', a: A, b: B, t0: 0, t1: 99, in: 0.01, out: 0.01 }, pipeline: true, spacing: 0.54 },
    { name: 'sideHugPrimitive', interaction: { type: 'sideHug', a: A, b: B, t0: 0, t1: 99, in: 0.01, out: 0.01 }, pipeline: true, spacing: 0.4 },
    { name: 'shoulderLeanPrimitive', interaction: { type: 'shoulderLean', a: B, b: A, t0: 0, t1: 99, in: 0.01, out: 0.01 }, pipeline: true, spacing: 0.42 },
  ];
  const sev = (v) => (v.sev === 'block' ? 2 : v.sev === 'warn' ? 1 : 0);
  const key = (v) => (v.type === 'anatomy' ? 'anatomy:' + v.metric : v.type);
  const hasStairs = M.surfaces && Object.keys(M.surfaces.stairs || {}).length > 0;
  const results = [];
  const setSpacing = (P, sp) => { const ax = leftOf(A); const mid = V(base[A].root[0] + base[B].root[0], 0, base[A].root[1] + base[B].root[1]).multiplyScalar(0.5); const a = mid.clone().addScaledVector(ax, sp / 2), b = mid.clone().addScaledVector(ax, -sp / 2); shift(P[A], a.x - P[A].root[0], a.z - P[A].root[1]); shift(P[B], b.x - P[B].root[0], b.z - P[B].root[1]); P[B].yaw = P[A].yaw; };
  // facing the same way for the pair controls (A's yaw)
  const runPipeline = (P, spec) => {
    const saveI = M.interactions, saveFix = M.fix; M.interactions = [spec]; M.fix = true; M.lastT = null;
    let out = null;
    for (let k = 0; k < 12; k++) { const Q = Object.fromEntries(ids.map((id) => [id, clone(P[id])])); M.frame(t0 + k / 30, 1 / 30, Q, I, {}); out = M.last.violations; }
    M.interactions = saveI; M.fix = saveFix; M.lastT = null;
    return out;
  };
  for (const c of cases) {
    if (c.needs === 'stairs' && !hasStairs) { results.push({ name: c.name, kind: 'broken', skipped: 'no stairs in scene' }); continue; }
    const T = performance.now();
    let P = fresh(), vs;
    if (c.continuous) {
      for (const id of ids) M.state[id] = {};
      c.build(P, 0); const st = {}; checkFeet(I[A], M.surfaces, { swingL: -1, swingR: -1 }, st);
      P = fresh(); c.build(P, 1); vs = checkFeet(I[A], M.surfaces, { swingL: -1, swingR: -1 }, st).map((f) => ({ ...f, ids: [A] }));
    } else {
      c.build(P);
      vs = measure(P, c.interaction ? { final: true, active: [c.interaction], contacts: [] } : {});
      if (c.feet) vs = vs.concat(checkFeet(I[A], M.surfaces, { swingL: -1, swingR: -1 }, {}).map((f) => ({ ...f, ids: [A] })));
    }
    const ms = performance.now() - T;
    const hit = vs.filter((v) => c.expect.includes(key(v)) && sev(v) > 0 && (v.ids || []).includes(A));
    const worst = hit.reduce((m, v) => Math.max(m, Math.abs(v.value)), 0);
    const r = { name: c.name, kind: 'broken', expect: c.expect, detected: hit.length > 0, severity: hit.reduce((m, v) => Math.max(m, sev(v)), 0) === 2 ? 'block' : hit.length ? 'warn' : 'none', worst: +worst.toFixed(4), ms: +ms.toFixed(2) };
    if (c.debugJoint) r.debug = measureJoints(I[A], { fingers: false }).filter((m) => m.joint === c.debugJoint).map((m) => [m.metric, +m.value.toFixed(1)]);
    if (c.fix) { // collision: run the full corrector on the same authored poses (handWorld targets survive the pipeline)
      const post = runPipeline(P, { type: 'idle', a: A, b: B, t0: 0, t1: -1 });
      const ph = post.filter((v) => c.expect.includes(key(v)) && (v.ids || []).includes(A));
      r.after = { blocking: ph.filter((v) => v.sev === 'block').length, worst: +ph.reduce((m, v) => Math.max(m, Math.abs(v.value)), 0).toFixed(4) };
    }
    if (c.boneFix) { correctWrists(I[A]); correctFingers(I[A]); updateProxies(I[A]); const ph = measure(P).filter((v) => c.expect.includes(key(v)) && (v.ids || []).includes(A)); r.after = { blocking: ph.filter((v) => v.sev === 'block').length, worst: +ph.reduce((m, v) => Math.max(m, Math.abs(v.value)), 0).toFixed(4) }; }
    results.push(r);
  }
  for (const c of controls) {
    if (c.needs === 'stairs' && !hasStairs) { results.push({ name: c.name, kind: 'control', skipped: 'no stairs in scene' }); continue; }
    const T = performance.now();
    let P = fresh(), vs;
    if (c.pipeline) { setSpacing(P, c.spacing); vs = runPipeline(P, c.interaction); }
    else { c.build(P); vs = measure(P); if (c.feet) vs = vs.concat(checkFeet(I[A], M.surfaces, { swingL: -1, swingR: -1 }, {}).map((f) => ({ ...f, ids: [A] }))); }
    const blocks = vs.filter((v) => v.sev === 'block'), warns = vs.filter((v) => v.sev === 'warn');
    results.push({ name: c.name, kind: 'control', falsePositiveBlocks: blocks.length, warnings: warns.length, blockTypes: [...new Set(blocks.map(key))], blockDetail: blocks.slice(0, 6).map((v) => [key(v), (v.ids || []).join('+'), [].concat(v.regions || v.joint || []).slice(0, 2).join('/'), +(+v.value).toFixed(3)]), ms: +(performance.now() - T).toFixed(2), ...(c.pipeline ? { afterCorrection: true } : {}) });
  }
  // restore
  poseAll(fresh());
  return results;
}
