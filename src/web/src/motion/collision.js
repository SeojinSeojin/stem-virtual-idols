// vrm-collision-guard: capsule first pass (inter-character, self, hair), declared-contact tolerances, swept checks
// between frames, and partner spring colliders so hair/skirts are pushed off the partner instead of passing through.
import * as THREE from 'three';
import { V, capsuleCapsule } from './geom.js';
import { selfPairAllowed } from './proxies.js';
import { VRMSpringBoneCollider, VRMSpringBoneColliderShapeCapsule } from '@pixiv/three-vrm';

// Tolerances (m of capsule overlap). Capsule radii are 70-75th percentile fits of the real surface, so touching
// surfaces already overlap by ~0.5-1.5 cm; see docs/IDOL_MOTION.md for the calibration runs.
export const TOL = {
  inter: { warn: 0.015, block: 0.03 },        // undeclared contact between members
  intended: { warn: 0.03, block: 0.05 },      // declared contact regions (hand-hold, hug, lean)
  self: { warn: 0.022, block: 0.04 },         // non-adjacent self overlap
  thighs: { warn: 0.035, block: 0.06 },       // thighs touch at rest; only deep crossings count
  armFlank: { warn: 0.04, block: 0.065 },     // own arm resting on the own torso: the twin torso capsules overestimate the flanks and vest/flesh compress
  finger: { warn: 0.006, block: 0.012 },      // finger-through-finger
  hair: { warn: 0.02, block: 0.04 },          // hair spring joints inside a partner's head/torso
};

const groupsOf = (p) => [p.region, p.group, p.region.replace(/[AB]$/, '')];
// contact = {a:idolId, b:idolId, ra:[regions|groups], rb:[...]} ; '*' matches anything
function declared(contacts, ia, pa, ib, pb) {
  for (const c of contacts || []) {
    let A = pa, B = pb;
    if (c.a === ib && c.b === ia) { A = pb; B = pa; } else if (!(c.a === ia && c.b === ib)) continue;
    const ok = (list, p) => list.includes('*') || groupsOf(p).some((g) => list.includes(g));
    if (ok(c.ra, A) && ok(c.rb, B)) return c;
  }
  return null;
}

function aabb(idol) {
  const lo = V(Infinity, Infinity, Infinity), hi = V(-Infinity, -Infinity, -Infinity);
  for (const p of idol.proxies) { lo.min(p.a).min(p.b); hi.max(p.a).max(p.b); }
  return { lo: lo.subScalar(0.1), hi: hi.addScalar(0.1) };
}
const overlapBox = (A, B) => A.lo.x <= B.hi.x && A.hi.x >= B.lo.x && A.lo.y <= B.hi.y && A.hi.y >= B.lo.y && A.lo.z <= B.hi.z && A.hi.z >= B.lo.z;

// Interpolated copy of proxies between the previous and current frame (swept check for fast limbs).
function lerpCaps(prev, cur, u) { return cur.map((p, i) => ({ ...p, a: prev[i].a.clone().lerp(p.a, u), b: prev[i].b.clone().lerp(p.b, u) })); }
export function snapshotProxies(idol) { return idol.proxies.map((p) => ({ a: p.a.clone(), b: p.b.clone() })); }

function interPairs(A, B, PA, PB, contacts, out, tag) {
  for (const pa of PA) for (const pb of PB) {
    if (pa.region === 'nose' && pb.group !== 'head' && pb.group !== 'hand' && pb.group !== 'finger') continue;
    const r = capsuleCapsule(pa, pb);
    if (r.sep > -0.004) continue;
    const c = declared(contacts, A.id, pa, B.id, pb);
    const fing = pa.group === 'finger' && pb.group === 'finger';
    const T = c ? TOL.intended : fing ? TOL.finger : TOL.inter;
    const depth = -r.sep;
    if (depth <= T.warn) continue;
    out.push({ type: c ? 'contactTooDeep' : 'penetration', ids: [A.id, B.id], regions: [pa.region, pb.region], groups: [pa.group, pb.group],
      value: depth, tol: depth > T.block ? T.block : T.warn, sev: depth > T.block ? 'block' : 'warn', unit: 'm', n: r.n, pA: r.pA, pB: r.pB, intended: !!c, swept: tag || undefined });
  }
}

// Inter-character check for one pair; prev = snapshots from the previous frame for the swept pass.
export function checkPair(A, B, contacts, prev, sweep = 2) {
  const out = [];
  if (!A.proxies || !B.proxies || !overlapBox(aabb(A), aabb(B))) return out;
  interPairs(A, B, A.proxies, B.proxies, contacts, out);
  if (prev && prev[A.id] && prev[B.id] && sweep > 0) {
    // only if some limb moved fast enough to tunnel through a partner between frames
    let maxMove = 0;
    A.proxies.forEach((p, i) => { maxMove = Math.max(maxMove, p.a.distanceTo(prev[A.id][i].a), p.b.distanceTo(prev[A.id][i].b)); });
    B.proxies.forEach((p, i) => { maxMove = Math.max(maxMove, p.a.distanceTo(prev[B.id][i].a), p.b.distanceTo(prev[B.id][i].b)); });
    if (maxMove > 0.04) for (let k = 1; k <= sweep; k++) {
      const u = k / (sweep + 1), sub = [];
      interPairs(A, B, lerpCaps(prev[A.id], A.proxies, u), lerpCaps(prev[B.id], B.proxies, u), contacts, sub, 'swept@' + u.toFixed(2));
      for (const v of sub) if (!out.some((o) => o.regions[0] === v.regions[0] && o.regions[1] === v.regions[1])) out.push(v);
    }
  }
  return out;
}

// Self collision among non-adjacent regions. baseline: rest-pose overlaps (subtracted) per pair key.
export function checkSelf(idol, selfContacts = []) {
  const out = [], P = idol.proxies;
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const p = P[i], q = P[j];
    if (!selfPairAllowed(p, q)) continue;
    const r = capsuleCapsule(p, q);
    if (r.sep > -0.004) continue;
    const key = p.region + '|' + q.region;
    const base = (idol.selfBaseline && idol.selfBaseline[key]) || 0;
    const fing = p.group === 'finger' && q.group === 'finger';
    const decl = selfContacts.some((c) => [p.group, p.region].some((g) => c.includes(g)) && [q.group, q.region].some((g) => c.includes(g)));
    const arm = (g) => g === 'upperArm' || g === 'forearm', core = (g) => g === 'torso' || g === 'pelvis';
    const flank = (arm(p.group) && core(q.group)) || (arm(q.group) && core(p.group));
    const T = fing ? TOL.finger : p.group === 'thigh' && q.group === 'thigh' ? TOL.thighs : flank ? TOL.armFlank : decl ? TOL.intended : TOL.self;
    const depth = -r.sep - base;
    if (depth <= T.warn) continue;
    out.push({ type: 'selfPenetration', ids: [idol.id], regions: [p.region, q.region], groups: [p.group, q.group], value: depth, tol: depth > T.block ? T.block : T.warn,
      sev: depth > T.block ? 'block' : 'warn', unit: 'm', n: r.n, pA: r.pA, pB: r.pB });
  }
  return out;
}
// Record rest/neutral overlaps so that legitimately touching non-adjacent regions (e.g. inner thighs) are not flagged.
export function recordSelfBaseline(idol) {
  idol.selfBaseline = {};
  const P = idol.proxies;
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const r = capsuleCapsule(P[i], P[j]);
    if (r.sep < 0) idol.selfBaseline[P[i].region + '|' + P[j].region] = -r.sep;
  }
}

// Hair spring joints of A inside B's head/neck/torso/arms.
export function checkHair(A, B, contacts = []) {
  const out = [];
  if (!A.hairProxies || !B.proxies) return out;
  const targets = B.proxies.filter((p) => ['head', 'neck', 'torso', 'upperArm', 'forearm', 'hand'].includes(p.group));
  let worst = null;
  for (const h of A.hairProxies) for (const t of targets) {
    const r = capsuleCapsule(h, t);
    // hair resting on a declared contact (temple-to-head, cheek on shoulder) compresses: judge it like intended contact
    const headProxy = A.proxies && A.proxies.find((p) => p.group === 'head');
    const intended = headProxy && declared(contacts, A.id, headProxy, B.id, t);
    const d = -r.sep - (intended ? TOL.intended.block - TOL.hair.warn : 0);
    if (d > TOL.hair.warn && (!worst || d > worst.value)) worst = { type: 'hairPenetration', ids: [A.id, B.id], regions: ['hair', t.region], groups: ['hair', t.group], value: d, unit: 'm', n: r.n, pA: r.pA, pB: r.pB, joint: h.id };
  }
  if (worst) { worst.sev = worst.value > TOL.hair.block ? 'block' : 'warn'; worst.tol = worst.value > TOL.hair.block ? TOL.hair.block : TOL.hair.warn; out.push(worst); }
  return out;
}

// Preventive fix for hair and cloth: add the partner's head/neck/chest/shoulder/arm capsules as spring-bone colliders
// of every hair/skirt chain (three-vrm VRMSpringBoneColliderShapeCapsule, radii in the collider's local space).
export async function linkPartnerColliders(A, B) {
  const sbm = A.vrm.springBoneManager; if (!sbm || !B.proxies) return 0;
  const colliders = [];
  for (const p of B.proxies) {
    if (!['head', 'neck', 'torso', 'upperArm', 'forearm', 'pelvis', 'thigh'].includes(p.group)) continue;
    const shape = new VRMSpringBoneColliderShapeCapsule({ offset: p.la.clone(), tail: p.lb.clone(), radius: p.r * 0.95 });
    const c = new VRMSpringBoneCollider(shape); p.nodeRef.add(c); colliders.push(c);
  }
  const group = { colliders, name: 'partner:' + B.id };
  let n = 0;
  for (const j of sbm.joints) if (/hair|skirt|bang|tail|bob|pony/i.test(j.bone.name)) { j.colliderGroups = [...(j.colliderGroups || []), group]; n++; }
  return n;
}

// ---------------- corrections ----------------
// Raw overlaps for the corrector: every limb (hand/finger/forearm/upper arm) overlap with another body region and every
// torso/head overlap between members, measured from zero (not from the warning threshold) so the push grows
// continuously with the overlap and corrected motion never pops when a threshold is crossed.
const LIMB = ['hand', 'finger', 'forearm', 'upperArm'];
export function rawOverlaps(idols, ids, contacts) {
  const out = [];
  for (let i = 0; i < ids.length; i++) for (let j = i; j < ids.length; j++) {
    const A = idols[ids[i]], B = idols[ids[j]], self = i === j;
    if (!self && !overlapBox(aabb(A), aabb(B))) continue;
    for (const pa of A.proxies) for (const pb of B.proxies) {
      if (self && (pa === pb || !selfPairAllowed(pa, pb) || pa.id > pb.id)) continue;
      const limb = LIMB.includes(pa.group) || LIMB.includes(pb.group), core = ['torso', 'pelvis', 'head', 'neck'];
      if (self && !(limb && !(LIMB.includes(pa.group) && LIMB.includes(pb.group)))) continue;
      if (!self && !limb && !(core.includes(pa.group) && core.includes(pb.group))) continue;
      if (pa.group === 'finger' && pb.group === 'finger') continue;
      const hf = ['hand', 'finger'];
      if (!self && hf.includes(pa.group) && hf.includes(pb.group) && declared(contacts, A.id, pa, B.id, pb)) continue; // a clasp overlaps by design
      const r = capsuleCapsule(pa, pb);
      if (!self && declared(contacts, A.id, pa, B.id, pb)?.exact) continue; // the contact places this hand on the cloth itself; it is still measured
      const intended = !self && !!declared(contacts, A.id, pa, B.id, pb);
      const base = self ? (A.selfBaseline && A.selfBaseline[pa.region + '|' + pb.region]) || 0 : 0;
      const allowed = (intended ? 0.012 : 0.004) + base;
      if (-r.sep <= allowed) continue;
      out.push({ type: self ? 'selfPenetration' : 'penetration', ids: self ? [A.id] : [A.id, B.id], regions: [pa.region, pb.region], groups: [pa.group, pb.group], value: -r.sep - allowed, n: r.n, intended });
    }
  }
  return out;
}

// Pose edits from raw overlaps: hand targets pushed out of the partner/own body along the contact normal, elbows
// raised off a partner's head/neck, torsos/heads leaned apart by the overlap (never a big shove apart).
// edits[id] = {hand:{L,R: Vector3 offset}, pole:{L,R: Vector3}, chest:[x,y,z], head:[x,y,z]}.
export function planCorrections(overlaps, idols, margin = 0.006) {
  const edits = {};
  const E = (id) => edits[id] || (edits[id] = { hand: {}, pole: {}, poleW: {}, chest: [0, 0, 0], head: [0, 0, 0] });
  const handGroups = ['hand', 'finger', 'forearm'];
  for (const v of overlaps) {
    const push = v.value + margin * Math.min(1, v.value / 0.01); // continuous from zero overlap
    for (const k of [0, 1]) {
      const id = v.ids.length === 1 ? v.ids[0] : v.ids[k], g = v.groups[k], region = v.regions[k];
      const dir = k === 0 ? v.n.clone().negate() : v.n.clone(); // away from the other proxy
      const side = /L($|_|[AB]$)/.test(region) || /fingerL/.test(region) ? 'L' : /R($|_|[AB]$)/.test(region) || /fingerR/.test(region) ? 'R' : null;
      const other = v.groups[1 - k];
      if (handGroups.includes(g) && side) {
        const e = E(id), cur = e.hand[side] || V();
        const share = handGroups.includes(other) && v.ids.length === 2 ? 0.55 : 1; // hand-hand: both hands share the fix
        const want = dir.clone().multiplyScalar(push * share);
        if (want.length() > cur.length()) e.hand[side] = want;
        if (share < 1) continue;
        break; // only the limb moves; the body it touched stays put
      }
      if (g === 'upperArm' && side) {
        const e = E(id), w = Math.min(1, push / 0.03);
        if (w > (e.poleW[side] || 0)) { e.pole[side] = dir.clone().add(V(0, 0.6, 0)).normalize(); e.poleW[side] = w; }
        break;
      }
      if (['torso', 'pelvis', 'head', 'neck'].includes(g) && v.ids.length === 2 && !handGroups.includes(other) && other !== 'upperArm') {
        // lean this member's chest/head away by half the overlap (the partner takes the other half)
        const idol = idols[id], yaw = idol.root.rotation.y;
        const lx = dir.x * Math.cos(yaw) - dir.z * Math.sin(yaw), lz = dir.x * Math.sin(yaw) + dir.z * Math.cos(yaw); // world -> char
        const lever = g === 'head' || g === 'neck' ? 0.2 : 0.45, ang = Math.min(0.2, Math.asin(Math.min(1, push * 0.5 / lever)));
        const tgt = g === 'head' || g === 'neck' ? E(id).head : E(id).chest;
        tgt[0] += lz * ang; tgt[2] += -lx * ang; // pose Euler: x bends forward, z tilts to char-right
      }
    }
  }
  return edits;
}
