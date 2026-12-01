// 3D world: sky, reflective stage floor, particles, neural-network corridor, loss valley, holograms.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { LAYERS, surf, rng } from './nn.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const C = {
  cyan: new THREE.Color('#5fe3ff'), magenta: new THREE.Color('#ff4f9a'), gold: new THREE.Color('#ffc864'),
  violet: new THREE.Color('#8a6bff'), white: new THREE.Color('#ffffff'),
};

export function makeLabel(text, { size = 64, color = '#ffffff', font = 'Pretendard', weight = 700, glow = '#5fe3ff', pad = 24 } = {}) {
  const cv = document.createElement('canvas');
  const ctx = cv.getContext('2d');
  ctx.font = `${weight} ${size}px ${font}`;
  const w = Math.ceil(ctx.measureText(text).width) + pad * 2;
  cv.width = w; cv.height = size + pad * 2;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textBaseline = 'middle';
  ctx.shadowColor = glow; ctx.shadowBlur = 18;
  ctx.fillStyle = color;
  ctx.fillText(text, pad, cv.height / 2);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
  const s = new THREE.Sprite(m);
  s.userData.aspect = cv.width / cv.height;
  s.scale.set(s.userData.aspect * 0.3, 0.3, 1);
  return s;
}

function skyDome() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Color('#05061a') }, horizon: { value: new THREE.Color('#3a1f6e') }, glow: { value: new THREE.Color('#ff5fa8') }, glowAmt: { value: 0.35 }, time: { value: 0 } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: `
      varying vec3 vP; uniform vec3 top, horizon, glow; uniform float glowAmt, time;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
      void main(){
        float y = vP.y;
        vec3 c = mix(horizon, top, smoothstep(-0.05, 0.55, y));
        c += glow * glowAmt * exp(-abs(y)*9.0) * (0.6+0.4*sin(atan(vP.z,vP.x)*3.0+time*0.05));
        vec3 q = floor(vP*420.0);
        float s = step(0.9975, h(q)) * smoothstep(0.05, 0.4, y);
        c += vec3(s) * (0.6 + 0.4*sin(time*2.0 + h(q)*30.0));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), mat);
}

function stageFloor() {
  const g = new THREE.Group();
  const refl = new Reflector(new THREE.CircleGeometry(60, 64), { textureWidth: 1024, textureHeight: 1024, color: 0x3a3a52, clipBias: 0.003 });
  refl.rotation.x = -Math.PI / 2;
  g.add(refl);
  const grid = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { col: { value: new THREE.Color('#5fe3ff') }, col2: { value: new THREE.Color('#ff4f9a') }, beat: { value: 0 }, ring: { value: -1 }, center: { value: new THREE.Vector2() }, amt: { value: 1 } },
    vertexShader: `varying vec2 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `
      varying vec2 vW; uniform vec3 col, col2; uniform float beat, ring, amt; uniform vec2 center;
      void main(){
        vec2 g = abs(fract(vW*0.5 - 0.5) - 0.5) / fwidth(vW*0.5);
        float line = 1.0 - min(min(g.x, g.y), 1.0);
        float d = length(vW - center);
        float fade = exp(-d*0.055);
        float r = ring >= 0.0 ? exp(-pow((d - ring)*1.4, 2.0)) : 0.0;
        vec3 c = col * line * (0.10 + 0.10*beat) * fade + col2 * r * 0.5 * fade;
        c += col * exp(-d*0.5) * 0.05;
        gl_FragColor = vec4(c*amt, 1.0);
      }`,
  }));
  grid.rotation.x = -Math.PI / 2; grid.position.y = 0.003;
  g.add(grid);
  g.userData.grid = grid;
  return g;
}

function particles(n = 2500, seed = 3) {
  const r = rng(seed);
  const pos = new Float32Array(n * 3), ph = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (r() - 0.5) * 60; pos[i * 3 + 1] = r() * 18; pos[i * 3 + 2] = (r() - 0.5) * 60; ph[i] = r();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { time: { value: 0 }, col: { value: new THREE.Color('#9fd8ff') }, amt: { value: 1 }, px: { value: 1 } },
    vertexShader: `attribute float ph; uniform float time, px; varying float vA;
      void main(){ vec3 p = position; p.y = mod(p.y + time*0.15*(0.5+ph), 18.0); p.x += sin(time*0.2+ph*20.0)*0.6;
        vec4 mv = modelViewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv;
        gl_PointSize = px * (2.0 + 4.0*ph) * (10.0 / -mv.z); vA = 0.25 + 0.75*fract(ph*7.0 + time*0.1); }`,
    fragmentShader: `uniform vec3 col; uniform float amt; varying float vA;
      void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(col*a*vA*0.55*amt, 1.0); }`,
  });
  return new THREE.Points(geo, mat);
}

// ------------------------------------------------------------------------------------
// Neural network corridor: layers are arches of nodes along Z. Output nearest camera (+Z).
// Forward = toward +Z, backward = toward -Z.
// ------------------------------------------------------------------------------------
export class NetCorridor {
  constructor() {
    this.group = new THREE.Group();
    this.layerZ = [-12, -7.5, -3, 1.5];
    this.nodes = []; // [layer][i] -> {mesh, halo, pos}
    const nodeGeo = new THREE.SphereGeometry(1, 32, 16);
    const haloTex = radialTex();
    LAYERS.forEach((n, l) => {
      const arr = [];
      for (let i = 0; i < n; i++) {
        let pos;
        if (n === 1) pos = V(0, 4.6, this.layerZ[l]);
        else {
          const R = l === 0 ? 3.6 : 4.4;
          const th = Math.PI * (0.16 + (0.68 * i) / (n - 1));
          pos = V(Math.cos(th) * R, 0.6 + Math.sin(th) * R, this.layerZ[l]);
        }
        const r = n === 1 ? 0.42 : 0.24;
        const mat = new THREE.MeshBasicMaterial({ color: C.cyan.clone(), toneMapped: false });
        const mesh = new THREE.Mesh(nodeGeo, mat);
        mesh.scale.setScalar(r); mesh.position.copy(pos);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: C.cyan.clone(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
        halo.scale.setScalar(n === 1 ? r * 4 : r * 7); halo.position.copy(pos);
        // gradient ring (backward pass)
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.7, r * 0.12, 8, 48), new THREE.MeshBasicMaterial({ color: C.magenta.clone(), transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
        ring.position.copy(pos);
        this.group.add(mesh, halo, ring);
        arr.push({ mesh, halo, ring, pos, r });
      }
      this.nodes.push(arr);
    });
    // arch frames (structure) per layer
    for (let l = 0; l < LAYERS.length; l++) {
      if (LAYERS[l] === 1) continue;
      const R = l === 0 ? 3.6 : 4.4;
      const curve = new THREE.EllipseCurve(0, 0, R, R, Math.PI * 0.08, Math.PI * 0.92);
      const pts = curve.getPoints(64).map((p) => V(p.x, 0.6 + p.y, this.layerZ[l]));
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.025, 6, false);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color('#7a86ff').multiplyScalar(0.5), toneMapped: false, transparent: true, opacity: 0.6 }));
      this.group.add(m);
      // pillar feet
      for (const s of [-1, 1]) {
        const x = Math.cos(Math.PI * 0.08) * R * s;
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.6 + Math.sin(Math.PI * 0.08) * R, 8), m.material);
        pil.position.set(x, (0.6 + Math.sin(Math.PI * 0.08) * R) / 2, this.layerZ[l]);
        this.group.add(pil);
      }
    }
    // edges
    this.edges = [];
    const unit = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    unit.translate(0, 0.5, 0); unit.rotateX(Math.PI / 2); // along +Z from 0..1
    for (let l = 0; l < LAYERS.length - 1; l++) {
      for (let j = 0; j < LAYERS[l + 1]; j++) for (let i = 0; i < LAYERS[l]; i++) {
        const a = this.nodes[l][i].pos, b = this.nodes[l + 1][j].pos;
        const mat = new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
          uniforms: {
            base: { value: new THREE.Color() }, baseAmt: { value: 0.25 }, fwd: { value: -1 }, fwdAmt: { value: 0 }, bwd: { value: -1 }, bwdAmt: { value: 0 },
            upd: { value: 0 }, cF: { value: C.cyan }, cB: { value: C.magenta }, cU: { value: C.gold },
          },
          vertexShader: `varying float vU; void main(){ vU = position.z; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
          fragmentShader: `varying float vU; uniform vec3 base, cF, cB, cU; uniform float baseAmt, fwd, fwdAmt, bwd, bwdAmt, upd;
            void main(){
              vec3 c = base*baseAmt;
              if (fwd >= 0.0) c += cF * fwdAmt * (exp(-pow((vU - fwd)*7.0, 2.0))*2.2 + smoothstep(fwd, fwd-0.6, vU)*0.25*step(vU,fwd));
              if (bwd >= 0.0) c += cB * bwdAmt * (exp(-pow((vU - bwd)*7.0, 2.0))*2.4 + smoothstep(bwd, bwd+0.6, vU)*0.3*step(bwd,vU));
              c += cU * upd;
              gl_FragColor = vec4(c, 1.0);
            }`,
        });
        const mesh = new THREE.Mesh(unit, mat);
        mesh.position.copy(a);
        mesh.lookAt(b);
        const len = a.distanceTo(b);
        mesh.userData = { l, i, j, len };
        mesh.scale.set(0.02, 0.02, len);
        this.group.add(mesh);
        this.edges.push(mesh);
      }
    }
    // layer labels
    const names = [['INPUT  x', '입력'], ['HIDDEN  h¹', '은닉층 1'], ['HIDDEN  h²', '은닉층 2'], ['OUTPUT  ŷ', '출력']];
    this.labels = names.map(([en, ko], l) => {
      const s = makeLabel(`${en}    ${ko}`, { size: 56, weight: 700 });
      const y = LAYERS[l] === 1 ? 5.6 : (l === 0 ? 4.5 : 5.25);
      s.position.set(0, y + 0.15, this.layerZ[l]);
      s.scale.set(s.userData.aspect * 0.32, 0.32, 1);
      this.group.add(s);
      return s;
    });
    this.yhatLabel = null;
  }
  outputPos() { return this.nodes[3][0].pos.clone(); }

  // state: {net (TinyNet with forward/backward done), fwd: progress 0..3 or -1, bwd: progress 3..0 or -1,
  //         upd: 0..1 flash, wInterp: {from, to, u}, beat, intensity}
  update(s) {
    const net = s.net;
    const maxG = Math.max(1e-6, ...net.gW.flat(2).map(Math.abs));
    for (const e of this.edges) {
      const { l, i, j } = e.userData;
      const w = s.wFrom ? lerp(s.wFrom.W[l][j][i], net.W[l][j][i], s.wU ?? 1) : net.W[l][j][i];
      const u = e.material.uniforms;
      u.base.value.copy(w >= 0 ? C.cyan : C.violet);
      u.baseAmt.value = (0.12 + 0.35 * Math.min(1, Math.abs(w))) * (s.dim ?? 1);
      const th = 0.008 + 0.022 * Math.min(1.5, Math.abs(w));
      e.scale.x = e.scale.y = th;
      // forward pulse
      if (s.fwd >= 0 && s.fwd >= l && s.fwd <= l + 1.6) { u.fwd.value = s.fwd - l; u.fwdAmt.value = 0.4 + 0.6 * Math.abs(net.a[l][i]); }
      else { u.fwd.value = -1; }
      // backward pulse (from layer l+1 to l): brightness ~ |dL/dw|
      if (s.bwd >= 0 && s.bwd <= l + 1 && s.bwd >= l - 0.6) { u.bwd.value = s.bwd - l; u.bwdAmt.value = 0.15 + 1.6 * Math.abs(net.gW[l][j][i]) / maxG; }
      else u.bwd.value = -1;
      u.upd.value = (s.upd || 0) * (0.2 + 0.8 * Math.abs(net.gW[l][j][i]) / maxG);
    }
    const maxD = Math.max(1e-6, ...net.deltas.flat().map(Math.abs));
    this.nodes.forEach((arr, l) => arr.forEach((n, i) => {
      const act = net.a[l][i];
      const lit = s.fwd < 0 ? 1 : smoothstepJS(l - 0.2, l + 0.1, s.fwd);
      let touch = 0;
      for (const h of s.near || []) touch = Math.max(touch, 1 - h.distanceTo(n.pos) / 1.6);
      const lvl = (0.25 + 0.75 * Math.abs(act) * lit) * (s.dim ?? 1) * (1 + 0.15 * (s.beat || 0)) + Math.max(0, touch) * 1.2;
      const col = (l === 3 ? C.gold : act >= 0 ? C.cyan : C.violet).clone().lerp(C.gold, s.gold || 0).multiplyScalar((l === 3 ? 0.5 : 0.6) + (l === 3 ? 0.9 : 1.6) * lvl);
      n.mesh.material.color.copy(col);
      n.halo.material.color.copy(col).multiplyScalar(0.5);
      n.halo.material.opacity = 0.35 + 0.4 * lvl;
      // gradient ring glows when backward wave reaches this layer
      let g = 0;
      if (l > 0 && s.bwd >= 0) g = smoothstepJS(l + 0.3, l - 0.05, s.bwd) * (0.3 + 0.7 * Math.abs(net.deltas[l - 1][i]) / maxD);
      if (s.ringHold && l > 0) g = Math.max(g, s.ringHold * (0.3 + 0.7 * Math.abs(net.deltas[l - 1][i]) / maxD));
      n.ring.material.opacity = g;
      n.ring.material.color.copy(C.magenta).multiplyScalar(1 + g);
      n.ring.lookAt(s.camPos || V(0, 2, 20));
    }));
  }
}
const lerp = (a, b, t) => a + (b - a) * t;
function smoothstepJS(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

function radialTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}

// ------------------------------------------------------------------------------------
// Loss valley: surface of L(w1,w2) with contour lines; GD marker, trail and -grad arrow.
// ------------------------------------------------------------------------------------
export class LossValley {
  constructor(origin) {
    this.group = new THREE.Group();
    this.group.position.copy(origin);
    this.S = 3.0; this.H = 1.25; // world units per parameter unit, height scale
    const geo = new THREE.PlaneGeometry(9 * this.S, 7 * this.S, 220, 170);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const w1 = p.getX(k) / this.S, w2 = p.getZ(k) / this.S;
      p.setY(k, surf(w1, w2) * this.H);
    }
    geo.computeVertexNormals();
    this.mat = new THREE.ShaderMaterial({
      toneMapped: false, transparent: true, side: THREE.DoubleSide,
      uniforms: { H: { value: this.H }, S: { value: this.S }, time: { value: 0 }, amt: { value: 1 }, beat: { value: 0 } },
      vertexShader: `varying vec3 vP; varying vec3 vN; void main(){ vP = position; vN = normal; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
      fragmentShader: `varying vec3 vP; varying vec3 vN; uniform float H, S, time, amt, beat;
        void main(){
          float h = vP.y / H;
          vec3 lo = vec3(0.10,0.75,1.0), mid = vec3(0.45,0.35,0.95), hi = vec3(0.75,0.28,0.55);
          vec3 c = mix(lo, mid, smoothstep(0.3, 2.2, h)); c = mix(c, hi, smoothstep(2.2, 5.0, h));
          float shade = 0.18 + 0.25*max(dot(normalize(vN), normalize(vec3(0.4,1.0,0.3))), 0.0);
          float cl = abs(fract(h*3.0) - 0.5) / fwidth(h*3.0); float contour = 1.0 - min(cl, 1.0);
          vec2 w = vP.xz / S; vec2 gg = abs(fract(w - 0.5) - 0.5) / fwidth(w); float grid = 1.0 - min(min(gg.x, gg.y), 1.0);
          vec3 col = c*shade*0.8 + c*contour*(0.6+0.2*beat) + vec3(0.8,0.9,1.0)*grid*0.12;
          float edge = smoothstep(0.0, 1.5, min(min(13.5 - abs(vP.x), 10.5 - abs(vP.z)), 1.5));
          gl_FragColor = vec4(col*amt, edge*amt);
        }`,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.group.add(this.mesh);
    // marker
    this.marker = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd27a').multiplyScalar(2.6), toneMapped: false }));
    this.markerHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex(), color: '#ffc864', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.markerHalo.scale.setScalar(4.5);
    this.group.add(this.marker, this.markerHalo);
    this.trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: new THREE.Color('#ffd27a').multiplyScalar(1.6), toneMapped: false }));
    this.group.add(this.trail);
    this.dots = new THREE.Group(); this.group.add(this.dots);
    this.arrow = new THREE.ArrowHelper(V(1, 0, 0), V(), 2, 0xffd27a, 0.5, 0.3);
    this.arrow.line.material.toneMapped = false; this.arrow.cone.material.toneMapped = false;
    this.arrow.line.material.color.multiplyScalar(1.5); this.arrow.cone.material.color.multiplyScalar(1.5);
    this.group.add(this.arrow);
    // axis labels
    const lw1 = makeLabel('w₁', { size: 72 }); lw1.position.set(4.5 * this.S + 1, 0.5, 0); lw1.scale.multiplyScalar(3);
    const lw2 = makeLabel('w₂', { size: 72 }); lw2.position.set(0, 0.5, 3.5 * this.S + 1); lw2.scale.multiplyScalar(3);
    const lL = makeLabel('Loss  L(w₁, w₂)   손실', { size: 64 }); lL.position.set(-4.5 * this.S, 9, -3.5 * this.S); lL.scale.multiplyScalar(4);
    this.group.add(lw1, lw2, lL);
  }
  worldOf(w1, w2, lift = 0) { return V(w1 * this.S, surf(w1, w2) * this.H + lift, w2 * this.S).add(this.group.position); }
  localOf(w1, w2, lift = 0) { return V(w1 * this.S, surf(w1, w2) * this.H + lift, w2 * this.S); }
  // path: array of [w1,w2]; pos: fractional step index
  update(path, pos, grad, beat = 0, continuous = false) {
    const k = Math.floor(pos), u = pos - k;
    const a = path[Math.min(k, path.length - 1)], b = path[Math.min(k + 1, path.length - 1)];
    const ease = continuous ? u : smoothstepJS(0, 0.45, u); // hop right on the beat, then rest
    const w = [lerp(a[0], b[0], ease), lerp(a[1], b[1], ease)];
    const hop = continuous ? 0 : Math.sin(ease * Math.PI) * 0.6;
    const mp = this.localOf(w[0], w[1], (continuous ? 0.12 : 0.55) + hop);
    this.marker.position.copy(mp); this.markerHalo.position.copy(mp);
    this.marker.scale.setScalar(continuous ? 0.35 : 0.55); this.markerHalo.scale.setScalar(continuous ? 0.8 : 1.0);
    const pts = [];
    for (let i = 0; i <= Math.min(k, path.length - 1); i++) pts.push(this.localOf(path[i][0], path[i][1], 0.08));
    pts.push(this.localOf(w[0], w[1], 0.08));
    this.trail.geometry.dispose();
    this.trail.geometry = new THREE.BufferGeometry().setFromPoints(pts);
    while (this.dots.children.length < pts.length - 1) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd27a').multiplyScalar(0.95), toneMapped: false }));
      this.dots.add(d);
    }
    this.dots.children.forEach((d, i) => { d.visible = i < pts.length - 1; if (d.visible) d.position.copy(pts[i]); });
    const g = grad(w[0], w[1]);
    const dir = V(-g[0], 0, -g[1]);
    const gl = dir.length();
    if (gl > 1e-4) {
      const p2 = this.localOf(w[0] + (-g[0] / gl) * 0.3, w[1] + (-g[1] / gl) * 0.3, 0.32);
      const d3 = p2.sub(this.localOf(w[0], w[1], 0.32)).normalize();
      this.arrow.position.copy(this.localOf(w[0], w[1], 0.34));
      this.arrow.setDirection(d3);
      this.arrow.setLength(0.9 + 1.4 * Math.min(1, gl), 0.45, 0.28);
      this.arrow.visible = true;
    } else this.arrow.visible = false;
    this.mat.uniforms.beat.value = beat;
    return w;
  }
}

// Hologram panel: a plane showing a 2D canvas (redrawn per frame by a drawer).
export class Holo {
  constructor(w = 1024, h = 640, width = 3.2) {
    this.cv = document.createElement('canvas'); this.cv.width = w; this.cv.height = h;
    this.ctx = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, (width * h) / w), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.AdditiveBlending }));
  }
  draw(fn, ...args) { this.ctx.clearRect(0, 0, this.cv.width, this.cv.height); fn(this.ctx, this.cv.width, this.cv.height, ...args); this.tex.needsUpdate = true; }
}

export function buildWorld(scene) {
  const sky = skyDome(); scene.add(sky);
  const floor = stageFloor(); scene.add(floor);
  const parts = particles(); scene.add(parts);
  const net = new NetCorridor(); scene.add(net.group);
  const valley = new LossValley(V(0, -11.2, -70)); scene.add(valley.group);
  // valley viewing platform (glass disc)
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.0, 0.25, 64), new THREE.MeshPhysicalMaterial({ color: '#1b1d3a', roughness: 0.15, metalness: 0.6, emissive: '#2a1c5a', emissiveIntensity: 0.4, transparent: true, opacity: 0.92 }));
  plat.position.set(-9, -0.125, -56);
  const platRing = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.035, 8, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color('#5fe3ff').multiplyScalar(1.8), toneMapped: false }));
  platRing.rotation.x = Math.PI / 2; platRing.position.set(-9, 0.01, -56);
  scene.add(plat, platRing);
  // lights
  const hemi = new THREE.HemisphereLight('#c9c4ff', '#201838', 1.4); scene.add(hemi);
  const key = new THREE.DirectionalLight('#fff3ea', 2.4); key.position.set(3, 6, 8); scene.add(key);
  const rim = new THREE.DirectionalLight('#ff6fb0', 1.6); rim.position.set(-6, 4, -6); scene.add(rim);
  const rim2 = new THREE.DirectionalLight('#5fe3ff', 1.2); rim2.position.set(6, 3, -5); scene.add(rim2);
  scene.fog = new THREE.FogExp2('#120c2a', 0.018);
  return { sky, floor, parts, net, valley, plat, platRing, lights: { hemi, key, rim, rim2 } };
}
