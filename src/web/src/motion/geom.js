// Pure geometry used by every idol-motion module (no scene access; unit-tested in Node).
import * as THREE from 'three';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const DEG = Math.PI / 180;

// Closest points between segments p1-q1 and p2-q2 (Ericson, Real-Time Collision Detection 5.1.9).
// Returns { d, s, t, c1, c2 } with d the distance between the closest points.
export function segSeg(p1, q1, p2, q2, out = {}) {
  const d1 = q1.clone().sub(p1), d2 = q2.clone().sub(p2), r = p1.clone().sub(p2);
  const a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r);
  let s, t;
  if (a <= 1e-12 && e <= 1e-12) { s = t = 0; }
  else if (a <= 1e-12) { s = 0; t = clamp(f / e); }
  else {
    const c = d1.dot(r);
    if (e <= 1e-12) { t = 0; s = clamp(-c / a); }
    else {
      const b = d1.dot(d2), den = a * e - b * b;
      s = den > 1e-12 ? clamp((b * f - c * e) / den) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a); } else if (t > 1) { t = 1; s = clamp((b - c) / a); }
    }
  }
  const c1 = p1.clone().addScaledVector(d1, s), c2 = p2.clone().addScaledVector(d2, t);
  out.c1 = c1; out.c2 = c2; out.s = s; out.t = t; out.d = c1.distanceTo(c2);
  return out;
}

// Capsule-capsule signed separation: negative = penetration depth. n points from capsule A toward B.
export function capsuleCapsule(A, B) {
  const r = segSeg(A.a, A.b, B.a, B.b);
  const sep = r.d - A.r - B.r;
  let n = r.c2.clone().sub(r.c1);
  if (n.lengthSq() < 1e-12) n = V(0, 1, 0); else n.normalize();
  return { sep, n, pA: r.c1.clone().addScaledVector(n, A.r), pB: r.c2.clone().addScaledVector(n, -B.r), s: r.s, t: r.t };
}

export function pointSegment(p, a, b) {
  const ab = b.clone().sub(a), t = clamp(p.clone().sub(a).dot(ab) / Math.max(1e-12, ab.lengthSq()));
  const c = a.clone().addScaledVector(ab, t);
  return { d: p.distanceTo(c), t, c };
}

// Signed distance from p to an oriented box {c (center), q (quaternion), h (half extents Vector3)}.
export function pointBoxSDF(p, box) {
  const lp = p.clone().sub(box.c).applyQuaternion(box.qi || (box.qi = box.q.clone().invert()));
  const dx = Math.abs(lp.x) - box.h.x, dy = Math.abs(lp.y) - box.h.y, dz = Math.abs(lp.z) - box.h.z;
  const out = Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0));
  return out + Math.min(Math.max(dx, dy, dz), 0);
}

// Capsule vs oriented box by sampling the axis (adequate for limb-vs-step checks at cm tolerance).
export function capsuleBoxSep(cap, box, n = 7) {
  let best = { sep: Infinity, p: null };
  for (let i = 0; i < n; i++) {
    const p = cap.a.clone().lerp(cap.b, i / (n - 1));
    const s = pointBoxSDF(p, box) - cap.r;
    if (s < best.sep) best = { sep: s, p };
  }
  return best;
}

// Swing-twist decomposition of q about unit axis: q = swing * twist. Returns signed twist angle (rad)
// and the swing quaternion.
export function swingTwist(q, axis) {
  const ra = V(q.x, q.y, q.z), p = axis.clone().multiplyScalar(ra.dot(axis));
  const twist = new THREE.Quaternion(p.x, p.y, p.z, q.w);
  if (twist.lengthSq() < 1e-12) twist.identity(); else twist.normalize();
  const swing = q.clone().multiply(twist.clone().invert());
  let ang = 2 * Math.atan2(V(twist.x, twist.y, twist.z).dot(axis), twist.w);
  if (ang > Math.PI) ang -= 2 * Math.PI; if (ang < -Math.PI) ang += 2 * Math.PI;
  return { twist: ang, swing, twistQ: twist };
}

// Angle (rad) of a rotation quaternion.
export const qAngle = (q) => 2 * Math.acos(clamp(Math.abs(q.w), 0, 1));

// Soft limit: identity below `knee` fraction of lim, then smoothly saturates at lim (C1, monotonic) so
// corrected motion never snaps. Works for signed values.
export function softLimit(x, lo, hi, knee = 0.8) {
  const f = (v, l) => { // v >= 0, l > 0
    const k = l * knee; if (v <= k) return v;
    const room = l - k; return k + room * Math.tanh((v - k) / room);
  };
  if (x >= 0) return hi <= 0 ? Math.min(x, hi) : f(x, hi);
  return lo >= 0 ? Math.max(x, lo) : -f(-x, -lo);
}

// Basis quaternion that maps (a0,b0) -> (a1,b1) (a = primary axis, b = secondary, orthogonalized).
export function frameMap(a0, b0, a1, b1) {
  const m0 = basis(a0, b0), m1 = basis(a1, b1);
  return new THREE.Quaternion().setFromRotationMatrix(m1.multiply(m0.transpose()));
}
function basis(a, b) {
  const x = a.clone().normalize(), z = x.clone().cross(b).normalize(), y = z.clone().cross(x);
  return new THREE.Matrix4().makeBasis(x, y, z);
}

// Deterministic hash string for cache keys (FNV-1a 32 on a JSON string).
export function fnv(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16); }
