// Seated skirt drape (owner 2026-12-18: skirts and dresses must be able to sit without clipping or lampshading).
// VRoid hangs the front/back skirt chains off the thigh joints. When a thigh lifts toward horizontal, the chain roots
// swing up toward the belly and keep their A-line flare, so the skirt floats over the lap like a tray and the legs
// pass through the cloth. After the spring update, while a thigh is lifted forward:
//   1. the chain roots are pinned back at the waist (their hips-space rest position), lifted clear of the thigh top;
//   2. front chains are laid along the top of the thigh, just outside its surface (r0/r1 radius + gap);
//   3. back chains lie back over the seat top; the hip-hung side panels swing a little out and forward,
//      so the cloth between them and the lap wraps around the outside of the thigh.
// The blend is 0 while the thigh hangs (standing, walking, dancing: standing stills are pixel-identical) and
// reaches 1 once the thigh is about 75° forward (seated); a 40° knee lift stays untouched.
// Chains shorter than ~0.14 m (short pleated skirts) are left alone: their thin pleats tore apart when turned.
// Bones only; the springs keep their own state. Note: three-vrm turns matrixAutoUpdate off on spring joints, so every
// change here calls updateMatrix() explicitly. Used by the renderer (character.js) and the studio preview.
import * as THREE from 'three';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const _f = new THREE.Vector3(), _fw = new THREE.Vector3(), _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _down = new THREE.Vector3(0, -1, 0);

// chain length -> drape weight: long skirts and dresses (~0.28 m chains) get the full drape; short pleated skirts
// (~0.09 m, the academy uniforms) are left alone: their thin pleats tore apart when turned (checked 2026-12-18)
const _p = new THREE.Vector3(), _p2 = new THREE.Vector3();
function chainWeight(bones) {
  let len = 0;
  for (let i = 0; i < bones.length - 1; i++) len += bones[i].getWorldPosition(_p).distanceTo(bones[i + 1].getWorldPosition(_p2));
  return THREE.MathUtils.smoothstep(len, 0.14, 0.22);
}

export function setupSkirtSeat(vrm) {
  const hb = (n) => vrm.humanoid.getRawBoneNode(n);
  const legs = { L: [hb('leftUpperLeg'), hb('leftLowerLeg')], R: [hb('rightUpperLeg'), hb('rightLowerLeg')] };
  const chains = [];
  for (const [side, [thigh, knee]] of Object.entries(legs)) {
    if (!thigh || !knee) continue;
    for (const root of thigh.children) {
      if (!/skirt/i.test(root.name)) continue;
      const bones = [];
      for (let b = root; b; b = b.children.find((c) => /skirt/i.test(c.name))) bones.push(b);
      if (bones.length >= 2 && chainWeight(bones) > 0) chains.push({ side, thigh, knee, bones, k: chainWeight(bones), rest: root.position.clone(), back: /back/i.test(root.name) || root.position.z > 0.02 });
    }
  }
  // side panels hang from the hips: collect them too (they swing out and forward over the seat edge when seated)
  const hips = hb('hips'), sides = [];
  for (const root of hips?.children || []) {
    if (!/skirt/i.test(root.name)) continue;
    const bones = [];
    for (let b = root; b; b = b.children.find((c) => /skirt/i.test(c.name))) bones.push(b);
    if (bones.length >= 2 && chainWeight(bones) > 0) sides.push({ hips, bones, k: chainWeight(bones) });
  }
  if (chains.length) chains.sides = sides;
  return chains.length ? { chains, r0: 0.10, r1: 0.07, gap: 0.025, backDrop: 0.3, sideOut: 0.45, sideFwd: 0.6, start: 40, full: 75 } : null;
}

export function applySkirtSeat(st, amount = 1) {
  if (!st) return;
  let sAll = 0;
  for (const { thigh, knee, bones, rest, back, k } of st.chains) {
    bones[0].position.copy(rest);                             // always start from rest (no drift between frames)
    thigh.getWorldPosition(_a); knee.getWorldPosition(_b);
    const tlen = _b.distanceTo(_a);
    const axis = _b.sub(_a).normalize();                      // hip -> knee
    const deg = THREE.MathUtils.radToDeg(axis.angleTo(_down));
    const s = amount * k * THREE.MathUtils.smoothstep(deg, st.start, st.full);
    if (s <= 0.001) { bones[0].updateMatrix(); bones[0].updateMatrixWorld(true); continue; }
    // 1) the chain root hangs off the thigh joint, so a lifted thigh swings it up to the belly: pin it to the waist
    //    (VRoid rest bones carry translation only, so its hips-space rest position is thigh.position + root.position)
    const root = bones[0], hips = thigh.parent;
    _c.copy(thigh.position).add(root.position); hips.localToWorld(_c);
    thigh.updateWorldMatrix(true, false); root.updateMatrixWorld(true); root.getWorldPosition(_d); _d.lerp(_c, s);
    if (!back) {                                               // keep the pinned root outside the thigh's top surface
      _f.copy(_d).sub(_a); const al = _f.dot(axis); _f.addScaledVector(axis, -al);
      const need = st.r0 * tlen / 0.42 + st.gap, have = _f.length();
      if (have > 1e-6 && have < need) _d.addScaledVector(_f.divideScalar(have), (need - have) * s);
    }
    root.position.copy(thigh.worldToLocal(_d.clone())); root.updateMatrix(); root.updateMatrixWorld(true);
    // 2) lay each segment onto the thigh surface on the side it started on (front -> on top of the lap);
    //    chains on the underside (back panels) hang straight down onto the seat instead of cutting through the thigh
    for (let i = 0; i < bones.length - 1; i++) {
      const bone = bones[i], next = bones[i + 1];
      bone.getWorldPosition(_c); next.getWorldPosition(_d);
      const dir = _d.sub(_c); const len = dir.length(); if (len < 1e-5) continue; dir.divideScalar(len);
      _f.copy(_c).sub(_a); const along = _f.dot(axis); _f.addScaledVector(axis, -along);
      if (_f.lengthSq() < 1e-8) continue;
      _f.normalize();                                          // radial direction of this joint around the thigh
      if (back) {                               // under the thigh: lie back and down over the seat
        _f.copy(axis).negate(); _f.y = 0; _f.normalize().addScaledVector(_down, st.backDrop).normalize();
      }
      else {
        const al2 = Math.min(along + len, tlen * 1.1), u = THREE.MathUtils.clamp(al2 / tlen, 0, 1);
        const r = (st.r0 + (st.r1 - st.r0) * u) * tlen / 0.42 + st.gap;
        _f.multiplyScalar(r).addScaledVector(axis, al2).add(_a).sub(_c).normalize();   // toward the surface point
      }
      if (dir.dot(_f) > 0.9999) continue;
      _q.setFromUnitVectors(dir, _f);
      _q.slerp(_pq.identity(), 1 - s);
      bone.parent.getWorldQuaternion(_pq);
      const pinv = _pq.clone().invert();
      bone.quaternion.premultiply(_pq).premultiply(_q).premultiply(pinv);
      bone.updateMatrix(); bone.updateMatrixWorld(true);       // spring joints run with matrixAutoUpdate off
    }
    sAll += s / st.chains.length;
  }
  // hip-hung side panels: swing outward and forward so the cloth between them and the lap goes around the thigh
  if (sAll > 0.001) for (const { hips, bones, k } of st.chains.sides || []) {
    hips.getWorldPosition(_a);
    const fwd = _fw.set(0, 0, 0);
    for (const { thigh, knee } of st.chains) { thigh.getWorldPosition(_b); knee.getWorldPosition(_c); fwd.add(_c.sub(_b)); }
    fwd.y = 0; fwd.normalize();
    for (let i = 0; i < bones.length - 1; i++) {
      const bone = bones[i], next = bones[i + 1];
      bone.getWorldPosition(_c); next.getWorldPosition(_d);
      const dir = _d.sub(_c); const len = dir.length(); if (len < 1e-5) continue; dir.divideScalar(len);
      _f.copy(_c).sub(_a); _f.y = 0; _f.addScaledVector(fwd, -_f.dot(fwd)); if (_f.lengthSq() < 1e-8) continue;
      _f.normalize().multiplyScalar(st.sideOut).addScaledVector(fwd, st.sideFwd).add(_down).normalize();
      if (dir.dot(_f) > 0.9999) continue;
      _q.setFromUnitVectors(dir, _f); _q.slerp(_pq.identity(), 1 - sAll * k);
      bone.parent.getWorldQuaternion(_pq);
      const pinv = _pq.clone().invert();
      bone.quaternion.premultiply(_pq).premultiply(_q).premultiply(pinv);
      bone.updateMatrix(); bone.updateMatrixWorld(true);       // spring joints run with matrixAutoUpdate off
    }
  }
}

// put the pinned chain roots back at rest (call before a fresh spring settle, e.g. a new still in the studio)
export function resetSkirtSeat(st) {
  for (const { bones, rest } of st?.chains || []) { bones[0].position.copy(rest); bones[0].updateMatrix(); bones[0].updateMatrixWorld(true); }
}
