// Section-based spectacle (v6): large environmental payoffs that escalate through the song.
//   fireworks  — deterministic GPU shells (position = analytic function of age, so any frame renders
//                identically in any chunk): peony, willow (gold, long hang), ring, heart, and soft
//                "holo blooms" (low, pastel, short) for the second chorus. Rockets rise before bursting.
//   towers     — distant towers switch on in a wave travelling outward from the stage (env.js uniform)
//   sky        — constellations awaken (line/point brightness), handled by Environment.awaken
// Schedule comes from storyboard.spectacle ([{t, type:'firework', pos, color, kind, size}, {t0, t1, type}]).
// Shells are placed far behind the performers by the storyboard and drawn additively with depth test, and
// the selective-bloom pass paints performers black, so bursts never glow over faces.
import * as THREE from 'three';
import { rng } from './nn.js';

const PAL = { cyan: '#5fe3ff', magenta: '#ff4f9a', gold: '#ffc864', white: '#fff4e6', pink: '#ff9fcf', violet: '#a48bff' };
const N = 420, TRAIL = 4; // particles per shell, trail samples per particle

function dotTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}

function shellGeometry(kind, seed) {
  const r = rng(seed);
  const dir = new Float32Array(N * TRAIL * 3), aux = new Float32Array(N * TRAIL * 4);
  for (let i = 0; i < N; i++) {
    let x, y, z;
    if (kind === 'ring') { const a = (i / N) * Math.PI * 2; x = Math.cos(a); y = Math.sin(a) * 0.15; z = Math.sin(a); }
    else if (kind === 'heart') { const a = (i / N) * Math.PI * 2; x = 16 * Math.pow(Math.sin(a), 3) / 17; y = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17; z = (r() - 0.5) * 0.08; }
    else { const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u); x = s * Math.cos(a); y = u; z = s * Math.sin(a); }
    const sp = kind === 'ring' || kind === 'heart' ? 0.95 + r() * 0.1 : 0.55 + r() * 0.5;
    for (let j = 0; j < TRAIL; j++) {
      const k = i * TRAIL + j;
      dir.set([x, y, z], k * 3);
      aux.set([sp, j, r(), r()], k * 4); // speed, trail index, flicker phase, colour mix
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(dir, 3));
  g.setAttribute('aux', new THREE.BufferAttribute(aux, 4));
  return g;
}

export class Spectacle {
  constructor(scene) {
    this.scene = scene; this.tex = dotTex();
    this.geo = { peony: shellGeometry('peony', 11), willow: shellGeometry('willow', 12), ring: shellGeometry('ring', 13), heart: shellGeometry('heart', 14), bloom: shellGeometry('peony', 15) };
    this.pool = [];
    this.rocketGeo = new THREE.BufferGeometry(); this.rocketGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12 * 3), 3));
    this.rockets = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 0.5, map: this.tex, color: '#ffe8c8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    this.rockets.frustumCulled = false; scene.add(this.rockets);
  }
  _mat() {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { age: { value: 0 }, origin: { value: new THREE.Vector3() }, colA: { value: new THREE.Color() }, colB: { value: new THREE.Color() }, size: { value: 10 }, R: { value: 8 }, life: { value: 2.5 }, drag: { value: 1.6 }, grav: { value: 2.0 }, px: { value: 1 }, amt: { value: 1 }, map: { value: this.tex }, tilt: { value: 0 } },
      vertexShader: `attribute vec4 aux; uniform float age, size, R, life, drag, grav, px, tilt; uniform vec3 origin; varying float vA; varying float vMix;
        void main(){
          float a = max(0.0, age - aux.y * 0.045);
          float k = drag; float dist = R * aux.x * (1.0 - exp(-k * a));
          vec3 d = position; float ct = cos(tilt), st = sin(tilt); d = vec3(d.x, d.y * ct - d.z * st, d.y * st + d.z * ct);
          vec3 p = origin + d * dist; p.y -= grav * a * a * 0.5;
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          float f = clamp(1.0 - a / life, 0.0, 1.0);
          float flick = 0.7 + 0.3 * sin(a * 40.0 + aux.z * 60.0);
          vA = pow(f, 1.6) * flick * (1.0 - aux.y / 5.0) * step(0.0, age - aux.y * 0.045);
          vMix = aux.w;
          gl_PointSize = px * size * (1.0 - aux.y * 0.18) * (0.6 + 0.4 * f) / max(1.0, -mv.z) * 40.0; }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 colA, colB; uniform float amt; varying float vA; varying float vMix;
        void main(){ float t = texture2D(map, gl_PointCoord).r; vec3 c = mix(colA, colB, step(0.72, vMix)); gl_FragColor = vec4(c * t * vA * amt * 1.7, 1.0); }`,
    });
  }
  _shell(i) {
    let p = this.pool[i];
    if (!p) { p = new THREE.Points(this.geo.peony, this._mat()); p.frustumCulled = false; this.scene.add(p); this.pool[i] = p; }
    return p;
  }
  update(t, list, { H = 1080, camera } = {}) {
    let used = 0; const rk = [];
    for (const s of list || []) {
      if (s.type !== 'firework') continue;
      const rise = s.rise ?? (s.kind === 'bloom' ? 0 : 0.9);
      const kind = s.kind || 'peony';
      const life = s.life ?? (kind === 'willow' ? 3.6 : kind === 'bloom' ? 1.6 : 2.6);
      const age = t - s.t;
      if (age < -rise || age > life) continue;
      if (age < 0) { // rocket climbing to the burst point
        const u = 1 + age / rise;
        rk.push(s.pos[0], s.pos[1] - (1 - u * (2 - u)) * (s.pos[1] * 0.9), s.pos[2]);
        continue;
      }
      const p = this._shell(used++);
      p.geometry = this.geo[kind] || this.geo.peony;
      const u = p.material.uniforms, sz = s.size ?? 1;
      u.age.value = age; u.origin.value.set(...s.pos); u.colA.value.set(PAL[s.color] || s.color || PAL.gold); u.colB.value.set(PAL[s.color2] || s.color2 || PAL.white);
      u.R.value = (kind === 'bloom' ? 3.2 : kind === 'willow' ? 7 : 8.5) * sz; u.life.value = life; u.drag.value = kind === 'willow' ? 1.2 : 1.8;
      u.grav.value = kind === 'willow' ? 2.6 * sz : kind === 'bloom' ? 0.3 : 1.4 * sz; u.size.value = (kind === 'bloom' ? 11 : 15) * Math.sqrt(sz); u.px.value = H / 1080;
      u.tilt.value = s.tilt ?? 0; u.amt.value = s.amt ?? 1;
      // the shell object sits at the burst point; heart / ring shells turn to face the camera so the shape reads
      u.origin.value.set(0, 0, 0); p.position.set(...s.pos); p.rotation.set(0, 0, 0);
      if ((kind === 'heart' || kind === 'ring') && camera) p.lookAt(camera.position);
      p.visible = true;
    }
    for (let i = used; i < this.pool.length; i++) this.pool[i].visible = false;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(rk, 3));
    this.rockets.geometry.dispose(); this.rockets.geometry = g; this.rockets.material.size = 0.6;
    this.used = used;
  }
}
