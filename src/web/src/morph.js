// Outfit transformation inside one shot (opt-in: storyboard "morph": {who, from, to, shot0, t0, t1, y0, y1}). Two bodies of the same member
// play the same pose; a light ring rises and a clipping plane swaps the old clothes for the new ones as it passes. The head and
// hair stay on the first body. The wardrobe change itself still happens on the next shot cut (cast.json). Pure function of time.
import * as THREE from 'three';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const HEAD = /Face|Hair|Eye/i;
export class Morph {
  constructor(scene, def, set, renderer) {
    this.d = def; this.A = set[def.from]; this.B = set[def.to]; if (!this.A || !this.B) throw new Error('morph: outfit not loaded');
    renderer.localClippingEnabled = true;
    this.below = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0); this.above = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.mats = (idol, head) => { const l = []; idol.vrm.scene.traverse((o) => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (HEAD.test(m.name || '') === head) l.push(m); }); return l; };
    this.a = this.mats(this.A, false); this.b = this.mats(this.B, false); this.bh = this.mats(this.B, true);
    const g = this.g = new THREE.Group(); g.visible = false; scene.add(g);
    const glow = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    this.rings = [[0.44, 0.0055, 2.6, 0], [0.5, 0.003, 1.5, 0.045], [0.4, 0.003, 1.5, -0.05]].map(([r, w, k, dy]) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, w, 10, 120), glow('#ffc864', k)); m.rotation.x = Math.PI / 2; m.position.y = dy; g.add(m); return m; });
    const N = this.N = 90; this.sg = new THREE.SphereGeometry(1, 8, 6); this.sparks = new THREE.InstancedMesh(this.sg, glow('#ffe0a0', 2.2), N); this.sparks.frustumCulled = false; g.add(this.sparks);
    this.light = new THREE.PointLight('#ffc070', 0, 1.5, 1.6); scene.add(this.light); // present for the whole song, so shaders never recompile mid-shot
  }
  active(t) { return t >= this.d.shot0 - 1e-6 && t < this.d.end - 1e-6; }
  update(t, root) { // after posing
    const on = this.active(t), d = this.d, u = clamp((t - d.t0) / (d.t1 - d.t0)), h = root.y + d.y0 + (d.y1 - d.y0) * smooth(u), run = on && u > 0 && u < 1;
    const swap = on && u > 0;
    const cut = u >= 1 ? 1e3 : h; this.below.constant = cut; this.above.constant = -cut; // finished: nothing of the old clothes is left
    // MToon applies clipping before its alpha exists, which breaks under alpha-to-coverage: hard edges for these few frames
    const clip = (m, p) => { if (p && m.alphaToCoverage) { m.alphaToCoverage = false; m.userData.a2c = true; } else if (!p && m.userData.a2c) { m.alphaToCoverage = true; m.userData.a2c = false; } m.clippingPlanes = p ? [p] : null; };
    for (const m of this.a) clip(m, swap && this.above);
    for (const m of this.b) clip(m, on && this.below);
    for (const m of this.bh) m.visible = !on;
    const env = on ? smooth((t - d.t0 + 0.1) / 0.14) * (1 - smooth((t - d.t1) / 0.2)) : 0;
    this.g.visible = env > 0.001; this.light.intensity = 0.7 * env; this.light.position.set(root.x, h + 0.1, root.z).addScaledVector(new THREE.Vector3(Math.sin(root.yaw), 0, Math.cos(root.yaw)), 0.7);
    if (!this.g.visible) return;
    this.g.position.set(root.x, h, root.z);
    const sp = 1 + 0.5 * smooth((t - d.t1) / 0.3); this.rings.forEach((r, i) => { r.scale.setScalar(sp * (1 + 0.02 * Math.sin(t * 20 + i))); r.material.opacity = env * (run ? 1 : 0.8); });
    const M = new THREE.Matrix4(), life = 0.5;
    for (let i = 0; i < this.N; i++) { // each spark leaves the ring when the ring reaches its height, then drifts up and fades
      const f = (k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }, born = d.t0 + (d.t1 - d.t0) * (i + f(1)) / this.N, a = (t - born) / life;
      const y = root.y + d.y0 + (d.y1 - d.y0) * smooth((born - d.t0) / (d.t1 - d.t0)), an = f(2) * Math.PI * 2 + a * 1.2, r = 0.4 + 0.14 * f(3) * (1 + a), s = a > 0 && a < 1 ? (0.003 + 0.005 * f(4)) * Math.sin(Math.PI * Math.sqrt(a)) : 0;
      M.makeScale(s, s, s).setPosition(Math.sin(an) * r, y + 0.22 * a - h, Math.cos(an) * r); this.sparks.setMatrixAt(i, M);
    }
    this.sparks.instanceMatrix.needsUpdate = true;
  }
}
