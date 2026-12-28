// Hands resting on the performer's own body (opt-in: choreography segment "handsOn"). Ported from the Quiz Lab "thinking / lips" pose
// (HAEON's pondering look in the speed quiz Shorts): a loose fist in front of the lips, the other forearm across the waist.
// Landmarks are measured once per model in the rest pose; the wrist follows them after the head and torso are posed.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// off and directions: [out to the hand's own side, up, forward]
const SPOTS = {
  lips: { at: 'chin', bone: 'head', off: [0.01, 0.01, 0.044], knuckle: true, F: [-0.78, 0.58, -0.1], N: [-0.3, -0.3, -0.9], pole: [0.75, -0.75, 0.05], shape: [0.4, 0.55, 0.62, 0.68, 0.72] },
  across: { at: 'waist', bone: 'spine', off: [-0.075, 0.03, 0.065], F: [-0.97, 0.1, 0.12], N: [-0.1, -0.15, -0.97], pole: [0.7, -0.6, -0.3], shape: [0.18, 0.12, 0.2, 0.27, 0.33] },
};
export function measureMarks(idol) { // call in the rest pose, before the first frame
  const s = idol.v0 ? -1 : 1, eye = idol.b('leftEye').getWorldPosition(V()).y - idol.root.position.y, head = idol.rest.head;
  const face = [], torso = [], spine = idol.b('spine').getWorldPosition(V()).sub(idol.root.position), chest = idol.b('chest').getWorldPosition(V()).sub(idol.root.position), waistY = spine.y + (chest.y - spine.y) * 0.55;
  idol.vrm.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const list = Array.isArray(o.material) ? o.material : [o.material], g = o.geometry, p = g.attributes.position, groups = g.groups.length ? g.groups : [{ start: 0, count: g.index.count, materialIndex: 0 }];
    for (const q of groups) {
      const n = list[q.materialIndex ?? 0].name || '', dst = /Face.*SKIN/i.test(n) ? face : /Tops|Onepiece/i.test(n) ? torso : null; if (!dst || /Outline/.test(n)) continue;
      for (let i = q.start; i < q.start + q.count; i++) { const k = g.index.getX(i); dst.push([p.getX(k) * s, p.getY(k), p.getZ(k) * s]); }
    }
  });
  const mid = face.filter((q) => Math.abs(q[0]) < 0.012 && q[2] > head.z + 0.03 && q[1] < eye), chinY = Math.min(...mid.map((q) => q[1])) + 0.006, near = mid.filter((q) => Math.abs(q[1] - chinY) < 0.012);
  const w = torso.filter((q) => Math.abs(q[0]) < 0.07 && Math.abs(q[1] - waistY) < 0.03);
  if (!near.length || !w.length) throw new Error(`handsOn: landmarks not found on ${idol.character}/${idol.outfit}`);
  idol.marks = { chin: V(0, chinY, Math.max(...near.map((q) => q[2]))).sub(V(0, head.y, head.z)), waist: V(0, waistY, Math.max(...w.map((q) => q[2]))).sub(V(0, spine.y, spine.z)) };
  return idol.marks;
}
export function handsOnMarks(idol, pose, handQ) { // inside Idol.apply, after the torso and head are posed
  for (const [side, name] of Object.entries(pose.handsOn)) {
    const H = SPOTS[name], S = side === 'L' ? 'left' : 'right', o = side === 'L' ? 1 : -1, sceneQ = idol.vrm.scene.getWorldQuaternion(new THREE.Quaternion()).premultiply(idol.root.quaternion.clone().invert());
    const bone = idol.b(H.bone), bq = bone.getWorldQuaternion(new THREE.Quaternion()).multiply(sceneQ.clone().invert()), W = (a) => V(a[0] * o, a[1], a[2]).applyQuaternion(bq);
    const spot = bone.getWorldPosition(V()).add(idol.marks[H.at].clone().add(V(H.off[0] * o, H.off[1], H.off[2])).applyQuaternion(bq)), F = W(H.F), N = W(H.N), q = handQ(idol, side, F, N);
    const p = H.knuckle ? spot.sub(idol.b(S + 'MiddleProximal').position.clone().applyQuaternion(q)) : spot.addScaledVector(F.clone().normalize(), -0.082);
    pose.hand[side] = { p, w: 1, q, qw: 1 }; pose[side === 'L' ? 'pl' : 'pr'] = [H.pole[0] * o, H.pole[1], H.pole[2]]; pose[side === 'L' ? 'hsL' : 'hsR'] = H.shape;
  }
}
