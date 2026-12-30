// Layered environment dressing (foreground bokeh, midground glass shards / platforms / ribbons,
// background towers / constellation / light shafts). Every object has its own organic motion
// (multi-frequency drift, orbit, bob, tumble) so nothing moves in lockstep.
import * as THREE from 'three';
import { rng } from './nn.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

function softDot() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}

// large soft bokeh points: big when near the camera, faint when far
function bokeh(n, seed, box, center) {
  const r = rng(seed);
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), ph = new Float32Array(n * 4);
  const pal = [new THREE.Color('#5fe3ff'), new THREE.Color('#ff7ab8'), new THREE.Color('#ffd27a'), new THREE.Color('#a48bff'), new THREE.Color('#ffffff')];
  for (let i = 0; i < n; i++) {
    pos.set([center.x + (r() - 0.5) * box.x, center.y + r() * box.y, center.z + (r() - 0.5) * box.z], i * 3);
    const c = pal[Math.floor(r() * pal.length)]; col.set([c.r, c.g, c.b], i * 3);
    ph.set([r(), r(), 0.3 + r() * 1.4, r()], i * 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('ph', new THREE.BufferAttribute(ph, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, vertexColors: true,
    uniforms: { time: { value: 0 }, px: { value: 1 }, amt: { value: 1 }, burst: { value: 0 }, map: { value: softDot() } },
    vertexShader: `attribute vec4 ph; uniform float time, px, burst; varying vec3 vC; varying float vA;
      void main(){ vec3 p = position;
        float s = ph.z;
        p.x += sin(time*0.11*s + ph.x*20.0)*1.2 + sin(time*0.37*s + ph.y*9.0)*0.35;
        p.y += sin(time*0.09*s + ph.y*15.0)*0.8 + time*0.04*(ph.w-0.3);
        p.z += cos(time*0.13*s + ph.x*11.0)*1.0;
        vec4 mv = modelViewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv;
        float d = -mv.z;
        gl_PointSize = min(px * 90.0, px * (14.0 + 40.0*ph.w) * (1.0 + burst*0.6) / max(d, 0.8) * 6.0);
        vA = smoothstep(0.8, 4.0, d) * (0.05 + 0.13*ph.w) * (0.6 + 0.4*sin(time*0.7*s + ph.x*30.0));
        vC = color; }`,
    fragmentShader: `uniform sampler2D map; uniform float amt; varying vec3 vC; varying float vA;
      void main(){ float a = texture2D(map, gl_PointCoord).r; gl_FragColor = vec4(vC * a * vA * amt, 1.0); }`,
  });
  return new THREE.Points(geo, mat);
}

function ribbon(curve, color, width, speed, seed) {
  const geo = new THREE.TubeGeometry(curve, 200, width, 6, false);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, col: { value: new THREE.Color(color) }, speed: { value: speed }, seed: { value: seed }, amt: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: `varying vec2 vUv; uniform vec3 col; uniform float time, speed, seed, amt;
      void main(){ float x = fract(vUv.x*3.0 - time*speed + seed);
        float head = smoothstep(0.0, 0.03, x) * (1.0 - smoothstep(0.03, 0.6, x));
        float edge = 1.0 - abs(vUv.y - 0.5)*2.0;
        gl_FragColor = vec4(col * (0.04 + head*0.9) * edge * amt, 1.0); }`,
  });
  return new THREE.Mesh(geo, mat);
}

function towerMat(seed) {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, seed: { value: seed }, fogC: { value: new THREE.Color('#120c2a') }, glow: { value: new THREE.Color('#5fe3ff') }, wave: { value: -1 }, wc: { value: new THREE.Vector2() } },
    vertexShader: `varying vec3 vP; varying vec3 vW; void main(){ vP = position; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vP; varying vec3 vW; uniform float time, seed, wave; uniform vec3 fogC, glow; uniform vec2 wc;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)) + seed)*43758.5); }
      void main(){
        vec3 base = vec3(0.035, 0.03, 0.07);
        vec2 cell = floor(vec2(atan(vP.z, vP.x + 1e-3)*6.0, vP.y*1.6));
        // v6 spectacle: an activation wave sweeps outward from the stage and switches most windows on
        float wd = length(vW.xz - wc); float on = wave < 0.0 ? 0.0 : smoothstep(wave * 45.0, wave * 45.0 - 18.0, wd);
        float front = wave < 0.0 ? 0.0 : exp(-pow((wd - wave * 45.0) * 0.12, 2.0));
        float lit = step(0.82 - 0.45 * on, h(cell)) * (0.6 + 0.4*sin(time*0.5 + h(cell)*40.0)) * (1.0 + 0.6 * on);
        vec2 f = fract(vec2(atan(vP.z, vP.x + 1e-3)*6.0, vP.y*1.6));
        float win = step(0.2, f.x)*step(f.x, 0.8)*step(0.3, f.y)*step(f.y, 0.7);
        vec3 c = base + glow * lit * win * 0.9;
        float strip = smoothstep(0.96, 1.0, fract(vP.y*0.08 + seed)) * 0.6;
        c += glow * strip * (1.0 + 2.0 * on) + glow * front * 0.8;
        float d = length(vW - cameraPosition);
        c = mix(c, fogC, clamp(1.0 - exp(-pow(d*0.009, 2.0)), 0.0, 0.85));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}

export class Environment {
  constructor(scene) {
    this.city = new THREE.Group(); this.valley = new THREE.Group(); this.shared = new THREE.Group();
    scene.add(this.city, this.valley, this.shared);
    this.anim = []; // {obj, fn(t)}
    const r = rng(101);
    // ---------- shared: foreground/midground bokeh around both zones ----------
    this.bokehCity = bokeh(380, 5, V(40, 14, 40), V(0, 0, -4)); this.city.add(this.bokehCity); this.bokehCity.userData.kind = 'bokeh';
    this.bokehValley = bokeh(380, 6, V(46, 20, 40), V(-3, -12, -68)); this.valley.add(this.bokehValley);
    // ---------- midground: iridescent glass shards with orbiting satellites ----------
    const shapes = [new THREE.OctahedronGeometry(1, 0), new THREE.IcosahedronGeometry(1, 0), new THREE.TetrahedronGeometry(1, 0), new THREE.TorusGeometry(1, 0.08, 8, 48), new THREE.BoxGeometry(1.6, 0.06, 1.0), new THREE.DodecahedronGeometry(1, 0)];
    const glass = (hue, op) => new THREE.MeshPhysicalMaterial({ color: new THREE.Color().setHSL(hue, 0.5, 0.55), metalness: 0.35, roughness: 0.12, transparent: true, opacity: op,
      iridescence: 1.0, iridescenceIOR: 1.6, clearcoat: 1, clearcoatRoughness: 0.1, emissive: new THREE.Color().setHSL(hue, 0.8, 0.25), emissiveIntensity: 0.35, depthWrite: false, side: THREE.DoubleSide });
    const matte = (hue) => new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(hue, 0.25, 0.12), metalness: 0.7, roughness: 0.45 });
    const addShards = (group, center, spread, count, seed) => {
      const rr = rng(seed);
      for (let i = 0; i < count; i++) {
        const shp = shapes[Math.floor(rr() * shapes.length)];
        const isMatte = rr() < 0.3;
        const hue = [0.52, 0.6, 0.75, 0.88, 0.12][Math.floor(rr() * 5)];
        const m = new THREE.Mesh(shp, isMatte ? matte(hue) : glass(hue, 0.25 + rr() * 0.45));
        // keep a clear performance area around the stage centre
        let x, z, y;
        do { x = (rr() - 0.5) * spread.x; z = (rr() - 0.5) * spread.z; } while (Math.hypot(x, z - 0) < 5.5 && group === this.city);
        y = 1.2 + rr() * spread.y;
        const base = V(center.x + x, center.y + y, center.z + z);
        const size = 0.15 + Math.pow(rr(), 2.2) * 1.6;
        m.scale.setScalar(size);
        group.add(m); (this.near = this.near || []).push(m); m.userData.kind = 'shard';
        const f = [0.05 + rr() * 0.25, 0.03 + rr() * 0.2, 0.1 + rr() * 0.5], ph = [rr() * TAU, rr() * TAU, rr() * TAU];
        const amp = 0.2 + rr() * 0.9, rot = V((rr() - 0.5) * 0.6, (rr() - 0.5) * 0.6, (rr() - 0.5) * 0.4);
        this.anim.push((t) => {
          m.position.set(base.x + Math.sin(t * f[0] + ph[0]) * amp + Math.sin(t * f[2] * 0.7 + ph[2]) * amp * 0.25,
            base.y + Math.sin(t * f[1] + ph[1]) * amp * 0.6, base.z + Math.cos(t * f[0] * 0.8 + ph[2]) * amp);
          m.rotation.set(t * rot.x + ph[0], t * rot.y + ph[1], t * rot.z);
        });
        // a few big shards get tiny orbiting satellites
        if (size > 0.9 && !isMatte) {
          const ns = 2 + Math.floor(rr() * 3);
          for (let k = 0; k < ns; k++) {
            const sat = new THREE.Mesh(new THREE.SphereGeometry(0.06 + rr() * 0.06, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(hue, 0.9, 0.7).multiplyScalar(1.6), toneMapped: false }));
            group.add(sat); this.near.push(sat); sat.userData.kind = 'shard';
            const rad = size * (1.6 + rr()), sp = (0.25 + rr() * 0.5) * (rr() < 0.5 ? -1 : 1), tilt = (rr() - 0.5) * 1.2, p0 = rr() * TAU;
            this.anim.push((t) => {
              const a = t * sp + p0;
              sat.position.set(m.position.x + Math.cos(a) * rad, m.position.y + Math.sin(a) * rad * Math.sin(tilt), m.position.z + Math.sin(a) * rad * Math.cos(tilt));
            });
          }
        }
      }
    };
    addShards(this.city, V(0, 0, -4), V(46, 9, 46), 70, 202);
    addShards(this.valley, V(-3, -12, -68), V(50, 16, 44), 60, 303);
    // ---------- floating platforms (hex discs with emissive rims) ----------
    const plat = (group, p, s, hue, seed) => {
      const g = new THREE.Group();
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(s, s * 0.9, s * 0.12, 6), matte(hue));
      const rim = new THREE.Mesh(new THREE.TorusGeometry(s, s * 0.025, 6, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(hue, 0.9, 0.6).multiplyScalar(1.3), toneMapped: false }));
      rim.rotation.x = Math.PI / 2; rim.position.y = s * 0.06;
      const under = new THREE.Mesh(new THREE.ConeGeometry(s * 0.6, s * 0.9, 6), matte(hue)); under.rotation.x = Math.PI; under.position.y = -s * 0.5;
      g.add(disc, rim, under); g.position.copy(p); group.add(g); g.userData.kind = 'platform';
      const rr = rng(seed), f = 0.06 + rr() * 0.1, ph = rr() * TAU;
      this.anim.push((t) => { g.position.y = p.y + Math.sin(t * f + ph) * 0.35; g.rotation.y = t * 0.02 * (rr() < 2 ? 1 : -1) + ph; });
    };
    [[-14, 3.5, -16, 2.2], [15, 5.0, -20, 2.8], [-18, 7.5, 6, 1.6], [19, 2.6, 4, 1.4], [6, 9.5, -28, 3.2], [-8, 11, -32, 2.0]].forEach(([x, y, z, s], i) => plat(this.city, V(x, y, z), s, [0.55, 0.85, 0.62, 0.12, 0.75, 0.5][i], 400 + i));
    [[-20, -6, -60, 2.4], [16, -3, -62, 2.0], [10, 2, -84, 3.0], [-14, 0, -86, 2.6]].forEach(([x, y, z, s], i) => plat(this.valley, V(x, y, z), s, [0.12, 0.55, 0.85, 0.62][i], 500 + i));
    // ---------- light ribbons / streams ----------
    const ribbons = (group, pts, color, w, sp, seed) => {
      const rb = ribbon(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), color, w, sp, seed); group.add(rb); rb.userData.kind = 'ribbon'; this.ribbons = (this.ribbons || []).concat(rb);
    };
    ribbons(this.city, [[-30, 6, -40], [-12, 9, -18], [-6, 4, 0], [-18, 2, 14], [-34, 5, 20]], '#5fe3ff', 0.06, 0.05, 0.1);
    ribbons(this.city, [[30, 3, -38], [14, 7, -22], [9, 11, -4], [22, 6, 12], [36, 9, 18]], '#ff7ab8', 0.05, 0.04, 0.4);
    ribbons(this.city, [[-40, 14, -60], [0, 18, -50], [40, 13, -62]], '#ffd27a', 0.12, 0.02, 0.7);
    ribbons(this.city, [[-25, 0.4, -30], [-8, 0.6, -20], [8, 0.4, -24], [26, 0.8, -36]], '#a48bff', 0.04, 0.06, 0.2);
    ribbons(this.valley, [[-30, -2, -50], [-12, -6, -60], [0, -9, -70], [14, -5, -80], [30, -1, -90]], '#ffd27a', 0.08, 0.04, 0.3);
    ribbons(this.valley, [[-25, 6, -95], [0, 10, -100], [25, 5, -96]], '#5fe3ff', 0.1, 0.02, 0.6);
    // ---------- background: distant towers / spires (silhouettes with sparse lit windows) ----------
    const towers = (group, center, rMin, rMax, n, seed) => {
      const rr = rng(seed);
      for (let i = 0; i < n; i++) {
        const a = rr() * TAU, rad = rMin + rr() * (rMax - rMin);
        const h = 12 + Math.pow(rr(), 1.5) * 60, w = 1.5 + rr() * 5;
        const geo = rr() < 0.5 ? new THREE.CylinderGeometry(w * 0.6, w, h, 6 + Math.floor(rr() * 3)) : new THREE.BoxGeometry(w, h, w * (0.6 + rr()));
        const m = new THREE.Mesh(geo, towerMat(rr() * 10));
        m.position.set(center.x + Math.cos(a) * rad, center.y + h / 2 - 6, center.z + Math.sin(a) * rad);
        m.rotation.y = rr() * TAU;
        group.add(m); this.towers = (this.towers || []).concat(m); m.userData.kind = 'tower';
      }
    };
    towers(this.city, V(0, 0, -4), 55, 120, 46, 606);
    towers(this.valley, V(-3, -12, -68), 60, 130, 40, 707);
    // ---------- background: giant dim constellation network ----------
    const cons = (group, center, R, n, seed, color) => {
      const rr = rng(seed); const pts = [];
      for (let i = 0; i < n; i++) {
        const th = rr() * TAU, ph = 0.15 + rr() * 0.9;
        pts.push(V(center.x + Math.cos(th) * Math.cos(ph) * R, center.y + Math.sin(ph) * R * 0.55 + 8, center.z + Math.sin(th) * Math.cos(ph) * R));
      }
      const pg = new THREE.BufferGeometry().setFromPoints(pts);
      const pm = new THREE.PointsMaterial({ color, size: 1.6, map: softDot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, sizeAttenuation: true });
      const cp = new THREE.Points(pg, pm); cp.userData.kind = 'cons'; group.add(cp); (this.consMats = this.consMats || []).push([pm, 1.6, 'size']);
      const seg = [];
      pts.forEach((p, i) => { let best = -1, bd = 1e9; pts.forEach((q, j) => { const d = p.distanceTo(q); if (j !== i && d < bd) { bd = d; best = j; } }); seg.push(p, pts[best]); if (rr() < 0.5) seg.push(p, pts[Math.floor(rr() * n)]); });
      const lg = new THREE.BufferGeometry().setFromPoints(seg);
      const lm = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
      const cl = new THREE.LineSegments(lg, lm); cl.userData.kind = 'cons'; group.add(cl); this.consMats.push([lm, 0.12, 'opacity']);
    };
    cons(this.city, V(0, 0, -4), 150, 90, 808, new THREE.Color('#7fb8ff'));
    cons(this.valley, V(-3, -12, -68), 150, 90, 909, new THREE.Color('#ffc8a0'));
    // ---------- volumetric-looking light shafts ----------
    const shaftMat = (c) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
      uniforms: { col: { value: new THREE.Color(c) }, time: { value: 0 }, amt: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
      fragmentShader: `varying vec2 vUv; uniform vec3 col; uniform float time, amt;
        void main(){ float a = pow(clamp(vUv.y, 0.0, 1.0), 1.6) * (0.5 + 0.5*sin(vUv.x*25.0 + time*0.3)) * 0.06; gl_FragColor = vec4(col*a*amt, 1.0); }`,
    });
    this.shafts = [];
    [[-6, -10, '#a48bff', 0.2], [5, -14, '#5fe3ff', -0.15], [0, -6, '#ff9ccd', 0.05]].forEach(([x, z, c, tilt]) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 3.2, 30, 24, 1, true), shaftMat(c));
      m.position.set(x, 13, z); m.rotation.z = tilt; this.city.add(m); this.shafts.push(m); m.userData.kind = 'shaft';
    });
    [[-4, -66, '#ffd8a0', 0.1], [3, -74, '#ffb0c8', -0.12]].forEach(([x, z, c, tilt]) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 4.0, 34, 24, 1, true), shaftMat(c));
      m.position.set(x, 4, z); m.rotation.z = tilt; this.valley.add(m); this.shafts.push(m);
    });
  }

  update(t, { zone, setName = 'neon', bp = 0, burst = 0, H = 1080, fog, glow, camera, wave = -1, waveC = [0, 0], awaken = 0 }) {
    for (const [m, base, key] of this.consMats || []) m[key] = base * (1 + (key === 'size' ? 1.2 : 4.0) * awaken);
    this.city.visible = zone !== 'valley'; this.valley.visible = zone === 'valley';
    for (const f of this.anim) f(t);
    // which layers each set shows (city zone)
    const SETS = { bare: [], neon: ['platform', 'shard', 'ribbon', 'tower', 'cons', 'shaft', 'bokeh'], pink: ['shard', 'ribbon', 'bokeh', 'platform'],
      holo: ['cons', 'bokeh', 'ribbon'], black: ['bokeh'], white: ['shard'],
      stage: ['platform', 'ribbon', 'tower', 'cons', 'shaft', 'bokeh'], classroom: ['bokeh', 'cons'], lab: ['cons', 'bokeh', 'ribbon'], garden: ['bokeh'],
      library: ['bokeh'], theatre: ['bokeh'], prism: ['bokeh', 'cons'], layers: ['cons', 'bokeh'], dawn: ['cons'], iris: ['platform', 'ribbon', 'tower', 'cons', 'shaft', 'bokeh'] };
    const show = new Set(SETS[setName] || SETS.neon);
    for (const o of this.city.children) if (o.userData.kind) o.visible = show.has(o.userData.kind);
    // never let dressing sit in front of the lens
    if (camera) for (const m of this.near) if (m.parent === this.city ? show.has('shard') : true) m.visible = m.position.distanceTo(camera.position) > 3.0 + m.scale.x;
    for (const b of [this.bokehCity, this.bokehValley]) { b.material.uniforms.time.value = t; b.material.uniforms.px.value = H / 1080; b.material.uniforms.burst.value = burst; }
    for (const rb of this.ribbons) rb.material.uniforms.time.value = t;
    for (const s of this.shafts) s.material.uniforms.time.value = t;
    if (this.towers) for (const m of this.towers) { m.material.uniforms.time.value = t; m.material.uniforms.wave.value = wave; m.material.uniforms.wc.value.set(waveC[0], waveC[1]); if (fog) m.material.uniforms.fogC.value.copy(fog); if (glow) m.material.uniforms.glow.value.copy(glow); }
  }
}
