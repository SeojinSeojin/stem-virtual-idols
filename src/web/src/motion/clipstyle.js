// Attitude for a captured dance: the recorded steps stay, their timing and body accents are ours.
// Opt-in per choreo segment: clipHits: [[song time, clip time], ...] and clipStyle: { sink, pop, twist, dip, chin, gaze: [1 partner | 0 camera, ...], side }
// A function of time only, so chunked renders stay identical.
import * as THREE from 'three';

const DEG = Math.PI / 180, X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const clamp = (x) => Math.max(0, Math.min(1, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const turn = (axis, deg) => new THREE.Quaternion().setFromAxisAngle(axis, deg * DEG);

// clip time for song time t: hang on the pose that just landed, then snap into the next one, which lands exactly on its beat
export function hitTime(hits, t, { hang = 0.22, drift = 0.2 } = {}) {
  let i = 0; while (i < hits.length - 2 && t >= hits[i + 1][0]) i++;
  const [t0, c0] = hits[i], [t1, c1] = hits[i + 1], u = clamp((t - t0) / (t1 - t0));
  return c0 + (c1 - c0) * (drift * u + (1 - drift) * smooth((u - hang) / (1 - hang)));
}

// accent k(t) of every hit: a small lift before it, full on the beat, then a settle that is held until the next one
function accents(hits, t) {
  return hits.slice(1, -1).map(([h], i) => {
    const next = hits[i + 2][0], d = t - h;
    if (d < 0) return { on: smooth(1 + d / 0.12), lift: smooth(1 + d / 0.24) * smooth(-d / 0.1) };
    return { on: (0.5 + 0.5 * Math.exp(-d / 0.13)) * (1 - smooth((t - next + 0.2) / 0.2)), lift: 0 };
  });
}

// legs: hips move, feet stay exactly where the capture put them
function plant(idol, rot, hips0, hipsRot0, hips1) {
  const s = idol.v0 ? -1 : 1, off = (n) => { const p = idol.b(n).position; return new THREE.Vector3(p.x * s, p.y, p.z * s); };
  for (const S of ['left', 'right']) {
    const U = S + 'UpperLeg', L = S + 'LowerLeg', F = S + 'Foot', oU = off(U), oL = off(L), oF = off(F);
    const wU = hipsRot0.clone().multiply(rot[U]), wL = wU.clone().multiply(rot[L]), wF = wL.clone().multiply(rot[F]);
    const h0 = oU.clone().applyQuaternion(hipsRot0).add(hips0), k0 = oL.clone().applyQuaternion(wU).add(h0), a0 = oF.clone().applyQuaternion(wL).add(k0);
    const h1 = oU.clone().applyQuaternion(rot.hips).add(hips1), a = oL.length(), b = oF.length(), d = a0.clone().sub(h1), c = Math.min(d.length(), (a + b) * 0.9995); d.normalize();
    const x = (a * a - b * b + c * c) / (2 * c), y = Math.sqrt(Math.max(0, a * a - x * x)), pole = k0.clone().sub(h1); pole.addScaledVector(d, -pole.dot(d));
    if (pole.lengthSq() < 1e-6) pole.copy(Z).applyQuaternion(rot.hips).addScaledVector(d, -d.z); pole.normalize();
    const k1 = h1.clone().addScaledVector(d, x).addScaledVector(pole, y), a1 = h1.clone().addScaledVector(d, c);
    const nU = new THREE.Quaternion().setFromUnitVectors(k0.clone().sub(h0).normalize(), k1.clone().sub(h1).normalize()).multiply(wU);
    const nL = new THREE.Quaternion().setFromUnitVectors(a0.clone().sub(k0).normalize(), a1.sub(k1).normalize()).multiply(wL);
    rot[U] = rot.hips.clone().invert().multiply(nU); rot[L] = nU.clone().invert().multiply(nL); rot[F] = nL.clone().invert().multiply(wF);
  }
}

// sample: MotionClip.sample() result, changed in place. Returns how much this performer looks at the partner (0..1)
export function styleClip(idol, sample, hits, st, t) {
  const A = accents(hits, t), rot = sample.rot, dir = st.side || 1; let sink = 0, pop = 0, tw = 0, lean = 0, gaze = 0, sum = 0;
  A.forEach((a, i) => { const w = i % 2 ? -1 : 1, k = (st.power || [])[i] ?? 1; sink += k * (a.on - 0.45 * a.lift); pop += k * (a.on - 0.7 * a.lift); tw += k * w * a.on; lean += k * w * a.on; gaze += ((st.gaze || [])[i] ?? 0) * a.on; sum += a.on; });
  const hips0 = new THREE.Vector3(...sample.hips), q0 = rot.hips.clone(), hips1 = hips0.clone();
  hips1.y -= (st.sink ?? 0.04) * sink; hips1.x += (st.shift ?? 0.02) * lean * dir;
  rot.hips = turn(Y, -0.45 * (st.twist ?? 9) * tw * dir).multiply(turn(Z, 0.5 * (st.dip ?? 5) * lean * dir)).multiply(rot.hips);
  plant(idol, rot, hips0, q0, hips1); sample.hips = hips1.toArray();
  const add = (b, ...q) => { if (rot[b]) for (const p of q) rot[b].premultiply(p); };
  add('spine', turn(X, 0.55 * (st.pop ?? 9) * pop), turn(Y, 0.6 * (st.twist ?? 9) * tw * dir));
  add('chest', turn(X, -0.6 * (st.pop ?? 9) * pop), turn(Y, 0.5 * (st.twist ?? 9) * tw * dir), turn(Z, -0.7 * (st.dip ?? 5) * lean * dir));
  add('upperChest', turn(X, -0.7 * (st.pop ?? 9) * pop), turn(Y, 0.35 * (st.twist ?? 9) * tw * dir), turn(Z, -0.7 * (st.dip ?? 5) * lean * dir));
  const g = sum > 1e-3 ? gaze / Math.max(1, sum) : 0; // the head stays level while the chest hits, chin a little up, and flicks to the partner
  add('neck', turn(X, 0.5 * (st.pop ?? 9) * pop), turn(Y, -0.5 * (st.twist ?? 9) * tw * dir), turn(Y, 0.4 * (st.look ?? 0) * g));
  add('head', turn(X, 0.2 * (st.pop ?? 9) * pop - (st.chin ?? 4) * Math.min(1, sum)), turn(Z, (st.tilt ?? 5) * lean * dir), turn(Y, 0.6 * (st.look ?? 0) * g));
  return g;
}
