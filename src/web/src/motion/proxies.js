// vrm-collision-guard: model-specific collision proxies (capsules) calibrated from each model's actual skinned
// geometry in the rest pose, attached to normalized humanoid bones so they follow the final evaluated pose.
import * as THREE from 'three';
import { V, segSeg } from './geom.js';

const SIDES = { L: 'left', R: 'right' };
const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'];
const SEG = ['Proximal', 'Intermediate', 'Distal'];

// Region table. bones: humanoid bones whose dominant-weight vertices define the region. a/b: axis joints.
// group: coarse body part (adjacency + reporting). twin: elliptical torso -> two side-by-side capsules.
export function regionTable() {
  const R = [
    { id: 'head', node: 'head', bones: ['head'], a: 'head', b: null, group: 'head', axis: 'up' },
    { id: 'neck', node: 'neck', bones: ['neck'], a: 'neck', b: 'head', group: 'neck' },
    { id: 'chest', node: 'chest', bones: ['chest', 'upperChest'], a: 'chest', b: 'neck', group: 'torso', twin: true },
    { id: 'spine', node: 'spine', bones: ['spine'], a: 'spine', b: 'chest', group: 'torso', twin: true },
    { id: 'pelvis', node: 'hips', bones: ['hips'], a: 'hips', b: 'spine', group: 'pelvis', twin: true },
  ];
  for (const [s, S] of Object.entries(SIDES)) {
    R.push({ id: 'upperArm' + s, node: S + 'UpperArm', bones: [S + 'UpperArm'], a: S + 'UpperArm', b: S + 'LowerArm', group: 'upperArm', side: s });
    R.push({ id: 'forearm' + s, node: S + 'LowerArm', bones: [S + 'LowerArm'], a: S + 'LowerArm', b: S + 'Hand', group: 'forearm', side: s });
    R.push({ id: 'hand' + s, node: S + 'Hand', bones: [S + 'Hand'], a: S + 'Hand', b: S + 'MiddleProximal', group: 'hand', side: s, palm: true });
    for (const f of FINGERS) for (let k = 0; k < 3; k++) {
      const G = f === 'Thumb' ? ['Metacarpal', 'Proximal', 'Distal'] : SEG; // three-vrm v3 names VRM0 thumbs this way
      R.push({ id: `finger${s}_${f}${k}`, node: S + f + G[k], bones: [S + f + G[k]], a: S + f + G[k], b: k < 2 ? S + f + G[k + 1] : null,
        tipOf: k === 2 ? [S + f + G[1], S + f + G[2]] : null, group: 'finger', side: s, finger: f, seg: k });
    }
    R.push({ id: 'thigh' + s, node: S + 'UpperLeg', bones: [S + 'UpperLeg'], a: S + 'UpperLeg', b: S + 'LowerLeg', group: 'thigh', side: s });
    R.push({ id: 'calf' + s, node: S + 'LowerLeg', bones: [S + 'LowerLeg'], a: S + 'LowerLeg', b: S + 'Foot', group: 'calf', side: s });
    R.push({ id: 'foot' + s, node: S + 'Foot', bones: [S + 'Foot', S + 'Toes'], a: S + 'Foot', b: S + 'Toes', group: 'foot', side: s, foot: true });
  }
  return R;
}

// Material classes (VRoid naming): *_SKIN body/face, *_CLOTH, *_HAIR, *_EYE / *_FACE features.
export const matClass = (name = '') => /HAIR/i.test(name) ? 'hair' : /SKIN/i.test(name) ? 'skin' : /CLOTH|JEWEL|Shoes|Tops|Bottoms|Accessory/i.test(name) ? 'cloth' : /EYE|FACE/i.test(name) ? 'face' : 'other';

const pct = (arr, p) => { if (!arr.length) return 0; const s = Float64Array.from(arr).sort(); return s[Math.min(s.length - 1, Math.max(0, Math.floor(p * (s.length - 1))))]; };

// Collect rest-pose world vertices per humanoid bone (dominant skin weight). Spring-bone (J_Sec) vertices map to the
// nearest humanoid ancestor only for bust; skirt/sleeve/hair secondary vertices are excluded from body proxies.
export function collectVertices(idol) {
  const vrm = idol.vrm, hum = vrm.humanoid;
  vrm.scene.updateMatrixWorld(true);
  const rawToHuman = new Map();
  for (const name of Object.keys(hum.humanBones)) { const n = hum.getRawBoneNode(name); if (n) rawToHuman.set(n, name); }
  const resolve = (bone) => {
    let b = bone;
    if (rawToHuman.has(b)) return rawToHuman.get(b);
    const nm = bone.name || '';
    if (!/Bust/i.test(nm) && /J_Sec|Skirt|Sleeve|Hair|Ribbon|Tail/i.test(nm)) return null;
    while (b && !rawToHuman.has(b)) b = b.parent;
    return b ? rawToHuman.get(b) : null;
  };
  const byBone = new Map(), hairPts = [], faceFront = [];
  const v = V();
  vrm.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const geo = o.geometry, pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
    if (!si) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const groups = geo.groups.length ? geo.groups : [{ start: 0, count: geo.index ? geo.index.count : pos.count, materialIndex: 0 }];
    const cls = new Uint8Array(pos.count); // 0 unused, 1 body (skin/cloth/face), 2 hair
    for (const g of groups) {
      const c = matClass(mats[g.materialIndex ?? 0]?.name);
      const code = c === 'hair' ? 2 : c === 'other' ? 0 : c === 'skin' ? 3 : 1;
      for (let i = g.start; i < g.start + g.count; i++) { const vi = geo.index ? geo.index.getX(i) : i; if (code && !cls[vi]) cls[vi] = code; }
    }
    const cache = new Map();
    for (let i = 0; i < pos.count; i++) {
      if (!cls[i]) continue;
      let best = 0, bw = -1;
      for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
      const bone = o.skeleton.bones[best];
      if (!bone) continue;
      o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld);
      if (cls[i] === 2) { hairPts.push(v.clone()); continue; }
      let hb = cache.get(bone); if (hb === undefined) { hb = resolve(bone); cache.set(bone, hb); }
      if (!hb) continue;
      if (!byBone.has(hb)) byBone.set(hb, []);
      const pt = v.clone(); pt.skin = cls[i] === 3; byBone.get(hb).push(pt);
    }
  });
  return { byBone, hairPts };
}

// Fit one capsule (or twin capsules) to points around axis a->b (world, rest). Returns world-space capsules.
function fitRegion(pts, A, B, opts = {}) {
  if (pts.length < 8 || !A) return [];
  let axis;
  if (B) axis = B.clone().sub(A).normalize(); else axis = V(0, 1, 0);
  const ts = [], perp = [];
  let cx = V();
  for (const p of pts) { const d = p.clone().sub(A); const t = d.dot(axis); ts.push(t); const q = d.addScaledVector(axis, -t); perp.push(q); cx.add(q); }
  cx.multiplyScalar(1 / pts.length);
  if (opts.centerAxis === false) cx.set(0, 0, 0);
  const t0 = pct(ts, 0.02), t1 = pct(ts, 0.98);
  const dists = perp.map((q) => q.distanceTo(cx));
  if (opts.twin) {
    // elliptical cross-section in the character frame: lateral X, forward Z (rest pose faces +Z)
    const lat = V(1, 0, 0).addScaledVector(axis, -axis.x).normalize(), fwd = axis.clone().cross(lat).normalize();
    const xs = perp.map((q) => Math.abs(q.clone().sub(cx).dot(lat))), zs = perp.map((q) => Math.abs(q.clone().sub(cx).dot(fwd)));
    const W = pct(xs, 0.95), D = pct(zs, 0.9);
    if (W > 1.25 * D) {
      const r = D, off = W - D, len = Math.max(0, (t1 - t0) - 2 * r * 0.6);
      const mid = A.clone().addScaledVector(axis, (t0 + t1) / 2).add(cx);
      return [-1, 1].map((s) => {
        const c = mid.clone().addScaledVector(lat, s * off);
        return { a: c.clone().addScaledVector(axis, -len / 2), b: c.clone().addScaledVector(axis, len / 2), r };
      });
    }
  }
  const r = pct(dists, opts.p ?? 0.75);
  const inset = Math.min(r * (opts.inset ?? 0.7), (t1 - t0) / 2);
  const c0 = A.clone().addScaledVector(axis, t0 + inset).add(cx), c1 = A.clone().addScaledVector(axis, t1 - inset).add(cx);
  return [{ a: c0, b: c1, r }];
}

// Build per-idol proxies. Each proxy stores endpoints in its bone's local frame (normalized rig).
export function calibrateProxies(idol, cfg = {}) {
  const { byBone, hairPts } = collectVertices(idol);
  const wp = (n) => { const b = idol.b(n); return b ? b.getWorldPosition(V()) : null; };
  const out = [];
  for (const R of regionTable()) {
    const node = idol.b(R.node);
    if (!node) continue;
    let pts = R.bones.flatMap((b) => byBone.get(b) || []);
    // limbs: fit to skin when there is enough of it; loose cloth weighted to a limb (a skirt hem on the thigh, a
    // puffed sleeve) would inflate the capsule and flag a resting hand as penetration. Cloth is covered by the
    // spring colliders and the mesh-level check instead.
    if (/^(thigh|calf|upperArm|forearm)/.test(R.id || R.region || '')) { const sk = pts.filter((p) => p.skin); if (sk.length >= 40) pts = sk; }
    let A = wp(R.a), B = R.b ? wp(R.b) : null;
    if (!A || (R.b && !B)) continue;
    if (R.twin) {
      // VRoid skin weights give the spine only a band across the back, so torso regions are horizontal slabs of
      // every torso vertex (skin + clothing) between this region's joints instead of per-bone weights.
      const torso = ['hips', 'spine', 'chest', 'upperChest'].flatMap((b) => byBone.get(b) || []);
      const lo = R.region === 'pelvis' || R.id === 'pelvis' ? -Infinity : A.y, hi = B.y;
      pts = torso.filter((p) => p.y >= lo && p.y <= hi);
    }
    if (R.tipOf) { const p = wp(R.tipOf[0]), q = wp(R.tipOf[1]); if (p && q) B = q.clone().add(q.clone().sub(p).multiplyScalar(0.85)); }
    if (R.foot && !B) B = A.clone().add(V(0, -A.y * 0.5, 0.12)); // no toes bone: ankle -> approximate ball
    let caps;
    if (R.group === 'finger') {
      // fingers are thin: radius from the closest-half of the segment's vertices, axis exactly on the bone
      caps = fitRegion(pts.length >= 8 ? pts : [A, B, A, B, A, B, A, B], A, B, { p: 0.55, inset: 0.0, centerAxis: false });
      if (caps[0]) { caps[0].a = A.clone(); caps[0].b = B.clone(); caps[0].r = Math.min(Math.max(caps[0].r, 0.006), 0.011); }
    } else if (R.palm) {
      // palm: flat; use a thin capsule from the wrist to the knuckles (fingers have their own proxies)
      caps = fitRegion(pts, A, B, { p: 0.45, inset: 0.4 });
      if (caps[0]) caps[0].r = Math.min(caps[0].r, 0.028);
    } else caps = fitRegion(pts, A, B, { twin: R.twin, p: R.group === 'head' ? 0.7 : 0.75 });
    caps.forEach((c, k) => {
      out.push({ ...R, id: caps.length > 1 ? `${R.id}${k ? 'B' : 'A'}` : R.id, region: R.id, nodeRef: node,
        la: node.worldToLocal(c.a.clone()), lb: node.worldToLocal(c.b.clone()), r: c.r, a: c.a.clone(), b: c.b.clone() });
    });
  }
  // nose: the most forward face-skin point near eye/mouth height -> small sphere on the head (face-to-face clearance)
  const head = idol.b('head'), headPts = byBone.get('head') || [];
  if (head && headPts.length) {
    let best = null; for (const p of headPts) if (!best || p.z > best.z) best = p;
    const r = 0.012, c = best.clone().add(V(0, 0, -r * 0.6));
    out.push({ id: 'nose', region: 'nose', group: 'head', nodeRef: head, la: head.worldToLocal(c.clone()), lb: head.worldToLocal(c.clone()), r, a: c.clone(), b: c.clone() });
  }
  // hair: VRM spring-joint spheres (hair cards hang from these chains)
  const hair = [];
  const sbm = idol.vrm.springBoneManager;
  if (sbm) for (const j of sbm.joints) {
    if (!/hair|bang|tail|pony|bob/i.test(j.bone.name)) continue;
    hair.push({ id: 'hair:' + j.bone.name, region: 'hair', group: 'hair', nodeRef: j.bone, la: V(), lb: V(), r: Math.max(0.012, Math.min(0.03, j.settings.hitRadius || 0.02)), a: V(), b: V() });
  }
  idol.proxies = out; idol.hairProxies = hair;
  idol.proxyMeta = { hairVerts: hairPts.length, regions: out.length, calibratedFrom: [...byBone.keys()].length };
  return out;
}

// Update proxy world endpoints from the current (final) pose.
export function updateProxies(idol) {
  for (const p of idol.proxies || []) { p.a.copy(p.la); p.nodeRef.localToWorld(p.a); p.b.copy(p.lb); p.nodeRef.localToWorld(p.b); }
  for (const p of idol.hairProxies || []) { p.nodeRef.getWorldPosition(p.a); p.b.copy(p.a); }
}

// Adjacency for self-collision exclusion: pairs that legitimately overlap at their shared joints.
const ADJ = [
  ['head', 'neck'], ['neck', 'chest'], ['head', 'chest'], ['chest', 'spine'], ['spine', 'pelvis'], ['chest', 'pelvis'],
  ['upperArm', 'chest'], ['upperArm', 'spine'], ['upperArm', 'neck'], ['upperArm', 'forearm'], ['forearm', 'hand'], ['hand', 'finger'],
  ['thigh', 'pelvis'], ['thigh', 'spine'], ['thigh', 'calf'], ['calf', 'foot'], ['thigh', 'thigh'],
];
const adjSet = new Set(ADJ.flatMap(([a, b]) => [a + '|' + b, b + '|' + a]));
export function selfPairAllowed(p, q) {
  if (p.region === q.region) return false;
  const gp = p.group === 'torso' || p.group === 'pelvis' ? p.region : p.group, gq = q.group === 'torso' || q.group === 'pelvis' ? q.region : q.group;
  const sameSide = p.side && q.side && p.side === q.side;
  if (p.group === 'finger' && q.group === 'finger') return p.side === q.side ? p.finger !== q.finger && p.seg > 0 && q.seg > 0 : true;
  if ((p.group === 'hand' && q.group === 'finger') || (q.group === 'hand' && p.group === 'finger')) return !sameSide;
  if (adjSet.has(gp + '|' + gq)) {
    if (gp === 'thigh' && gq === 'thigh') return true; // checked with the rest-overlap baseline
    if (['upperArm', 'forearm', 'hand', 'thigh', 'calf', 'foot'].includes(p.group) && p.group === q.group) return !sameSide;
    if (p.side && q.side && !sameSide) return true;
    return false;
  }
  if (p.region === 'nose' || q.region === 'nose') return false;
  return true;
}

export function capsuleOf(p) { return { a: p.a, b: p.b, r: p.r }; }
export { segSeg };
