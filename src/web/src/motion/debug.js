// Debug overlay: collision proxies as wire capsules (grey ok, gold declared contact, red violation) plus markers
// at measured penetration points. Rendered on top (no depth test) so problems are visible through clothing.
import * as THREE from 'three';
import { V } from './geom.js';

const RING = 12;
export class MotionDebug {
  constructor(scene) {
    this.max = 40000;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.max * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.max * 3), 3));
    this.lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, opacity: 0.85, toneMapped: false }));
    this.lines.renderOrder = 999; this.lines.frustumCulled = false;
    this.marks = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff2a55', depthTest: false, toneMapped: false }), 64);
    this.marks.renderOrder = 1000; this.marks.frustumCulled = false;
    scene.add(this.lines, this.marks);
  }
  update(idols, last) {
    const pos = this.lines.geometry.attributes.position.array, col = this.lines.geometry.attributes.color.array;
    let n = 0;
    const bad = new Set(), touch = new Set();
    for (const v of (last && last.violations) || []) for (let k = 0; k < (v.ids || []).length; k++) if (v.regions) bad.add(v.ids[k] + ':' + v.regions[Math.min(k, v.regions.length - 1)]);
    for (const c of (last && last.contacts) || []) { for (const r of c.ra) touch.add(c.a + ':' + r); for (const r of c.rb) touch.add(c.b + ':' + r); }
    const seg = (a, b, c) => { if (n + 2 > this.max) return; pos.set([a.x, a.y, a.z, b.x, b.y, b.z], n * 3); col.set([c.r, c.g, c.b, c.r, c.g, c.b], n * 3); n += 2; };
    const RED = new THREE.Color('#ff2a55'), GOLD = new THREE.Color('#ffc845'), OK = new THREE.Color('#7fd8ff').multiplyScalar(0.7), HAIR = new THREE.Color('#c58cff');
    for (const idol of Object.values(idols)) {
      for (const p of idol.proxies || []) {
        const key = idol.id + ':', isBad = bad.has(key + p.region) || bad.has(key + p.group) || bad.has(key + p.region.replace(/[AB]$/, ''));
        const isTouch = touch.has(key + p.group) || touch.has(key + p.region);
        const c = isBad ? RED : isTouch ? GOLD : OK;
        const ax = p.b.clone().sub(p.a), L = ax.length(), d = L > 1e-6 ? ax.clone().divideScalar(L) : V(0, 1, 0);
        const u = Math.abs(d.y) < 0.9 ? V(0, 1, 0).cross(d).normalize() : V(1, 0, 0).cross(d).normalize(), w = d.clone().cross(u);
        for (const e of [p.a, p.b]) for (let i = 0; i < RING; i++) {
          const a0 = (i / RING) * Math.PI * 2, a1 = ((i + 1) / RING) * Math.PI * 2;
          seg(e.clone().addScaledVector(u, Math.cos(a0) * p.r).addScaledVector(w, Math.sin(a0) * p.r), e.clone().addScaledVector(u, Math.cos(a1) * p.r).addScaledVector(w, Math.sin(a1) * p.r), c);
        }
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, o = u.clone().multiplyScalar(Math.cos(a) * p.r).addScaledVector(w, Math.sin(a) * p.r); seg(p.a.clone().add(o), p.b.clone().add(o), c); }
      }
      for (const h of idol.hairProxies || []) seg(h.a.clone().add(V(0, -h.r, 0)), h.a.clone().add(V(0, h.r, 0)), HAIR);
    }
    for (let i = n; i < this.max; i++) pos[i * 3] = pos[i * 3 + 1] = pos[i * 3 + 2] = 0;
    this.lines.geometry.attributes.position.needsUpdate = true; this.lines.geometry.attributes.color.needsUpdate = true;
    this.lines.geometry.setDrawRange(0, n);
    let m = 0; const M = new THREE.Matrix4();
    for (const v of (last && last.violations) || []) {
      if (!v.pA || m >= 64) continue;
      const c = v.pA.clone().lerp(v.pB, 0.5), s = Math.max(0.012, Math.min(0.04, v.value * 0.6));
      this.marks.setMatrixAt(m++, M.compose(c, new THREE.Quaternion(), V(s, s, s)));
    }
    this.marks.count = m; this.marks.instanceMatrix.needsUpdate = true;
  }
  set visible(v) { this.lines.visible = v; this.marks.visible = v; }
}
