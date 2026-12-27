// idol-ground-contact: support surfaces (flat floor, stairs, platforms, seats, slopes), sole contact points calibrated
// from each model's shoe geometry, pelvis/leg fitting, and stance checks (floating, sinking, skating, step penetration).
import * as THREE from 'three';
import { V, clamp, smooth, lerp, DEG, pointBoxSDF, capsuleBoxSep } from './geom.js';
import { collectVertices } from './proxies.js';

// ---------------- surfaces ----------------
// spec (storyboard "surfaces"):
//  {id, type:'stairs', at:[x,z], yaw:deg, steps, rise, tread, width, landing?:m, base?:y}  ascends along local +Z
//  {id, type:'box'|'seat'|'platform', at:[x,z], yaw, size:[w,h,d], base?:y}               top at base+h
//  {id, type:'slope', at:[x,z], yaw, size:[w,d], rise}                                     plane rising along +Z
export class Surfaces {
  constructor(specs = []) {
    this.specs = specs; this.boxes = []; this.slopes = []; this.stairs = {};
    for (const s of specs) {
      const yaw = (s.yaw || 0) * DEG, base = s.base || 0, q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw);
      const W = (lx, lz) => V(lx, 0, lz).applyQuaternion(q).add(V(s.at[0], 0, s.at[1]));
      if (s.type === 'stairs') {
        const st = { spec: s, yaw, q, treads: [] };
        for (let k = 1; k <= s.steps; k++) {
          const z0 = (k - 1) * s.tread, z1 = k === s.steps && s.landing ? z0 + s.landing : k * s.tread, top = base + k * s.rise;
          const c = W(0, (z0 + z1) / 2);
          this.boxes.push({ id: `${s.id}:${k}`, c: V(c.x, (base + top) / 2, c.z), q, h: V(s.width / 2, (top - base) / 2, (z1 - z0) / 2), top, step: k, surf: s.id });
          st.treads.push({ k, center: [c.x, c.z], depth: z1 - z0, top, z0, z1 });
        }
        st.treads.unshift({ k: 0, center: (() => { const c = W(0, -0.45); return [c.x, c.z]; })(), depth: 0.6, top: base, z0: -0.9, z1: 0 });
        this.stairs[s.id] = st;
      } else if (s.type === 'slope') {
        this.slopes.push({ s, q, qi: q.clone().invert(), base });
      } else {
        const [w, h, d] = s.size, c = W(0, 0);
        this.boxes.push({ id: s.id, c: V(c.x, base + h / 2, c.z), q, h: V(w / 2, h / 2, d / 2), top: base + h, seat: s.type === 'seat', surf: s.id });
      }
    }
    // provider for Choreo.grounds: height under (x,z); stepAware enables riser-clearing foot swings
    this.ground = (x, z) => this.heightAt(x, z);
    this.ground.stepAware = true; this.ground.surfaces = this;
  }
  heightAt(x, z, y = Infinity) {
    let h = 0;
    const p = V(x, 0, z);
    for (const b of this.boxes) {
      if (b.top > y + 0.25) continue; // a step far above the query point (e.g. overhead) is not support
      const lp = p.clone().sub(b.c).applyQuaternion(b.qi || (b.qi = b.q.clone().invert()));
      if (Math.abs(lp.x) <= b.h.x && Math.abs(lp.z) <= b.h.z) h = Math.max(h, b.top);
    }
    for (const sl of this.slopes) {
      const lp = p.clone().sub(V(sl.s.at[0], 0, sl.s.at[1])).applyQuaternion(sl.qi);
      const [w, d] = sl.s.size;
      if (Math.abs(lp.x) <= w / 2 && lp.z >= 0 && lp.z <= d) h = Math.max(h, sl.base + sl.s.rise * lp.z / d);
    }
    return h;
  }
  tread(id, k) { const st = this.stairs[id]; return st && st.treads.find((t) => t.k === k); }
  // world point on tread k of a stairs, lateral offset (char-left +) for a body facing up (+1) or down (-1) the stairs
  onTread(id, k, lateral = 0, along = 0) {
    const st = this.stairs[id], t = this.tread(id, k);
    const l = V(1, 0, 0).applyQuaternion(st.q), f = V(0, 0, 1).applyQuaternion(st.q);
    return [t.center[0] + l.x * lateral + f.x * along, t.center[1] + l.z * lateral + f.z * along, t.top];
  }
  // three.js meshes for the set (marble-like treads with a soft nosing line)
  buildMeshes(opts = {}) {
    const g = new THREE.Group(); g.name = 'surfaces';
    const mat = new THREE.MeshStandardMaterial({ color: opts.color || '#f3eef6', roughness: 0.38, metalness: 0.02 });
    const edge = new THREE.MeshStandardMaterial({ color: opts.edge || '#d9c7e6', roughness: 0.3, metalness: 0.15, emissive: opts.glow || '#000000', emissiveIntensity: 0.4 });
    for (const b of this.boxes) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(b.h.x * 2, b.h.y * 2, b.h.z * 2), mat);
      m.position.copy(b.c); m.quaternion.copy(b.q); m.receiveShadow = true; m.castShadow = true; g.add(m);
      if (b.step) { // nosing strip at the front edge of each tread
        const n = new THREE.Mesh(new THREE.BoxGeometry(b.h.x * 2 + 0.002, 0.012, 0.03), edge);
        n.position.copy(V(0, b.h.y - 0.006, -b.h.z + 0.015).applyQuaternion(b.q).add(b.c)); n.quaternion.copy(b.q); g.add(n);
      }
    }
    for (const sl of this.slopes) {
      const [w, d] = sl.s.size, len = Math.hypot(d, sl.s.rise);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, len), mat);
      m.position.copy(V(0, sl.base + sl.s.rise / 2 - 0.02, d / 2).applyQuaternion(sl.q).add(V(sl.s.at[0], 0, sl.s.at[1])));
      m.quaternion.copy(sl.q).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.atan2(sl.s.rise, d))); g.add(m);
    }
    return g;
  }
}

// ---------------- sole calibration ----------------
// Lowest shoe vertices (heel tip, ball, toe) in the foot bone's local frame. Heeled shoes give separate heel/ball contacts.
export function calibrateSoles(idol) {
  const { byBone } = collectVertices(idol);
  idol.soles = {};
  for (const [s, S] of [['L', 'left'], ['R', 'right']]) {
    const pts = [...(byBone.get(S + 'Foot') || []), ...(byBone.get(S + 'Toes') || [])];
    const node = idol.b(S + 'Foot');
    if (!pts.length || !node) continue;
    const minY = Math.min(...pts.map((p) => p.y));
    const low = pts.filter((p) => p.y < minY + 0.02);
    const zs = low.map((p) => p.z), zMin = Math.min(...zs), zMax = Math.max(...zs);
    const avg = (arr) => arr.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / Math.max(1, arr.length));
    const heel = avg(low.filter((p) => p.z < zMin + 0.025)), toe = avg(low.filter((p) => p.z > zMax - 0.025));
    const ballZ = lerp(zMin, zMax, 0.72), ball = avg(low.filter((p) => Math.abs(p.z - ballZ) < 0.02));
    const xs = low.filter((p) => Math.abs(p.z - ballZ) < 0.03).map((p) => p.x);
    const pts5 = [heel, ball, toe, V(Math.min(...xs), ball.y, ball.z), V(Math.max(...xs), ball.y, ball.z)].map((p) => p.clone());
    idol.soles[s] = { node, local: pts5.map((p) => node.worldToLocal(p.clone())), heelToe: zMax - zMin, minY };
  }
  return idol.soles;
}
export function solePoints(idol, side) {
  const so = idol.soles && idol.soles[side]; if (!so) return [];
  return so.local.map((p) => so.node.localToWorld(p.clone()));
}

// ---------------- pelvis / leg fit ----------------
// Lower the hips just enough that both ankle targets are reachable with a slightly bent knee (no floating foot, no
// locked knee) on uneven support. Continuous in the pose, so no popping. Returns the drop applied (m).
export function fitPelvis(idol, pose, comfort = 0.975) {
  const yaw = pose.yaw || 0, c = Math.cos(yaw), s = Math.sin(yaw);
  const L = idol.legLen * comfort;
  let drop = 0;
  for (const [side, hip] of [['L', idol.rest.hipL], ['R', idol.rest.hipR]]) {
    const hx = hip.x + (pose.hipX || 0), hz = hip.z;
    const wx = pose.root[0] + hx * c + hz * s + (pose.hipShift?.[0] || 0), wz = pose.root[1] - hx * s + hz * c + (pose.hipShift?.[1] || 0);
    const wy = (pose.rootY || 0) + hip.y + (pose.hipY || 0);
    const f = pose.feet[side], ay = f[1] + idol.ankleH;
    const hd = Math.hypot(f[0] - wx, f[2] - wz), dv = wy - ay;
    if (hd >= L) { drop = Math.max(drop, dv); continue; }
    const need = Math.sqrt(L * L - hd * hd);
    if (dv > need) drop = Math.max(drop, dv - need);
  }
  if (drop > 0) pose.hipY = (pose.hipY || 0) - drop;
  return drop;
}

// ---------------- checks ----------------
// Per-frame stance checks for one idol. state carries stance anchors between frames (reset on cuts).
export function checkFeet(idol, surfaces, low, state, opts = {}) {
  const out = [];
  const tolSink = opts.sink ?? [0.01, 0.025], tolFloat = opts.float ?? [0.015, 0.03], tolSlide = opts.slide ?? [0.015, 0.04];
  for (const side of ['L', 'R']) {
    const pts = solePoints(idol, side); if (!pts.length) continue;
    const swing = low ? (side === 'L' ? low.swingL : low.swingR) : -1;
    const stance = swing === undefined || swing < 0;
    let sink = 0, gap = Infinity;
    for (const p of pts) {
      const h = surfaces ? surfaces.heightAt(p.x, p.z, p.y) : 0;
      sink = Math.max(sink, h - p.y);
      gap = Math.min(gap, p.y - h);
    }
    if (sink > tolSink[0]) out.push({ type: 'footSink', joint: 'foot' + side, value: sink, tol: sink > tolSink[1] ? tolSink[1] : tolSink[0], sev: sink > tolSink[1] ? 'block' : 'warn', unit: 'm' });
    if (stance && !(low && low.air) && gap > tolFloat[0]) out.push({ type: 'footFloat', joint: 'foot' + side, value: gap, tol: gap > tolFloat[1] ? tolFloat[1] : tolFloat[0], sev: gap > tolFloat[1] ? 'block' : 'warn', unit: 'm' });
    // skating: the planted ball/heel must not travel during stance
    // a planted foot may pivot about its ball or its heel (a turn in place), so drift is the smaller of the two
    const key = 'st' + side, piv = [pts[0], pts[1]];
    if (low && low.slide) { state[key] = null; continue; } // authored surface ride (valley slide): feet travel on purpose
    if (stance && gap < 0.03) {
      if (!state[key]) state[key] = piv.map((p) => p.clone());
      const drift = Math.min(...piv.map((p, i) => Math.hypot(p.x - state[key][i].x, p.z - state[key][i].z)));
      if (drift > tolSlide[0]) out.push({ type: 'footSlide', joint: 'foot' + side, value: drift, tol: drift > tolSlide[1] ? tolSlide[1] : tolSlide[0], sev: drift > tolSlide[1] ? 'block' : 'warn', unit: 'm' });
    } else state[key] = null;
  }
  // limbs inside steps/platforms (solid volumes)
  if (surfaces && surfaces.boxes.length) for (const p of idol.proxies || []) {
    if (!['calf', 'thigh', 'foot'].includes(p.group)) continue;
    for (const b of surfaces.boxes) {
      const r = capsuleBoxSep(p, b);
      const tol = p.group === 'foot' ? 0.02 : 0.012; // shoe proxies are generous around the sole
      if (r.sep < -tol) out.push({ type: 'limbInStep', joint: p.region, value: -r.sep, tol, sev: -r.sep > 2 * tol + 0.01 ? 'block' : 'warn', unit: 'm', where: b.id });
    }
  }
  return out;
}

// Stair-aware swing height for Choreo.lower: lift first, travel at the top, then set down (no toe through risers).
export function stepSwingY(gFrom, gTo, gMax, u, lift) {
  const peak = Math.max(gFrom, gTo, gMax) + Math.max(lift, 0.05) + 0.04;
  return u < 0.5 ? lerp(gFrom, peak, smooth(u / 0.4)) : lerp(peak, gTo, smooth((u - 0.6) / 0.4));
}
export const stepSwingXZ = (u) => smooth((u - 0.2) / 0.6);
export { clamp };
