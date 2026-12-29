// Body skin that lies fully under a top can poke through it when an upper arm twists far (seen on the YUL and HAEON hoodies in
// motion-capture playback). hideCoveredSkin() drops those triangles once, in the rest pose. Only shoulder, upper-arm and chest skin
// is considered: hands, forearms and the neck stay, so open cuffs and collars never look hollow. Tops without real sleeves
// (bare shoulders, detached sleeves) are left alone: there the skin around the armhole is meant to be seen.
import * as THREE from 'three';

const rays = [[0, 0, 0], [0.4, 0, 0], [-0.4, 0, 0], [0, 0.4, 0], [0, -0.4, 0]].map((a) => new THREE.Vector3(...a)); // tilted too, so seams between cloth pieces do not count as openings
const REACH = 0.09; // metres of cloth distance that still counts as covered

function hits(p, n, tri, reach) { // ray p + t n against packed triangles (Moeller-Trumbore)
  for (let i = 0; i < tri.length; i += 9) {
    const e1x = tri[i + 3] - tri[i], e1y = tri[i + 4] - tri[i + 1], e1z = tri[i + 5] - tri[i + 2];
    const e2x = tri[i + 6] - tri[i], e2y = tri[i + 7] - tri[i + 1], e2z = tri[i + 8] - tri[i + 2];
    const hx = n.y * e2z - n.z * e2y, hy = n.z * e2x - n.x * e2z, hz = n.x * e2y - n.y * e2x;
    const a = e1x * hx + e1y * hy + e1z * hz;
    if (Math.abs(a) < 1e-12) continue;
    const sx = p.x - tri[i], sy = p.y - tri[i + 1], sz = p.z - tri[i + 2], u = (sx * hx + sy * hy + sz * hz) / a;
    if (u < 0 || u > 1) continue;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (n.x * qx + n.y * qy + n.z * qz) / a;
    if (v < 0 || u + v > 1) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) / a;
    if (t > -0.002 && t < reach) return true;
  }
  return false;
}

const SLEEVE = 0.88; // share of the upper-arm skin that must be under cloth (YUL and HAEON hoodies 0.92, SEOL v2_street_a 0.84)

export function hideCoveredSkin(vrm) {
  const names = new Set(), arm = new Set();
  for (const b of ['upperChest', 'chest', 'leftShoulder', 'rightShoulder', 'leftUpperArm', 'rightUpperArm']) {
    const n = vrm.humanoid.getRawBoneNode(b);
    if (n) { names.add(n); if (/UpperArm/.test(b)) arm.add(n); }
  }
  const skin = [], cloth = [];
  vrm.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const m = (Array.isArray(o.material) ? o.material[0] : o.material)?.name || '';
    if (/Outline/.test(m)) return;
    if (/Body.*SKIN/i.test(m)) skin.push(o); else if (/Tops|Onepiece/i.test(m)) cloth.push(o);
  });
  if (!skin.length || !cloth.length) return 0;
  const packed = [], v = new THREE.Vector3();
  for (const o of cloth) {
    const g = o.geometry, p = g.attributes.position;
    for (let i = 0; i < g.index.count; i++) { v.fromBufferAttribute(p, g.index.getX(i)); packed.push(v.x, v.y, v.z); }
  }
  const tri = new Float32Array(packed);
  let hidden = 0, armAll = 0, armCovered = 0;
  const cut = [];
  for (const o of skin) {
    const g = o.geometry, { position: p, normal: nm, skinIndex: si, skinWeight: sw } = g.attributes, memo = new Map(), n = new THREE.Vector3();
    const covered = (k) => {
      if (!memo.has(k)) {
        let w = 0;
        for (let c = 0; c < 4; c++) if (names.has(o.skeleton.bones[si.getComponent(k, c)])) w += sw.getComponent(k, c);
        memo.set(k, w > 0.5 && rays.some((r) => hits(v.fromBufferAttribute(p, k), n.fromBufferAttribute(nm, k).normalize().add(r).normalize(), tri, REACH)));
      }
      return memo.get(k);
    };
    for (const k of new Set(g.index.array)) {
      let w = 0;
      for (let c = 0; c < 4; c++) if (arm.has(o.skeleton.bones[si.getComponent(k, c)])) w += sw.getComponent(k, c);
      if (w > 0.5) { armAll++; if (covered(k)) armCovered++; }
    }
    const keep = [];
    for (let i = 0; i < g.index.count; i += 3) {
      const t = [0, 1, 2].map((c) => g.index.getX(i + c));
      if (t.every(covered)) hidden++; else keep.push(...t);
    }
    if (keep.length < g.index.count) cut.push([o, g, keep]);
  }
  console.log('upper-arm skin under cloth:', armCovered, '/', armAll);
  if (armCovered < SLEEVE * armAll) return 0;
  for (const [o, g, keep] of cut) {
    o.geometry = g.clone(); o.geometry.setIndex(keep); o.geometry.clearGroups();
    if (Array.isArray(o.material)) o.geometry.addGroup(0, keep.length, 0);
  }
  return hidden;
}

// Bare feet inside closed shoes poke through the leather in some outfits. Pull the foot skin in along its normals (rest
// pose, once). Only for shoes that cover the foot; sandals must keep the skin where it is.
export const FEET = ['leftFoot', 'rightFoot', 'leftToes', 'rightToes'], LEGS = ['hips', 'leftUpperLeg', 'rightUpperLeg'];
export function insetSkin(vrm, bones = FEET, depth = 0.009) {
  const feet = new Set(bones.map((b) => vrm.humanoid.getRawBoneNode(b)).filter(Boolean)), done = new Set();
  let moved = 0;
  vrm.scene.traverse((o) => {
    if (!o.isSkinnedMesh || done.has(o.geometry.attributes.position)) return;
    if (!/Body.*SKIN/i.test((Array.isArray(o.material) ? o.material[0] : o.material)?.name || '')) return;
    const { position: p, normal: n, skinIndex: si, skinWeight: sw } = o.geometry.attributes; done.add(p);
    for (const k of new Set(o.geometry.index.array)) {
      let w = 0;
      for (let c = 0; c < 4; c++) if (feet.has(o.skeleton.bones[si.getComponent(k, c)])) w += sw.getComponent(k, c);
      if (w < 0.5) continue;
      p.setXYZ(k, p.getX(k) - n.getX(k) * depth * w, p.getY(k) - n.getY(k) * depth * w, p.getZ(k) - n.getZ(k) * depth * w); moved++;
    }
    p.needsUpdate = true;
  });
  return moved;
}
