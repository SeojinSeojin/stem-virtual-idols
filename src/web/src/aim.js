// Head and eye direction toward a target (opt-in: storyboard "aim": true, choreography segment "headTo").
// headTo: 'cam' | '<member>' | 'prop:<id>' | [x,y,z] | [[t, target], ...] (local times). The neck and head take most of the
// turn, the eyes the rest; changes of target ease over 0.35 s, so the eyes lead and the head follows.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
function point(S, spec, id, t) {
  if (Array.isArray(spec)) return V(...spec); if (spec === 'cam') return S.camera.position.clone();
  if (spec.startsWith('prop:')) { const c = (S.sb.contacts || []).filter((k) => k.prop === spec.slice(5)).sort((a, b) => Math.abs(a.tr - t) - Math.abs(b.tr - t))[0]; const p = S.interact && S.interact.prop(spec.slice(5)); if (c && t > c.t0 && t < c.t1 - 0.2) return V(...c.at); if (p && Array.isArray(p.owner)) return V(...p.owner);
    const I = S.idols[id], y = I.root.rotation.y; return I.root.position.clone().add(V(Math.sin(y) * 0.45, 1.12, Math.cos(y) * 0.45)); } // held in front of the chest
  const o = S.idols[spec]; return o.root.position.clone().add(V(0, o.rest.head.y + 0.05, 0));
}
export function aimHead(S, idol, id, pose, t) {
  const segs = idol.choreo.segs, i = idol.choreo.segAt(t), s = segs[i];
  const list = []; // [start, target] with this segment's timeline, preceded by the previous segment's last target
  const exp = (g) => (g.headTo === undefined ? [[0, null]] : Array.isArray(g.headTo) && Array.isArray(g.headTo[0]) ? g.headTo : [[0, g.headTo]]);
  if (i > 0 && !s.at) { const l = exp(segs[i - 1]); list.push([-9, l[l.length - 1][1]]); }
  for (const [a, b] of exp(s)) list.push([s.t0 + a, b]);
  const eye = idol.root.position.clone().add(V(0, idol.rest.head.y + 0.05 + (pose.hipY || 0), 0)), yaw = pose.yaw, tor = pose.hipRot[1] + pose.spine[1] + pose.chest[1];
  const ang = (spec) => { if (!spec) return [0, 0, 0]; const d = point(S, spec, id, t).sub(eye), y = Math.atan2(d.x, d.z) - yaw, r = Math.atan2(Math.sin(y), Math.cos(y)) - tor; return [clamp(r, -1.15, 1.15), clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.6, 0.45), 1]; };
  let k = 0; while (k < list.length - 1 && list[k + 1][0] <= t) k++;
  let A = ang(list[k][1]); if (k > 0 && !(k === 1 && list[0][0] < 0 && s.at)) { const u = smooth((t - list[k][0]) / 0.35); if (u < 1) { const B = ang(list[k - 1][1]); A = A.map((v, j) => B[j] + (v - B[j]) * u); } }
  const w = A[2] * (s.headW ?? 0.85), keep = 1 - 0.75 * A[2];
  const y = A[0] * w, p = -A[1] * w * 0.85;
  pose.neck = [pose.neck[0] * keep + p * 0.35, pose.neck[1] * keep + y * 0.42, pose.neck[2]]; pose.head = [pose.head[0] * keep + p * 0.65, pose.head[1] * keep + y * 0.58, pose.head[2]];
  const cur = list[k][1]; if (cur) { idol._aim = idol._aim || new THREE.Object3D(); idol._aim.position.copy(point(S, cur, id, t)); idol._aim.updateMatrixWorld(); pose.look = idol._aim; }
}
