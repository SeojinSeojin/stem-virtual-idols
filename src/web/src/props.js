// Set dressing (v6): physical props that give each set its own identity.
//   classroom : floating classroom for the teaching beats (desks, chairs, chalkboard, books, notebooks,
//               pencils floating, window frames with daylight)
//   lab       : SHINO's training lab for the rap (lab tables, beakers, flasks, a slowly turning network
//               model, glowing pillars, floating tools)
//   garden    : golden-hour lawn for the outro chant (grass, flowers, sakura and green trees, a park bench,
//               lamp posts, drifting petals)
//   stage     : chorus spectacle stage on the neon network (steps, light arches, glowing pillars,
//               suspended frames)
//   pink      : candy room (giant blooms, round suspended frames, a petal arch)
//   white     : clean studio (suspended picture frames as "memories", plinth steps)
//   valley    : flowers that bloom around the loss minimum + grass tufts and trees on the rim
// Every set keeps a clear dance/walk area around its anchor; props sit to the sides and behind (from the
// main camera direction, -z in anchor space). Props near the lens are hidden every frame.
import * as THREE from 'three';
import { rng } from './nn.js';
import { buildAttnSets, updateAttnSets } from './props_attn.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.0, ...o });
const glow = (color, k = 1.6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false });

function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function box(w, h, d, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; }
function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 16) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); return m; }

// ---------------- reusable objects ----------------
const WOOD = std('#c8955f', { roughness: 0.55 }), WOOD_D = std('#8a5a36', { roughness: 0.6 }), METAL = std('#9aa3b5', { metalness: 0.7, roughness: 0.3 });
function desk() {
  const g = new THREE.Group();
  g.add(box(1.1, 0.05, 0.6, WOOD, 0, 0.74, 0));
  for (const [x, z] of [[-0.5, -0.25], [0.5, -0.25], [-0.5, 0.25], [0.5, 0.25]]) g.add(cyl(0.022, 0.022, 0.72, METAL, x, 0.36, z, 8));
  return g;
}
function chair() {
  const g = new THREE.Group();
  g.add(box(0.42, 0.04, 0.4, WOOD, 0, 0.45, 0), box(0.42, 0.34, 0.03, WOOD, 0, 0.66, -0.19));
  for (const [x, z] of [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.17], [0.18, 0.17]]) g.add(cyl(0.015, 0.015, 0.45, METAL, x, 0.225, z, 6));
  return g;
}
const BOOK_COLS = ['#e2546f', '#4f8fe0', '#f2b84b', '#5bbf8f', '#9c7be0', '#f08a5d', '#3d4a6b'];
function bookStack(r, n = 4) {
  const g = new THREE.Group(); let y = 0;
  for (let i = 0; i < n; i++) {
    const h = 0.035 + r() * 0.03, w = 0.22 + r() * 0.08, d = 0.16 + r() * 0.05;
    const b = box(w, h, d, std(BOOK_COLS[Math.floor(r() * BOOK_COLS.length)], { roughness: 0.7 }), (r() - 0.5) * 0.03, y + h / 2, 0);
    b.rotation.y = (r() - 0.5) * 0.5; g.add(b); y += h;
  }
  return g;
}
const PAGE = std('#fbf8f0', { roughness: 0.9, side: THREE.DoubleSide });
const lined = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#fbf8f0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a9c4e8'; g.lineWidth = 2; for (let y = 30; y < h; y += 22) { g.beginPath(); g.moveTo(10, y); g.lineTo(w - 10, y); g.stroke(); } g.strokeStyle = '#e88'; g.beginPath(); g.moveTo(40, 0); g.lineTo(40, h); g.stroke(); g.fillStyle = '#3a4f8a'; g.font = '600 20px Pretendard, sans-serif'; g.fillText('z = w·x + b', 52, 74); g.fillText('a = tanh(z)', 52, 118); });
function notebook(r) {
  const g = new THREE.Group();
  const pm = new THREE.MeshStandardMaterial({ map: lined, roughness: 0.9, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.23), pm); p.rotation.x = -Math.PI / 2; p.rotation.y = s * 0.12; p.position.set(s * 0.086, 0.012, 0); g.add(p); }
  g.add(box(0.36, 0.01, 0.24, std(BOOK_COLS[Math.floor(r() * 7)]), 0, 0.004, 0));
  return g;
}
function pencil(col = '#f6c445') {
  const g = new THREE.Group();
  const body = cyl(0.008, 0.008, 0.17, std(col), 0, 0, 0, 6); body.rotation.z = Math.PI / 2;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.03, 6), std('#e9c9a0')); tip.rotation.z = -Math.PI / 2; tip.position.x = 0.1;
  const er = cyl(0.0085, 0.0085, 0.02, std('#f29bb0'), -0.095, 0, 0, 6); er.rotation.z = Math.PI / 2;
  g.add(body, tip, er); return g;
}
function chalkboard(kind) {
  const g = new THREE.Group();
  const tex = canvasTex(1024, 512, (c, w, h) => {
    c.fillStyle = '#2f4a3c'; c.fillRect(0, 0, w, h);
    if (kind === 'attention') { // token row with attention arcs + the formula
      c.strokeStyle = 'rgba(240,240,230,0.85)'; c.fillStyle = 'rgba(240,240,230,0.9)'; c.lineWidth = 4; c.lineCap = 'round';
      const words = ['The', 'cat', 'sat', 'because', 'it', 'was', 'tired']; let x = 70; const xs = [];
      c.font = '600 34px Pretendard, sans-serif';
      for (const wd of words) { const tw = c.measureText(wd).width + 26; c.strokeRect(x, 250, tw, 56); c.fillText(wd, x + 13, 290); xs.push(x + tw / 2); x += tw + 18; }
      for (const [j, wgt] of [[1, 0.92], [0, 0.01], [2, 0.02], [6, 0.03]]) { c.lineWidth = 1 + 9 * wgt; c.beginPath(); c.moveTo(xs[4], 246); c.quadraticCurveTo((xs[4] + xs[j]) / 2, 246 - 60 - 20 * Math.abs(4 - j), xs[j], 246); c.stroke(); }
      c.lineWidth = 3; c.font = '600 26px Pretendard, sans-serif'; c.fillText('0.92', (xs[4] + xs[1]) / 2 - 20, 150);
      c.font = '600 38px Pretendard, sans-serif'; c.fillText('Attention(Q, K, V) = softmax(QKᵀ / √d) · V', 120, 400);
      c.font = '600 28px Pretendard, sans-serif'; c.fillText('Q: query    K: key    V: value', 250, 455);
      c.strokeStyle = 'rgba(255,200,220,0.7)'; c.beginPath(); c.moveTo(30, 488); c.bezierCurveTo(300, 470, 700, 500, 990, 480); c.stroke();
      return;
    }
    const gr = c.createRadialGradient(w * 0.4, h * 0.4, 20, w * 0.5, h * 0.5, w * 0.7); gr.addColorStop(0, 'rgba(255,255,255,0.06)'); gr.addColorStop(1, 'rgba(0,0,0,0.12)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(240,240,230,0.85)'; c.fillStyle = 'rgba(240,240,230,0.9)'; c.lineWidth = 4; c.lineCap = 'round';
    // a neuron sketch: inputs -> weighted sum -> activation
    const cx = 560, cy = 250;
    for (const [i, y] of [[0, 120], [1, 250], [2, 380]].map((v) => v)) { c.beginPath(); c.arc(170, y, 26, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(196, y); c.lineTo(cx - 62, cy + (y - 250) * 0.25); c.stroke(); c.font = '600 28px Pretendard, sans-serif'; c.fillText(`x${'₁₂₃'[i]}`, 92, y + 10); c.fillText(`w${'₁₂₃'[i]}`, 300, (y + cy) / 2 - 6); }
    c.beginPath(); c.arc(cx, cy, 60, 0, TAU); c.stroke(); c.font = '700 44px Pretendard, sans-serif'; c.fillText('Σ', cx - 15, cy + 15);
    c.beginPath(); c.moveTo(cx + 60, cy); c.lineTo(cx + 170, cy); c.stroke(); c.beginPath(); c.moveTo(cx + 150, cy - 14); c.lineTo(cx + 172, cy); c.lineTo(cx + 150, cy + 14); c.stroke();
    c.font = '600 34px Pretendard, sans-serif'; c.fillText('tanh', cx + 190, cy + 12);
    c.font = '600 30px Pretendard, sans-serif'; c.fillText('z = Σ wᵢxᵢ + b', 420, 440); c.fillText('a = tanh(z)', 720, 440);
    c.strokeStyle = 'rgba(255,200,220,0.7)'; c.beginPath(); c.moveTo(30, 488); c.bezierCurveTo(300, 470, 700, 500, 990, 480); c.stroke();
  });
  g.add(box(4.2, 2.2, 0.08, WOOD_D, 0, 0, -0.03));
  const b = new THREE.Mesh(new THREE.PlaneGeometry(3.95, 1.95), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 })); b.position.z = 0.015; g.add(b);
  g.add(box(4.0, 0.06, 0.16, WOOD_D, 0, -1.08, 0.06));
  for (let i = 0; i < 3; i++) g.add(box(0.07, 0.025, 0.025, std(['#fff', '#ffd0dc', '#cfe6ff'][i]), -1.2 + i * 0.15, -1.04, 0.08));
  return g;
}
function windowFrame() {
  const g = new THREE.Group(), fm = std('#f4efe6');
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#d9ecff').multiplyScalar(1.15), toneMapped: false, transparent: true, opacity: 0.85 }));
  g.add(pane, box(1.62, 0.07, 0.07, fm, 0, 1.12, 0), box(1.62, 0.07, 0.07, fm, 0, -1.12, 0), box(0.07, 2.3, 0.07, fm, -0.78, 0, 0), box(0.07, 2.3, 0.07, fm, 0.78, 0, 0), box(0.05, 2.2, 0.05, fm, 0, 0, 0.01), box(1.5, 0.05, 0.05, fm, 0, 0.2, 0.01));
  return g;
}
function tree(r, sakura) {
  const g = new THREE.Group();
  const h = 2.2 + r() * 1.6;
  const trunk = cyl(0.09, 0.16, h, std('#6b4a35', { roughness: 0.9 }), 0, h / 2, 0, 7); trunk.rotation.z = (r() - 0.5) * 0.12; g.add(trunk);
  const col = sakura ? ['#ffc6d9', '#ffb3cc', '#ffd9e6'] : ['#7fc48a', '#9bd49a', '#6fb07c'];
  for (let i = 0; i < 5; i++) {
    const s = 0.7 + r() * 0.6;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), std(col[i % 3], { roughness: 0.85, flatShading: true, emissive: new THREE.Color(col[i % 3]), emissiveIntensity: 0.12 }));
    m.position.set((r() - 0.5) * 1.3, h + (r() - 0.2) * 0.8, (r() - 0.5) * 1.3); g.add(m);
  }
  return g;
}
function bench() {
  const g = new THREE.Group(), w = std('#b97a4a', { roughness: 0.7 }), iron = std('#3a3440', { metalness: 0.6, roughness: 0.4 });
  for (let i = 0; i < 3; i++) g.add(box(1.6, 0.04, 0.11, w, 0, 0.45, -0.14 + i * 0.13));
  for (let i = 0; i < 2; i++) { const b = box(1.6, 0.1, 0.03, w, 0, 0.7 + i * 0.14, -0.24); b.rotation.x = -0.15; g.add(b); }
  for (const x of [-0.7, 0.7]) { g.add(box(0.05, 0.45, 0.05, iron, x, 0.225, 0.12), box(0.05, 0.9, 0.05, iron, x, 0.45, -0.22), box(0.05, 0.05, 0.42, iron, x, 0.6, -0.03)); }
  return g;
}
function lamp() {
  const g = new THREE.Group(), iron = std('#2f2a38', { metalness: 0.6, roughness: 0.4 });
  g.add(cyl(0.04, 0.06, 2.6, iron, 0, 1.3, 0, 8));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 10), glow('#ffe2a8', 1.8)); head.position.y = 2.7; g.add(head);
  return g;
}
function labTable(r) {
  const g = new THREE.Group();
  g.add(box(1.8, 0.06, 0.75, std('#eef2f8', { roughness: 0.3 }), 0, 0.88, 0), box(1.7, 0.5, 0.65, std('#3b4660', { metalness: 0.3, roughness: 0.5 }), 0, 0.55, 0));
  for (const [x, z] of [[-0.82, -0.3], [0.82, -0.3], [-0.82, 0.3], [0.82, 0.3]]) g.add(cyl(0.025, 0.025, 0.3, METAL, x, 0.15, z, 8));
  const liquids = ['#5fe3ff', '#ff5fa2', '#ffc864', '#a48bff'];
  for (let i = 0; i < 4; i++) {
    const x = -0.6 + i * 0.4 + (r() - 0.5) * 0.1, hgt = 0.16 + r() * 0.12;
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, hgt, 16, 1, true), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.25, roughness: 0.05, transmission: 0, side: THREE.DoubleSide, depthWrite: false }));
    glass.position.set(x, 0.91 + hgt / 2, (r() - 0.5) * 0.3);
    const liq = cyl(0.052, 0.052, hgt * 0.55, glow(liquids[i], 1.2), x, 0.91 + hgt * 0.28, glass.position.z, 12);
    g.add(glass, liq);
  }
  const flask = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), glow('#5fe3ff', 1.0)); flask.position.set(0.7, 1.02, 0.15); g.add(flask, cyl(0.025, 0.03, 0.14, std('#ffffff', { transparent: true, opacity: 0.4 }), 0.7, 1.16, 0.15, 8));
  return g;
}
function netModel() { // small 3-4-1 network sculpture (ball and stick)
  const g = new THREE.Group(), cols = ['#5fe3ff', '#ff5fa2', '#ffc864'];
  const layers = [3, 4, 1], pts = [];
  layers.forEach((n, li) => { const row = []; for (let i = 0; i < n; i++) { const p = V((li - 1) * 0.35, (i - (n - 1) / 2) * 0.2, 0); const s = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), glow(cols[li], 1.4)); s.position.copy(p); g.add(s); row.push(p); } pts.push(row); });
  const seg = []; for (let li = 0; li < 2; li++) for (const a of pts[li]) for (const b of pts[li + 1]) seg.push(a, b);
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg), new THREE.LineBasicMaterial({ color: '#bfe9ff', transparent: true, opacity: 0.6 })));
  return g;
}
function pillar(col, h = 5) {
  const g = new THREE.Group();
  g.add(cyl(0.22, 0.26, h, std('#1a1830', { metalness: 0.6, roughness: 0.35 }), 0, h / 2, 0, 20));
  const bands = [];
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.022, 6, 32), glow(col, 1.8)); b.rotation.x = Math.PI / 2; b.position.y = 0.6 + i * (h - 1) / 3; g.add(b); bands.push(b); }
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 10), glow(col, 2.2)); cap.position.y = h + 0.12; g.add(cap);
  g.userData.bands = bands; return g;
}
function arch(col, R = 4.2, tube = 0.06) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TorusGeometry(R, tube, 8, 64, Math.PI), glow(col, 1.7)));
  g.add(new THREE.Mesh(new THREE.TorusGeometry(R + 0.22, tube * 0.45, 6, 64, Math.PI), glow(col, 0.9)));
  return g;
}
function frame(w, h, col, k = 1.6, t = 0.04) {
  const g = new THREE.Group(), m = col.startsWith('#') && k > 0 ? glow(col, k) : std(col);
  g.add(box(w, t, t, m, 0, h / 2, 0), box(w, t, t, m, 0, -h / 2, 0), box(t, h, t, m, -w / 2, 0, 0), box(t, h, t, m, w / 2, 0, 0));
  return g;
}
function steps(col, edge, n = 3, w = 7, d = 0.9, hh = 0.22) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    g.add(box(w - i * 0.8, hh, d, std(col, { metalness: 0.4, roughness: 0.25 }), 0, hh * (i + 0.5), -i * d));
    g.add(box(w - i * 0.8, 0.025, 0.025, glow(edge, 1.6), 0, hh * (i + 1), -i * d + d / 2));
  }
  return g;
}
function bloomFlower(petal, center, s = 1) { // giant stylized flower on a stem
  const g = new THREE.Group();
  g.add(cyl(0.04 * s, 0.05 * s, 0.95 * s, std('#7cc28c'), 0, 0.475 * s, 0, 8));
  const head = new THREE.Group(); head.position.y = 1.0 * s; head.rotation.x = -0.6;
  for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.36 * s, 12, 8), std(petal, { roughness: 0.6, emissive: new THREE.Color(petal), emissiveIntensity: 0.15 })); p.scale.set(1, 0.25, 0.55); const a = (i / 6) * TAU; p.position.set(Math.cos(a) * 0.33 * s, 0, Math.sin(a) * 0.33 * s); p.rotation.y = -a; head.add(p); }
  const c = new THREE.Mesh(new THREE.SphereGeometry(0.13 * s, 12, 8), std(center, { emissive: new THREE.Color(center), emissiveIntensity: 0.3 })); c.scale.y = 0.6; head.add(c);
  g.add(head); return g;
}

// instanced grass: thin bent blades swaying in a vertex shader
function grass(n, radius, clear, seed, ground, colA = '#4f9a52', colB = '#c9e88a') {
  const r = rng(seed);
  const blade = new THREE.PlaneGeometry(0.035, 0.2, 1, 3); blade.translate(0, 0.1, 0);
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { time: { value: 0 }, colA: { value: new THREE.Color(colA) }, colB: { value: new THREE.Color(colB) }, light: { value: 1 } },
    vertexShader: `uniform float time; varying float vH; varying float vR;
      void main(){ vec4 w = instanceMatrix * vec4(position, 1.0); float h = position.y / 0.2; vH = h;
        vR = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9, 78.2))) * 43758.5);
        w.x += sin(time * 1.3 + instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.4) * 0.05 * h * h;
        w.z += cos(time * 1.1 + instanceMatrix[3].z * 0.6) * 0.035 * h * h;
        w.x -= position.x * h * 0.7; // taper
        gl_Position = projectionMatrix * modelViewMatrix * w; }`,
    fragmentShader: `uniform vec3 colA, colB; uniform float light; varying float vH; varying float vR;
      void main(){ vec3 c = mix(colA * (0.75 + 0.3 * vR), colB, vH * vH); gl_FragColor = vec4(c * light, 1.0); }`,
  });
  const m = new THREE.InstancedMesh(blade, mat, n);
  const o = new THREE.Object3D();
  let k = 0;
  for (let i = 0; i < n * 3 && k < n; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * radius;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (clear && clear(x, z)) continue;
    o.position.set(x, ground ? ground(x, z) : 0, z); o.rotation.set((r() - 0.5) * 0.5, r() * TAU, (r() - 0.5) * 0.5); o.scale.setScalar(0.5 + r() * 0.7); o.updateMatrix();
    m.setMatrixAt(k++, o.matrix);
  }
  m.count = k; m.frustumCulled = false; m.userData.grass = true;
  return m;
}
function flowers(n, radius, seed, ground, cols, clear, size = 1) {
  const r = rng(seed);
  const head = new THREE.IcosahedronGeometry(0.05 * size, 0); head.scale(1, 0.55, 1);
  const m = new THREE.InstancedMesh(head, new THREE.MeshStandardMaterial({ roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.08 }), n);
  const o = new THREE.Object3D(), c = new THREE.Color();
  const list = [];
  for (let i = 0; i < n * 3 && list.length < n; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * radius, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (clear && clear(x, z)) continue;
    list.push({ x, z, d: d + r() * 1.5, y: (ground ? ground(x, z) : 0) + 0.18 + r() * 0.14, ry: r() * TAU, s: 0.7 + r() * 0.8, col: cols[Math.floor(r() * cols.length)] });
  }
  list.sort((a, b) => a.d - b.d); // instance order = distance from the centre (blooming spreads outward)
  list.forEach((f, k) => { o.position.set(f.x, f.y, f.z); o.rotation.set(0, f.ry, 0); o.scale.setScalar(f.s); o.updateMatrix(); m.setMatrixAt(k, o.matrix); m.setColorAt(k, c.set(f.col)); });
  m.count = list.length; m.frustumCulled = false; m.userData.bloom = true; m.userData.total = list.length;
  return m;
}

// Instanced blossom sprays along the sides of the path and the overhead boughs.
function orchard() {
  const random = rng(319), group = new THREE.Group();
  const petal = new THREE.SphereGeometry(1, 7, 5);
  const petals = new THREE.InstancedMesh(petal, std('#ffffff', {roughness:.85}), 30000);
  const leaf = new THREE.Object3D(), color = new THREE.Color();
  const bark = std('#725448'), stem = std('#779a69');
  let count=0;
  function scatter(x,y,z,radius,amount,palette) {
    for(let i=0;i<amount;i++){
      const theta=random()*TAU, d=Math.sqrt(random())*radius;
      leaf.position.set(x+d*Math.cos(theta),y+(random()-.5)*radius,z+d*Math.sin(theta));
      leaf.rotation.set(random()-.5,random()*TAU,random()-.5);
      leaf.scale.set(.15,.038,.075).multiplyScalar(.4+random()*.74);
      leaf.updateMatrix();petals.setMatrixAt(count,leaf.matrix);
      petals.setColorAt(count++,color.set(palette[Math.floor(random()*palette.length)]));
    }
  }
  const petalColors=['#f596a7','#ffbec4','#ffede4','#ffd2dc','#fff8db'];
  for(const sign of [-1,1]){
    for(let i=0;i<5;i++){
      const z=1.1-3.8*i,x=sign*(3.8+random());
      const trunk = [V(x,0,z),V(x-sign*.25,1.7,z+.15),V(x-sign*.73,2.75,z)];
      group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trunk),10,.135,8),bark));
      for(let k=0;k<5;k++){
        const tip=V(x-sign*(1.4+random()*2),2.7+random()*1.6,z+random()*3-1.5);
        const points=[trunk[1],trunk[2],tip];
        group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),10,.05,6),bark));
        scatter(tip.x,tip.y,tip.z,1.26,426,petalColors);
      }
    }
    for(let i=0;i<80;i++){
      const z=1.3-i*.17, x=sign*(1.45+random()*.55), y=.32+random()*.46;
      group.add(cyl(.008,.012,y,stem,x,y/2,z,5));
      scatter(x,y*.57,z,.22,11,['#73a765','#617c5a','#aabe64']);
      scatter(x,y,z,.12,12,petalColors);
    }
  }
  petals.count=count;petals.frustumCulled=false;group.add(petals);
  return group;
}

export class Props {
  constructor(scene, opts = {}) {
    this.scene = scene; this.sets = {}; this.anim = []; this.small = [];
    this.ground = opts.valleyGround; this.board = opts.board;
    this.build();
    for (const g of Object.values(this.sets)) { g.visible = false; scene.add(g); }
  }
  _float(obj, base, amp, f, ph, spin = 0.2) {
    this.small.push(obj);
    this.anim.push((t) => { obj.position.set(base.x + Math.sin(t * f + ph) * amp * 0.4, base.y + Math.sin(t * f * 1.3 + ph) * amp, base.z + Math.cos(t * f * 0.8 + ph) * amp * 0.4); obj.rotation.set(Math.sin(t * 0.3 + ph) * 0.4, t * spin + ph, Math.cos(t * 0.27 + ph) * 0.3); });
  }
  build() {
    const r = rng(4242);
    // ---------- classroom ----------
    {
      const g = (this.sets.classroom = new THREE.Group());
      const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64), std('#d9b58a', { roughness: 0.5 }));
      floor.rotation.x = -Math.PI / 2; floor.position.y = 0.004; g.add(floor);
      const rug = new THREE.Mesh(new THREE.CircleGeometry(2.4, 48), std('#f3d7d9', { roughness: 0.9 })); rug.rotation.x = -Math.PI / 2; rug.position.y = 0.008; g.add(rug);
      const cb = chalkboard(this.board); cb.position.set(0, 1.85, -3.4); g.add(cb);
      // desks in two short rows on both sides (the centre stays clear for the performers)
      for (const sx of [-1, 1]) for (let row = 0; row < 2; row++) {
        const d = desk(); d.position.set(sx * (2.5 + row * 0.25), 0, -0.6 + row * 1.6); d.rotation.y = sx * 0.25; g.add(d);
        const ch = chair(); ch.position.set(sx * (2.5 + row * 0.25), 0, 0.0 + row * 1.6); ch.rotation.y = Math.PI + sx * 0.25; g.add(ch);
        const bs = bookStack(r, 2 + Math.floor(r() * 3)); bs.position.set(sx * (2.5 + row * 0.25) - 0.3 * sx, 0.765, -0.6 + row * 1.6); g.add(bs);
        const nb = notebook(r); nb.position.set(sx * (2.5 + row * 0.25) + 0.15 * sx, 0.77, -0.55 + row * 1.6); nb.rotation.y = (r() - 0.5) * 0.6; g.add(nb);
      }
      const tdesk = desk(); tdesk.scale.set(1.3, 1, 1.1); tdesk.position.set(-1.9, 0, -2.4); g.add(tdesk);
      const st = bookStack(r, 5); st.position.set(-2.2, 0.765, -2.4); g.add(st);
      const shelf = new THREE.Group(); shelf.add(box(1.6, 1.8, 0.35, WOOD_D, 0, 0.9, 0));
      for (let i = 0; i < 3; i++) for (let j = 0; j < 7; j++) shelf.add(box(0.12 + r() * 0.04, 0.4, 0.26, std(BOOK_COLS[(i * 7 + j) % 7]), -0.62 + j * 0.2, 0.32 + i * 0.55, 0.05));
      shelf.position.set(3.3, 0, -2.8); shelf.rotation.y = -0.5; g.add(shelf);
      for (const [x, z, ry] of [[-4.6, -2.2, 0.7], [4.9, -0.6, -1.1], [-5.2, 1.2, 1.2]]) { const w = windowFrame(); w.position.set(x, 2.1, z); w.rotation.y = ry; g.add(w); }
      // floating study tools (slow bob/turn), above head height or at the sides
      for (let i = 0; i < 9; i++) {
        const kind = i % 3, o = kind === 0 ? pencil(['#f6c445', '#7fb7ff', '#ff8fb1'][i % 3]) : kind === 1 ? bookStack(r, 1) : notebook(r);
        o.scale.setScalar(kind === 0 ? 2.2 : 1.3);
        const a = -Math.PI * 0.9 + (i / 8) * Math.PI * 0.8, d = 3.0 + r() * 2.2;
        this._float(o, V(Math.cos(a) * d, 2.3 + r() * 1.6, Math.sin(a) * d * 0.7 - 0.8), 0.12, 0.5 + r() * 0.4, r() * TAU, (r() - 0.5) * 0.6);
        g.add(o);
      }
    }
    // ---------- lab (rap) ----------
    {
      const g = (this.sets.lab = new THREE.Group());
      for (const [x, z, ry] of [[-4.4, -3.4, 0.45], [4.2, -3.0, -0.5], [-5.0, 1.6, 1.25]]) { const t = labTable(r); t.position.set(x, 0, z); t.rotation.y = ry; g.add(t); }
      const pills = [];
      for (const [x, z, c] of [[-5.5, -4.5, '#5fe3ff'], [5.5, -4.5, '#9b85ff'], [-7.5, 0.5, '#5fe3ff'], [7.5, 0.5, '#9b85ff'], [0, -7.2, '#5fe3ff']]) { const p = pillar(c, 5.5); p.position.set(x, 0, z); g.add(p); pills.push(p); }
      this.labPillars = pills;
      const nm = netModel(); nm.scale.setScalar(1.8); g.add(nm); this.anim.push((t) => { nm.position.set(3.0, 2.6 + Math.sin(t * 0.8) * 0.08, -2.6); nm.rotation.y = t * 0.4; }); this.small.push(nm);
      for (let i = 0; i < 6; i++) { // floating tools: rings, gear-like tori, tiny cubes
        const o = i % 2 ? new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 6), std('#c9d3e6', { metalness: 0.8, roughness: 0.25 })) : new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), glow(['#5fe3ff', '#ff5fa2', '#ffc864'][i % 3], 1.2));
        const a = Math.PI * (1.1 + i * 0.16), d = 3.6 + r() * 1.5;
        this._float(o, V(Math.cos(a) * d, 2.5 + r() * 1.2, Math.sin(a) * d), 0.15, 0.6 + r() * 0.5, r() * TAU, 0.8);
        g.add(o);
      }
    }
    // ---------- garden (outro) ----------
    {
      const g = (this.sets.garden = new THREE.Group());
      const lawn = new THREE.Mesh(new THREE.CircleGeometry(40, 64), std('#6fae5f', { roughness: 0.95 })); lawn.rotation.x = -Math.PI / 2; lawn.position.y = 0.003; g.add(lawn);
      const path = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 30), std('#e8d6b4', { roughness: 0.95 })); path.rotation.x = -Math.PI / 2; path.position.set(0, 0.006, -6); g.add(path);
      this.gardenGrass = grass(26000, 18, (x, z) => Math.abs(x) < 1.5 && z < 8, 77);
      g.add(this.gardenGrass);
      if (this.board === "memory") g.add(orchard());
      g.add(flowers(2200, 20, 78, null, ['#ffffff', '#ffd1e3', '#ffe680', '#c9b6ff', '#ff9fbf'], (x, z) => Math.hypot(x, z) < 3.2 || (Math.abs(x) < 1.5 && z < 8)));
      for (let i = 0; i < 16; i++) {
        const a = -Math.PI * 0.95 + (i / 15) * Math.PI * 0.9 + (r() - 0.5) * 0.15, d = 9 + r() * 12;
        const tr = tree(r, i % 3 !== 1); tr.position.set(Math.cos(a) * d, 0, Math.sin(a) * d * 0.9 - 2); tr.scale.setScalar(1 + r() * 0.5); if (this.board !== "memory") g.add(tr);
      }
      for (const [x, z, a] of [[-4.2, -3.2, 0.5], [4.6, -2.6, -0.6]]) { const b = bench(); b.position.set(x, 0, z); b.rotation.y = a; g.add(b); }
      for (const [x, z] of [[-2.2, -7], [2.2, -7], [-2.2, -12], [2.2, -12], [-6.5, 1], [6.5, 1]]) { const l = lamp(); l.position.set(x, 0, z); g.add(l); }
      const fb = bookStack(r, 3); fb.position.set(-4.2, 0.47, -3.2); g.add(fb);
    }
    // ---------- stage (chorus spectacle on the neon network) ----------
    {
      const g = (this.sets.stage = new THREE.Group());
      const s = steps('#15122a', '#ff4f9a', 3, 9, 1.0, 0.24); s.position.set(0, 0, -3.2); g.add(s);
      this.arches = [];
      for (const [z, c] of [[-7.0, '#ff4f9a'], [-12.0, '#5fe3ff']]) { const a = arch(c, 6.2, 0.04); a.position.set(0, 0, z); g.add(a); this.arches.push(a); }
      this.stagePillars = [];
      for (const [x, z, c] of [[-5.8, 0.8, '#ff4f9a'], [5.8, 0.8, '#5fe3ff'], [-6.4, -4.6, '#5fe3ff'], [6.4, -4.6, '#ff4f9a']]) { const p = pillar(c, 6); p.position.set(x, 0, z); g.add(p); this.stagePillars.push(p); }
      for (let i = 0; i < 6; i++) {
        const f = frame(1.4 + r() * 0.8, 0.9 + r() * 0.6, ['#ff4f9a', '#5fe3ff', '#ffc864'][i % 3], 1.5, 0.035);
        const a = Math.PI * (1.08 + i * 0.17);
        this._float(f, V(Math.cos(a) * 7.5, 4.6 + r() * 2.2, Math.sin(a) * 6 - 2), 0.25, 0.25 + r() * 0.2, r() * TAU, 0.15);
        g.add(f);
      }
    }
    // ---------- pink candy room ----------
    {
      const g = (this.sets.pink = new THREE.Group());
      for (const [x, z, s, p, c] of [[-4.2, -2.8, 1.6, '#ff8fbf', '#ffe680'], [-5.6, 0.6, 1.2, '#ffffff', '#ffb3cc'], [4.4, -3.0, 1.8, '#ffd1e3', '#ff7ab8'], [5.6, 0.2, 1.1, '#ff7ab8', '#fff2a8'], [-2.8, -5.2, 1.3, '#c9b6ff', '#fff'], [2.6, -5.6, 1.4, '#fff', '#ff8fbf']]) { const b = bloomFlower(p, c, s); b.position.set(x, 0, z); b.rotation.y = -Math.atan2(x, z + 3) + Math.PI; g.add(b); }
      for (let i = 0; i < 5; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7 + r() * 0.5, 0.045, 10, 48), std('#ffffff', { emissive: '#ffc6de', emissiveIntensity: 0.6 }));
        const a = Math.PI * (1.1 + i * 0.2);
        this._float(ring, V(Math.cos(a) * 6, 3.6 + r() * 2.0, Math.sin(a) * 5 - 1.5), 0.2, 0.35, r() * TAU, 0.1);
        g.add(ring);
      }
      const pa = new THREE.Group();
      for (let i = 0; i < 26; i++) { const a = (i / 25) * Math.PI; const b = bloomFlower(['#ff8fbf', '#ffffff', '#ffd1e3'][i % 3], '#ffe680', 0.3); b.rotation.z = a - Math.PI / 2; b.position.set(Math.cos(a) * 4.6, Math.sin(a) * 4.6, 0); pa.add(b); }
      pa.position.set(0, 0, -4.6); g.add(pa);
    }
    // ---------- white studio ----------
    {
      const g = (this.sets.white = new THREE.Group());
      const s = steps('#ffffff', '#ffd6ea', 3, 8, 0.9, 0.2); s.position.set(0, 0, -3.6); g.add(s);
      for (let i = 0; i < 7; i++) { // suspended frames: "memories" hanging on thin wires
        const w = 0.8 + r() * 0.7, h = 0.6 + r() * 0.6;
        const f = frame(w, h, '#e9e4ef', 0, 0.05);
        const card = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.86, h * 0.86), new THREE.MeshBasicMaterial({ color: new THREE.Color(['#ffe3ef', '#e3f3ff', '#fff4d8'][i % 3]), toneMapped: false })); f.add(card);
        const wire = box(0.006, 3, 0.006, std('#cfc8d8'), 0, h / 2 + 1.5, 0); f.add(wire);
        const a = Math.PI * (1.12 + i * 0.13), d = 5.2 + r() * 1.6;
        f.position.set(Math.cos(a) * d, 2.4 + r() * 1.0, Math.sin(a) * d * 0.8 - 1); f.rotation.y = -a - Math.PI / 2;
        const base = f.position.clone(), ph = r() * TAU; this.anim.push((t) => { f.rotation.z = Math.sin(t * 0.6 + ph) * 0.03; f.position.y = base.y + Math.sin(t * 0.5 + ph) * 0.03; });
        g.add(f);
      }
      for (const x of [-4.8, 4.8]) { const pl = cyl(0.5, 0.5, 0.9, std('#ffffff', { roughness: 0.3 }), x, 0.45, -1.4, 32); g.add(pl); }
    }
    if (this.board === 'attention') buildAttnSets(this, r);
    // ---------- valley dressing (flowers bloom around the minimum during the bridge) ----------
    if (this.ground) {
      const g = (this.sets.valley = new THREE.Group());
      const c0 = this.ground.center; // world [x, z] of the minimum
      const gr = (x, z) => this.ground.h(x + c0[0], z + c0[1]);
      const fl = flowers(1400, 7, 91, gr, ['#ffffff', '#ffd1e3', '#ffe680', '#ffc2a8', '#d9c9ff'], (x, z) => Math.hypot(x, z) < 1.2, 0.8);
      fl.position.set(c0[0], 0, c0[1]); g.add(fl); this.valleyFlowers = fl;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU + r() * 0.3, d = 16 + r() * 8, x = Math.cos(a) * d, z = Math.sin(a) * d;
        const tr = tree(r, i % 2 === 0); tr.position.set(c0[0] + x, gr(x, z) - 0.2, c0[1] + z); tr.scale.setScalar(1.3 + r() * 0.6); g.add(tr);
      }
      const b = bench(); { const x = 7.5, z = -6.5; b.position.set(c0[0] + x, gr(x, z), c0[1] + z); b.rotation.y = Math.atan2(-x, -z); } g.add(b);
    }
  }

  // name: active set; anchor: [x, z, yaw] world placement of the set; bloom: 0..1 (valley flowers)
  update(t, name, anchor, camera, o = {}) {
    for (const [k, g] of Object.entries(this.sets)) g.visible = k === name;
    const g = this.sets[name];
    if (!g) return;
    if (name !== 'valley' && anchor) { g.position.set(anchor[0], 0, anchor[1]); g.rotation.y = anchor[2] || 0; }
    for (const f of this.anim) f(t);
    updateAttnSets(this, name, t, o);
    if (this.gardenGrass) this.gardenGrass.material.uniforms.time.value = t;
    if (this.valleyGrass) this.valleyGrass.material.uniforms.time.value = t;
    if (name === 'valley' && this.valleyFlowers) { const f = this.valleyFlowers; f.count = Math.round(f.userData.total * Math.max(0, Math.min(1, o.bloom ?? 1))); f.visible = f.count > 0; }
    const pulse = o.bp || 0;
    for (const p of [...(this.labPillars || []), ...(this.stagePillars || [])]) p.userData.bands.forEach((b, i) => { b.scale.setScalar(1 + 0.25 * pulse * ((i + Math.floor(t * 2)) % 2)); });
    if (this.arches) this.arches.forEach((a, i) => { const k = 0.35 + 0.35 * (o.archAmt ?? 1) + 0.3 * pulse * (i === 0 ? 1 : 0.4); a.children[0].material.color.copy(a.userData.c0 || (a.userData.c0 = a.children[0].material.color.clone())).multiplyScalar(k); });
    // never let a prop sit in front of the lens
    if (camera) {
      g.updateMatrixWorld(true);
      const wp = V();
      g.traverse((m) => {
        if (m === g || m.parent !== g) return;
        m.getWorldPosition(wp);
        m.visible = m.userData.grass || m.userData.bloom || m.geometry?.type === 'CircleGeometry' || m.geometry?.type === 'PlaneGeometry' ? true : wp.distanceTo(camera.position) > 1.3;
      });
    }
  }
}

export { canvasTex, box, cyl, std, glow, steps, pillar, frame, bookStack, V, TAU };
