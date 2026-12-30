// Physical interactions between performers and objects (reusable; a song opts in with storyboard "props"/"contacts").
//
//   props:    [{ id, kind: 'crystal'|'token'|'die', value, scale, t0, t1, owner: 'yul:R' | [x,y,z], grip: 'palm'|'side',
//                toss: [{ t0, t1, h }], label: false }]
//   contacts: [{ kind: 'handoff', prop, giver: 'yul:R', taker: 'haeon:R', at: [x,y,z], t0, tm, tr, t1 },
//              { kind: 'place',   prop, giver: 'haeon:R', at, t0, tm, tr, t1 },
//              { kind: 'highfive', a: 'haeon:R', b: 'yul:L', at, t0, tm, tr, t1 },
//              { kind: 'take',    prop, taker: 'haeon:R', at, t0, tm, tr, t1 }   (out of a holder; mirror of 'place')
//              { kind: 'press',   who, at: rest centre of the button top, depth, fingers: [x,z], ... }
//              { kind: 'lever',   who, pivot, len, a0, a1, fingers: [x,z], ... }   (pulled from tm to tr)
//              any contact: from / until limit it to one shot, so a hand never reaches across a cut
//              { kind: 'touch', who: 'haeon:R', at, normal: [x,y,z], t0, tm, tr, t1 }]
//
// One contact has four times: t0 hands start to reach, tm both hands are on the object, tr the giver lets go (ownership
// transfer), t1 the arms are back. Between tm and tr both wrists are solved from ONE object pose, so the object sits in both
// hands at tr and cannot jump when it changes owner. Nothing is stored between frames: the owner, the hands and the object
// follow from t and the current skeleton, so seeking to a frame gives the same picture as playing up to it.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { glowTex, textTex } from './songworld.js';
import { ownerAt, contactWeight, deviceState, leverKnob } from './ownership.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const FONT = "Pretendard, 'Noto Sans CJK KR', 'DejaVu Sans', sans-serif";
const UP = V(0, 1, 0);
const HANDS = { // finger curls [thumb, index, middle, ring, little]
  palm: [0.12, 0.2, 0.22, 0.24, 0.26], side: [0.62, 0.6, 0.64, 0.68, 0.72], knob: [0.35, 0.5, 0.5, 0.52, 0.55], open: [0.02, 0.08, 0.08, 0.1, 0.14], flat: [0.05, 0.02, 0.02, 0.03, 0.05], pinch: [0.5, 0.56, 0.62, 0.68, 0.72],
};
export const SIZE = { capsule: { h: 0.12, r: 0.027 }, crystal: { h: 0.145, r: 0.031 }, token: { h: 0.074, r: 0.037 }, die: { h: 0.045, r: 0.024 } };

let _env = null;
export function studioEnv(renderer) { if (!_env && renderer) { const g = new THREE.PMREMGenerator(renderer); _env = g.fromScene(new RoomEnvironment(), 0.03).texture; } return _env; }
const NUM = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + String(+Math.abs(v).toFixed(2));

export function valueLabel(text, color = '#ffe6a6', h = 0.07) {
  const g = document.createElement('canvas').getContext('2d'); g.font = `800 120px ${FONT}`; const W = Math.ceil(g.measureText(text).width + 90), H = 190;
  const tex = textTex(`ival|${text}|${color}`, W, H, (c) => { c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 120px ${FONT}`; c.lineJoin = 'round'; c.shadowColor = 'rgba(10,5,30,0.9)'; c.shadowBlur = 22; c.strokeStyle = 'rgba(24,12,44,0.9)'; c.lineWidth = 16; c.strokeText(text, W / 2, H / 2); c.shadowBlur = 0; c.fillStyle = color; c.fillText(text, W / 2, H / 2); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })); s.scale.set(h * W / H, h, 1); return s;
}
// faceted gem: a six-sided double point; ghost = translucent (a value, not an object)
export function makeCrystal({ value, scale = 1, ghost = 0, color = '#f0a326', env = null, label = true }) {
  const g = new THREE.Group(), { h, r } = SIZE.crystal, H = h * scale, R = r * scale;
  const pts = [[0.001, -0.5], [0.62, -0.34], [1, 0.08], [0.86, 0.2], [0.001, 0.5]].map(([a, b]) => new THREE.Vector2(a * R, b * H));
  const geo = new THREE.LatheGeometry(pts, 6).toNonIndexed(); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color, emissive: '#ff8a12', emissiveIntensity: ghost ? 0.3 : 0.16, metalness: 0.45, roughness: 0.08, envMap: env, envMapIntensity: 1.25, flatShading: true, transparent: !!ghost, opacity: ghost || 1, depthWrite: !ghost });
  g.add(new THREE.Mesh(geo, mat));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffb84a', transparent: true, opacity: 0.18 * (ghost || 1), depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); halo.scale.setScalar(H * 2.0); g.add(halo);
  if (value !== undefined && label) { const l = valueLabel(typeof value === 'string' ? value : NUM(value), '#ffe9b0', 0.075 * Math.max(1, scale * 0.9)); l.position.y = H * 0.5 + 0.045 * Math.max(1, scale); g.add(l); g.userData.label = l; }
  g.userData = { ...g.userData, mat, halo, h: H, r: R }; return g;
}
// the catalyst: a glass capsule with a glowing teal core and honey caps; the same object in every scene
export function makeCapsule(env, scale = 1) {
  const g = new THREE.Group(), { h, r } = SIZE.capsule, H = h * scale, R = r * scale, caps = new THREE.MeshStandardMaterial({ color: '#E9C46A', metalness: 0.75, roughness: 0.25, envMap: env });
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(R * 0.62, R * 0.62, H * 0.58, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color('#2A9D8F').multiplyScalar(1.5), toneMapped: false })));
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(R * 0.94, R * 0.94, H * 0.62, 28, 1, true), new THREE.MeshPhysicalMaterial({ color: '#dffaf4', transparent: true, opacity: 0.32, roughness: 0.04, envMap: env, depthWrite: false })));
  for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H * 0.13, 28), caps); c.position.y = s * H * 0.36; g.add(c); const d = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), caps); d.scale.y = 0.45 * H / R * 0.17 / 0.5; d.position.y = s * H * 0.425; if (s < 0) d.rotation.x = Math.PI; g.add(d); }
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#7fe6d6', transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); halo.scale.setScalar(H * 2); g.add(halo);
  g.userData = { halo, h: H, r: R, cyl: true }; return g;
}
function makeToken(env) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#e9b64c', emissive: '#a8620c', emissiveIntensity: 0.35, metalness: 0.9, roughness: 0.22, envMap: env });
  const c = new THREE.Mesh(new THREE.CylinderGeometry(SIZE.token.r, SIZE.token.r, 0.009, 40), m); c.rotation.x = Math.PI / 2; g.add(c);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(SIZE.token.r * 0.98, 0.0035, 8, 40), m); g.add(rim);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.017), m); star.scale.z = 0.7; g.add(star);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffc864', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); halo.scale.setScalar(0.12); g.add(halo);
  g.userData = { h: SIZE.token.h, r: 0.008, halo }; return g;
}
function makeDie(env) {
  const g = new THREE.Group(), s = SIZE.die.h, m = new THREE.MeshStandardMaterial({ color: '#f0bf58', emissive: '#8a4e08', emissiveIntensity: 0.3, metalness: 0.85, roughness: 0.25, envMap: env }), w = new THREE.MeshStandardMaterial({ color: '#fffaf0', emissive: '#fff2d0', emissiveIntensity: 0.6 });
  g.add(new THREE.Mesh(new THREE.BoxGeometry(s, s, s), m));
  const pip = (x, y, z) => { const p = new THREE.Mesh(new THREE.SphereGeometry(s * 0.09, 12, 8), w); p.position.set(x, y, z); g.add(p); }, a = s / 2, o = s * 0.26;
  pip(0, 0, a); for (const q of [-o, o]) { pip(q, a, q); pip(a, q, q); pip(q, q, -a); pip(-a, q, -o); pip(-a, q, o); pip(q, -a, -q); } pip(0, -a, 0); pip(a, 0, 0);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffc864', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); halo.scale.setScalar(0.16); g.add(halo);
  g.userData = { h: s, r: s / 2, halo }; return g;
}

// anatomical frame of a hand: F along the fingers, N out of the palm, T toward the thumb
export function handQ(idol, side, F, N) { // world rotation of the hand bone for given world F and N
  const S = side === 'L' ? 'left' : 'right';
  const f0 = idol.b(S + 'MiddleProximal').position.clone().normalize(), n0 = V(0, -1, 0); n0.sub(f0.clone().multiplyScalar(n0.dot(f0))).normalize();
  const f = F.clone().normalize(), n = N.clone().sub(f.clone().multiplyScalar(N.dot(f))).normalize();
  const A = new THREE.Matrix4().makeBasis(f0, n0, f0.clone().cross(n0)), B = new THREE.Matrix4().makeBasis(f, n, f.clone().cross(n));
  return new THREE.Quaternion().setFromRotationMatrix(B.multiply(A.transpose()));
}
function handFrame(idol, side) { // current world frame from the posed skeleton
  const S = side === 'L' ? 'left' : 'right', b = idol.b(S + 'Hand'); b.updateWorldMatrix(true, false);
  const q = b.getWorldQuaternion(new THREE.Quaternion()), f0 = idol.b(S + 'MiddleProximal').position.clone().normalize(), n0 = V(0, -1, 0); n0.sub(f0.clone().multiplyScalar(n0.dot(f0))).normalize();
  const F = f0.applyQuaternion(q), N = n0.applyQuaternion(q), T = side === 'L' ? N.clone().cross(F) : F.clone().cross(N);
  return { p: b.getWorldPosition(V()), F, N, T };
}
const REACH = 0.082, THICK = 0.016; // wrist to the middle of the palm; half thickness of the palm
// object centre and up axis for a grip, from the hand frame; and the inverse: the wrist for a given object pose
const lift = (o) => (o.gripUp ?? 0.24) * o.h;
function objectInHand(grip, fr, o) {
  if (grip === 'palm') return { p: fr.p.clone().addScaledVector(fr.F, REACH + 0.004).addScaledVector(fr.N, THICK + o.h / 2 - 0.006), up: fr.N.clone(), fwd: fr.F.clone() };
  if (grip === 'pinch') return { p: fr.p.clone().addScaledVector(fr.F, REACH + 0.034).addScaledVector(fr.N, THICK + 0.03).addScaledVector(fr.T, 0.012), up: fr.T.clone(), fwd: fr.N.clone() };
  return { p: fr.p.clone().addScaledVector(fr.F, REACH + 0.012).addScaledVector(fr.N, THICK + o.r * 0.95).addScaledVector(fr.T, -lift(o)), up: fr.T.clone(), fwd: fr.F.clone() };
}
function wristFor(grip, side, M, F, o) { // M = object centre (upright), F = horizontal finger direction
  const left = UP.clone().cross(F).normalize(), N = grip === 'palm' ? UP.clone() : grip === 'pinch' ? left.clone().multiplyScalar(side === 'R' ? 1 : -1) : left.multiplyScalar(side === 'R' ? 1 : -1);
  const T = side === 'L' ? N.clone().cross(F) : F.clone().cross(N);
  const zero = objectInHand(grip, { p: V(), F, N, T }, o);
  return { p: M.clone().sub(zero.p), F, N };
}
const HOLD = { // where a held object is carried: [shoulder-relative, right hand] target, finger and palm directions (char frame)
  palm: { h: [0.13, -0.5, 0.62], F: [0.3, 0.12, 1], N: [0, 1, 0] }, side: { h: [0.3, -0.46, 0.5], F: [0.62, 0.3, 0.8], N: [0.8, 0, -0.6] }, pinch: { h: [0.22, -0.34, 0.55], F: [0.55, 0.45, 0.8], N: [0.8, 0, -0.6] },
};

// Close each finger around a held crystal until it first touches the surface (never into it). The object sits still in the
// hand frame, so the result depends only on the hand, the grip and the object size: solved once and cached.
const PROFILE = [[-0.5, 0], [-0.34, 0.62], [0.08, 1], [0.2, 0.86], [0.5, 0]];
const radiusAt = (o, y) => { const v = y / o.h; if (o.cyl) return Math.abs(v) < 0.5 ? o.r : -1; for (let i = 1; i < PROFILE.length; i++) if (v <= PROFILE[i][0] && v >= PROFILE[i - 1][0]) { const [a, p] = PROFILE[i - 1], [b, q] = PROFILE[i]; return o.r * (p + (q - p) * (v - a) / (b - a)); } return -1; };
const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'], FR = 0.0075; // finger radius
function fingerDepth(idol, side, f, X, o) { // deepest point of one finger inside the object, metres (negative = clearance)
  const S = side === 'L' ? 'left' : 'right', J = (f === 'Thumb' ? ['Proximal', 'Distal'] : ['Proximal', 'Intermediate', 'Distal']).map((j) => idol.b(S + f + j)).filter(Boolean); if (J.length < 2) return -1;
  const P = J.map((j) => j.getWorldPosition(V())); P.push(P[P.length - 1].clone().multiplyScalar(1.85).addScaledVector(P[P.length - 2], -0.85)); let d = -1;
  for (let i = 1; i < P.length; i++) for (let k = 0; k <= 4; k++) { const q = P[i - 1].clone().lerp(P[i], k / 4).sub(X.p), y = q.dot(X.up), R = radiusAt(o, y); if (R > 0) d = Math.max(d, R * 0.95 + FR - q.addScaledVector(X.up, -y).length()); }
  return d;
}
export function solveGrip(idol, side, o) {
  const key = `${side}|${o.h}|${o.r}`; idol._grips = idol._grips || {}; if (idol._grips[key]) return idol._grips[key];
  const S = side === 'L' ? 'left' : 'right', hand = idol.b(S + 'Hand'), X = objectInHand('side', handFrame(idol, side), o), out = [];
  FINGERS.forEach((f, i) => { let best = 0; for (let c = 0; c <= (i ? 0.8 : 0.9) + 1e-9; c += 0.02) { const k = [0, 0, 0, 0, 0]; k[i] = c; idol.handShape(S, k); hand.updateMatrixWorld(true); if (fingerDepth(idol, side, f, X, o) > 0.0005) break; best = c; } out.push(+best.toFixed(2)); });
  return (idol._grips[key] = out);
}

export class Interact {
  constructor(scene, sb, renderer) {
    this.sb = sb; this.contacts = sb.contacts || []; this.qa = { transfers: [], maxReachError: 0 }; this.scene = scene;
    const env = studioEnv(renderer);
    this.props = (sb.props || []).map((d) => {
      const obj = d.kind === 'capsule' ? makeCapsule(env, d.scale || 1) : d.kind === 'token' ? makeToken(env) : d.kind === 'die' ? makeDie(env) : makeCrystal({ value: d.label === false ? undefined : d.value, scale: d.scale || 1, env });
      obj.visible = false; scene.add(obj); return { ...d, obj, size: { h: obj.userData.h, r: obj.userData.r, cyl: obj.userData.cyl, gripUp: d.gripUp } };
    });
  }
  prop(id) { return this.props.find((p) => p.id === id); }
  handsFor(c) { // [[ 'who:side', role ]]
    if (c.kind === 'handoff') return [[c.giver, 'giver'], [c.taker, 'taker']];
    if (c.kind === 'highfive') return [[c.a, 'a'], [c.b, 'b']];
    return [[c.giver || c.taker || c.who, c.kind]];
  }
  // partner hand contacts this module creates on purpose, for the collision guard
  declared(t) {
    const H = ['hand', 'finger', 'forearm'];
    return this.contacts.filter((c) => (c.kind === 'handoff' || c.kind === 'highfive') && t > c.t0 && t < c.t1 && t >= (c.from ?? -9) && t < (c.until ?? 1e9))
      .map((c) => ({ a: (c.giver || c.a).split(':')[0], b: (c.taker || c.b).split(':')[0], ra: H, rb: H }));
  }
  dir(c, idols) { // horizontal direction giver -> taker (roots are placed before posing)
    if (c.dir) return V(c.dir[0], 0, c.dir[1]).normalize();
    const A = idols[(c.giver || c.a).split(':')[0]].root.position, B = idols[(c.taker || c.b).split(':')[0]].root.position;
    return V(B.x - A.x, 0, B.z - A.z).normalize();
  }
  goal(c, role, side, idols, t) {
    const M = V(...(c.at || c.pivot)), rot = (v, a) => v.clone().applyAxisAngle(UP, a), o = c.prop && this.prop(c.prop).size;
    if (c.kind === 'handoff') {
      const D = this.dir(c, idols), up = 0.012 * Math.sin(Math.PI * clamp((t - c.tm) / (c.tr - c.tm))); M.y += up;
      if (role === 'giver') return { ...wristFor('palm', side, M, rot(D, side === 'R' ? 0.35 : -0.35), o), grip: 'palm' };
      return { ...wristFor('side', side, M, rot(D.clone().negate(), side === 'R' ? 0.45 : -0.45), o), grip: 'side' };
    }
    if (c.kind === 'place' || c.kind === 'take') { const F = V(...c.dir2 || [0, 0, -1]).normalize(), gr = c.grip || (c.kind === 'take' ? 'side' : 'pinch'); return { ...wristFor(gr, side, M, F, o), grip: gr }; }
    if (c.kind === 'press' || c.kind === 'lever') { // palm down on a button top / over a lever knob that moves with the hand
      const N = V(0, -1, 0), F = V(c.fingers[0], 0, c.fingers[1]).normalize(), K = c.kind === 'lever' ? leverKnob(c, t) : [M.x, M.y - c.depth * deviceState(c, t), M.z];
      return { p: V(K[0], K[1] + (c.kind === 'lever' ? 0.034 : 0), K[2]).addScaledVector(N, -THICK - 0.003).addScaledVector(F, -REACH), F, N, grip: c.kind === 'lever' ? 'knob' : 'flat' };
    }
    if (c.kind === 'highfive') { // palms meet at M, fingers up
      const D = this.dir(c, idols).multiplyScalar(role === 'a' ? 1 : -1), F = UP.clone().addScaledVector(D, 0.18).normalize();
      return { p: M.clone().addScaledVector(D, -THICK - 0.004).addScaledVector(F, -REACH), F, N: D, grip: 'flat' };
    }
    const N = V(...c.normal).negate().normalize(), F = UP.clone().addScaledVector(N, -UP.dot(N)).normalize().applyAxisAngle(N, (side === 'R' ? -1 : 1) * (c.tilt ?? 0.25)); // touch a surface
    return { p: M.clone().addScaledVector(N, -THICK - 0.002).addScaledVector(F, -REACH), F, N, grip: 'flat' };
  }
  // before idol.apply: write wrist targets, hand orientation and finger shapes into the pose
  pose(id, pose, t, idols) {
    const idol = idols[id]; pose.hand = {};
    for (const side of ['R', 'L']) {
      const me = `${id}:${side}`, hk = side === 'L' ? 'hl' : 'hr', sk = side === 'L' ? 'hsL' : 'hsR', pk = side === 'L' ? 'pl' : 'pr';
      let q = null, qw = 0;
      const held = this.props.find((p) => t >= p.t0 && t < p.t1 && ownerAt(p, this.contacts, t).owner === me);
      if (held) {
        const { grip } = ownerAt(held, this.contacts, t), H = HOLD[grip], mx = side === 'L' ? -1 : 1, hh = (held.hold && held.hold[grip]) || H.h;
        const yawT = (pose.hipRot[1] + pose.spine[1] + pose.chest[1]) * 0.6;
        const W = (v) => V(v[0] * mx, v[1], v[2]).applyAxisAngle(UP, pose.yaw + yawT);
        pose[hk] = [hh[0] * mx, hh[1], hh[2]]; pose[pk] = [-0.45 * mx, -0.85, -0.25]; pose[sk] = grip === 'side' && (held.kind === 'crystal' || held.kind === 'capsule') ? solveGrip(idol, side, held.size) : HANDS[grip];
        q = handQ(idol, side, W(H.F), W(H.N)); qw = 1;
        for (const s of held.toss || []) { const u = clamp((t - s.t0) / (s.t1 - s.t0)); if (u > 0 && u < 1) pose[hk] = [pose[hk][0], pose[hk][1] - 0.06 * Math.sin(2 * Math.PI * u) * (u < 0.5 ? -1 : 0.6), pose[hk][2]]; }
      }
      const c = this.contacts.find((k) => t > k.t0 && t < k.t1 && t >= (k.from ?? -9) && t < (k.until ?? 1e9) && (!k.prop || (t >= this.prop(k.prop).t0 && t < this.prop(k.prop).t1)) && this.handsFor(k).some(([w]) => w === me));
      if (c) {
        const role = this.handsFor(c).find(([w]) => w === me)[1], w = contactWeight(c, role, t), g = this.goal(c, role, side, idols, t), gq = handQ(idol, side, g.F, g.N);
        const base = q, k = base ? w : 1; q = base ? base.clone().slerp(gq, w) : gq; qw = base ? 1 : w; void k;
        // approach along a shallow arc so the reaching hand comes in from its own side
        const p = g.p.clone(); if (role === 'taker' && t < c.tm) p.addScaledVector(g.N, -0.045 * (1 - smooth((t - c.t0) / (c.tm - c.t0))));
        pose.hand[side] = { p, w, q, qw };
        pose[pk] = pose[pk].map((v, i) => v + ([side === 'L' ? 0.45 : -0.45, -0.85, -0.2][i] - v) * w);
        const close = role === 'taker' || role === 'take' ? smooth((t - (c.tm - 0.1)) / 0.12) : role === 'giver' || role === 'place' ? 1 - smooth((t - c.tr) / 0.16) : 1;
        const shape = (g.grip === 'side' && c.prop ? solveGrip(idol, side, this.prop(c.prop).size) : HANDS[g.grip]).map((v, i) => HANDS.open[i] + (v - HANDS.open[i]) * close), s0 = pose[sk] || HANDS.open;
        pose[sk] = s0.map((v, i) => v + (shape[i] - v) * w);
        if (c.lean) { const u = w * c.lean; pose.spine = [pose.spine[0] + 0.5 * u, pose.spine[1], pose.spine[2]]; pose.chest = [pose.chest[0] + 0.3 * u, pose.chest[1], pose.chest[2]]; pose.head = [pose.head[0] - 0.5 * u, pose.head[1], pose.head[2]]; }
      } else if (q) pose.hand[side] = { p: V(), w: 0, q, qw };
    }
  }
  objectAt(p, owner, grip, t, idols) {
    if (Array.isArray(owner)) return { p: V(...owner), up: UP.clone(), fwd: V(0, 0, 1) };
    const [who, side] = owner.split(':'); return objectInHand(grip, handFrame(idols[who], side), p.size);
  }
  // after every performer is posed: put each object where its owner's hand is
  update(t, idols, camera) {
    for (const c of this.contacts) if (t >= c.tm && t <= c.tr) for (const [w, role] of this.handsFor(c)) { // how far each wrist is from its contact goal
      const [who, side] = w.split(':'), g = this.goal(c, role, side, idols, t), f = handFrame(idols[who], side), k = `${c.kind}:${c.prop || ''}:${w}`, e = f.p.distanceTo(g.p) * 1000;
      this.qa.reach = this.qa.reach || {}; const q = (this.qa.reach[k] = this.qa.reach[k] || { mm: 0, palmDeg: 0 }); q.mm = Math.max(q.mm, +e.toFixed(1)); q.palmDeg = Math.max(q.palmDeg, +(f.N.angleTo(g.N) * 57.3).toFixed(1)); this.qa.maxReachError = Math.max(this.qa.maxReachError, +e.toFixed(1));
    }
    for (const p of this.props) {
      const on = t >= p.t0 && t < p.t1; p.obj.visible = on; if (!on) continue;
      const o = ownerAt(p, this.contacts, t); let X = this.objectAt(p, o.owner, o.grip, t, idols);
      const c = o.last || this.contacts.find((k) => k.prop === p.id && t < k.tr && t > k.tr - 0.12);
      if (c && Math.abs(t - c.tr) < 0.12) { // both hands are on the object here: average out the sub-millimetre IK residue
        const pre = c.kind === 'place' ? c.grip || 'pinch' : 'palm', next = c.kind === 'place' ? { owner: c.at, grip: null } : { owner: c.taker, grip: c.grip || 'side' };
        const A = this.objectAt(p, c.kind === 'take' ? c.at : c.giver, pre, t, idols), B = this.objectAt(p, next.owner, next.grip, t, idols), u = smooth((t - c.tr + 0.12) / 0.24);
        if (Math.abs(t - c.tr) < 0.02) this.qa.transfers.push({ prop: p.id, t: +t.toFixed(3), gapMm: +(A.p.distanceTo(B.p) * 1000).toFixed(1), tiltDeg: +(A.up.angleTo(B.up) * 57.3).toFixed(1) });
        X = { p: A.p.lerp(B.p, u), up: A.up.lerp(B.up, u).normalize(), fwd: A.fwd };
      }
      for (const s of p.toss || []) { const u = (t - s.t0) / (s.t1 - s.t0); if (u > 0 && u < 1) { X.p.y += 4 * s.h * u * (1 - u); p.obj.userData.spin = u; } }
      p.obj.position.copy(X.p);
      p.obj.quaternion.setFromUnitVectors(UP, X.up);
      if (p.kind === 'die') { let a = 0; for (const s of p.toss || []) a += clamp((t - s.t0) / (s.t1 - s.t0)); p.obj.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(a * Math.PI * 4, a * Math.PI * 2, 0))); }
      if (p.kind === 'token') p.obj.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(UP, p.spin || 0));
      if (o.grip === 'side' && !Array.isArray(o.owner) && (p.kind === 'crystal' || p.kind === 'capsule')) { const [who, side] = o.owner.split(':'); this.qa.finger = this.qa.finger || {}; for (const f of FINGERS) { const d = +(fingerDepth(idols[who], side, f, X, p.size) * 1000).toFixed(1), k = `${p.id}:${f}`; this.qa.finger[k] = Math.max(this.qa.finger[k] ?? -99, d); } this.qa.curl = { ...this.qa.curl, [p.id]: solveGrip(idols[who], side, p.size) }; }
      const f = Math.min(1, (t - p.t0 + 0.034) / (p.fadeIn ?? 0.001), (p.t1 - t) / (p.fadeOut ?? 0.001)); p.obj.scale.setScalar(Math.max(0.01, smooth(f)));
      const hit = c && c.kind === 'handoff' ? Math.exp(-Math.abs(t - c.tr) * 6) : 0;
      if (p.obj.userData.halo) p.obj.userData.halo.material.opacity = (p.kind === 'crystal' || !p.kind ? 0.14 : 0.2) + 0.22 * hit + 0.04 * Math.sin(t * 3);
      const l = p.obj.userData.label; if (l && camera) { l.material.opacity = smooth((X.p.distanceTo(camera.position) - 0.5) / 0.25); l.visible = l.material.opacity > 0.01 && !(p.labelOff || []).some(([a, b]) => t >= a && t < b); } // no giant number in a face close-up
      p.world = X.p.clone();
    }
  }
}
