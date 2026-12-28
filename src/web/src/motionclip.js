// Reusable motion clips (tools/mocap): per-bone local rotations of the normalized VRM humanoid + hips path + face channels.
// Pure data access: sample(t) is a function of time only, so chunked renders stay deterministic.
import * as THREE from 'three';

const _a = new THREE.Quaternion(), _b = new THREE.Quaternion();

export class MotionClip {
  constructor(json) {
    if (json.format !== 'stem-motion-clip' || json.version !== 1) throw new Error('not a stem-motion-clip v1');
    this.data = json;
    this.bones = Object.entries(json.rotations);
  }
  static async load(url) { return new MotionClip(await (await fetch(url)).json()); }
  get duration() { return this.data.duration; }
  get passed() { return !!this.data.qa?.passed; }

  // -> { rot: {bone: Quaternion}, hips: [x,y,z], expr: {channel: v}, contact: {left, right} } in char space (+x = char-left, +z = forward)
  sample(t) {
    const d = this.data, x = Math.min(Math.max(t * d.fps, 0), d.frames - 1);
    const i = Math.floor(x), j = Math.min(i + 1, d.frames - 1), u = x - i;
    const rot = {};
    for (const [b, q] of this.bones) rot[b] = _a.fromArray(q, i * 4).slerp(_b.fromArray(q, j * 4), u).clone();
    const hips = [0, 1, 2].map((k) => d.hips[i * 3 + k] + (d.hips[j * 3 + k] - d.hips[i * 3 + k]) * u);
    const expr = {};
    for (const [k, v] of Object.entries(d.expressions || {})) expr[k] = v[i] + (v[j] - v[i]) * u;
    return { rot, hips, expr, contact: { left: d.contacts?.left[i], right: d.contacts?.right[i] } };
  }
}
