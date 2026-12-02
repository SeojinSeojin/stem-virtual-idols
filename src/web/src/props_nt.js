// Next Token: "The Library of Unwritten Words" (docs/NEXTTOKEN_DIRECTION.md). Sets exist only in this song.
//   nt_room    : midnight reading room (dark shelves, arched moon window, shelf lamps that ignite in order)
//   nt_archive : the grand archive (pretraining): a vertical ring of shelves rising out of sight, balconies,
//                floating open books, spiralling streams of words, an oculus of light
//   nt_class   : moonlit classroom (fine-tuning): plank floor, tall night windows, card racks, floating pens
//   nt_hall    : hall of two answers (RLHF): silver floor, columns, the preference balance, the floor flow path
//                preferences -> reward model -> policy (lights up by event `flow`)
//   nt_maze    : labyrinth of paths (reasoning): shelf walls + floor light paths from the storyboard layout;
//                paths grow / turn red / gold by event `path`; the walls unfold outward by event `unfold`
//   nt_city    : city of words (final hook): letter-block towers, typography stage with three lettered steps
//                (PRETRAIN / FINE-TUNE / RLHF, climbable: ground), rising word lanterns, constellation sentences,
//                letter bursts (event `burst`)
// Clear dance area around the anchor: |x| < 2.2, -1.2 < z < 2.5 (steps and fixtures are placed by the storyboard).
import * as THREE from 'three';
import { canvasTex, box, cyl, std, glow, V, TAU } from './props.js';
import { WordField, textTex, glowTex, SWCOL } from './songworld.js';
import { rng } from './nn.js';

const place = (o, p) => { o.position.copy(p); return o; };
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const FONT = "Pretendard, 'Noto Sans CJK KR', 'DejaVu Sans', sans-serif";
const VOCAB = ['the', 'next', 'token', 'word', 'library', 'remembers', 'every', 'light', 'story', 'reads', 'learns', 'answer', 'question', 'think', 'step', 'reason', 'world', 'page', 'line', 'and', 'beyond', 'we', 'write', 'night', 'moon', 'book', 'sky', 'dream', 'why', 'because', 'so', 'then', '다음', '토큰', '단어', '생각', '문장', '세상', '글', '빛', 'is', 'of', 'a', 'to', 'in', 'you', 'me', 'together'];
const BOOKC = ['#6a2438', '#24406a', '#8a6a2a', '#2f5a48', '#4d3a78', '#7a3a2a', '#1f2a44', '#b89a6a', '#3a4d7a'];

function floorDisc(r, mat, y = 0.004) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 72), mat); m.rotation.x = -Math.PI / 2; m.position.y = y; return m; }
function halo(color, s, op = 0.6) { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); h.scale.setScalar(s); return h; }
function shaft(rTop, rBot, h, color, amt = 0.05) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 32, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    uniforms: { col: { value: new THREE.Color(color) }, amt: { value: amt } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'varying vec2 vUv; uniform vec3 col; uniform float amt; void main(){ float a = pow(clamp(vUv.y, 0.0, 1.0), 1.6) * amt; gl_FragColor = vec4(col*a, 1.0);}' }));
  return m;
}

// shelf unit with instanced books; returns { group, books:[...] } (books are collected into one InstancedMesh per set)
function shelfUnit(r, w, h, nShelf, wood, books, dark = 1) {
  const unit = new THREE.Group();
  unit.add(box(w, h, 0.42, wood, 0, h / 2, -0.12));
  for (let s = 0; s <= nShelf; s++) unit.add(box(w, 0.05, 0.44, wood, 0, 0.12 + s * (h - 0.2) / nShelf, 0.0));
  for (const x of [-w / 2, w / 2]) unit.add(box(0.06, h, 0.46, wood, x, h / 2, 0));
  for (let s = 0; s < nShelf; s++) {
    let x = -w / 2 + 0.06; const sh = (h - 0.2) / nShelf;
    while (x < w / 2 - 0.12) { const bw = 0.05 + r() * 0.05, bh = sh * (0.62 + r() * 0.3); books.push([unit, x + bw / 2, 0.15 + s * sh + bh / 2, 0.04, bw, bh, BOOKC[Math.floor(r() * BOOKC.length)], r() < 0.08 ? (r() - 0.5) * 0.4 : 0, dark]); x += bw + 0.006; }
  }
  return unit;
}
function bakeBooks(g, books) {
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std('#ffffff', { roughness: 0.75 }), books.length);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
  g.updateMatrixWorld(true);
  books.forEach(([unit, x, y, z, w, h, c, tilt, dark], i) => {
    unit.updateMatrixWorld(true);
    const wq = unit.getWorldQuaternion(new THREE.Quaternion());
    const p = V(x, y, z).applyMatrix4(unit.matrixWorld); e.set(0, 0, tilt); q.setFromEuler(e).premultiply(wq);
    const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(); p.applyMatrix4(inv);
    mtx.compose(p, q, V(w, h, 0.3)); inst.setMatrixAt(i, mtx); inst.setColorAt(i, col.set(c).multiplyScalar(dark));
  });
  inst.instanceMatrix.needsUpdate = true; g.add(inst); return inst;
}
function openBook(r) {
  const g = new THREE.Group();
  const cover = std(BOOKC[Math.floor(r() * BOOKC.length)], { roughness: 0.6 });
  const pageTex = textTex('ntpage', 256, 320, (c, w, h) => { c.fillStyle = '#f6eedb'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(60,50,40,0.55)'; for (let y = 30; y < h - 20; y += 18) { let x = 20; while (x < w - 30) { const lw = 10 + ((x * 7 + y * 13) % 40); c.fillRect(x, y, lw, 5); x += lw + 7; } } });
  const pm = new THREE.MeshStandardMaterial({ map: pageTex, roughness: 0.9, side: THREE.DoubleSide, emissive: '#ffcf8a', emissiveIntensity: 0.25, emissiveMap: pageTex });
  for (const s of [-1, 1]) {
    const half = new THREE.Group(); half.rotation.z = s * 0.35;
    half.add(box(0.36, 0.012, 0.46, cover, s * 0.18, -0.01, 0));
    const pg = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.44), pm); pg.rotation.x = -Math.PI / 2; pg.position.set(s * 0.18, 0.004, 0); half.add(pg);
    g.add(half);
  }
  const flip = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.44), pm); flip.rotation.x = -Math.PI / 2; flip.geometry.translate(0.17, 0, 0); g.add(flip); g.userData.flip = flip;
  g.add(place(halo('#ffcf8a', 1.0, 0.35), V(0, 0.05, 0)));
  return g;
}
function bigLabel(text, color, h = 0.5, px = 120) {
  const tmp = document.createElement('canvas').getContext('2d'); tmp.font = `800 ${px}px ${FONT}`;
  const W = Math.ceil(tmp.measureText(text).width + 60), H = Math.ceil(px * 1.5);
  const tex = textTex(`ntlab|${text}|${color}|${px}`, W, H, (g) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${px}px ${FONT}`; g.shadowColor = color; g.shadowBlur = 24; g.fillStyle = color; g.fillText(text, W / 2, H / 2); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillText(text, W / 2, H / 2); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(h * W / H, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
  return m;
}
// glyph-block towers: instanced boxes whose faces show letters (atlas) glowing silver / cyan / amber
function glyphTowers(r, n, rMin, rMax) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ가나다라마바사아자차카타파하글빛말'.split('');
  const cols = 8, rows = Math.ceil(chars.length / cols);
  const atlas = textTex('ntglyph', cols * 128, rows * 128, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, cols * 128, rows * 128); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 96px ${FONT}`; g.fillStyle = '#fff'; chars.forEach((c, i) => g.fillText(c, (i % cols) * 128 + 64, Math.floor(i / cols) * 128 + 70)); });
  const blocks = [];
  for (let k = 0; k < n; k++) {
    const a = r() * TAU, d = rMin + (rMax - rMin) * Math.sqrt(r()), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (z > -6 && Math.abs(x) < 9) continue; // keep the front open
    const hgt = Math.round(3 + r() * r() * 16), w = 1.1 + r() * 1.4;
    for (let j = 0; j < hgt; j++) blocks.push([x + (r() - 0.5) * 0.1, j * w * 0.92 + w * 0.46, z, w, Math.floor(r() * chars.length), r()]);
  }
  const geo = new THREE.InstancedBufferGeometry().copy(new THREE.BoxGeometry(1, 1, 1));
  const g2 = new Float32Array(blocks.length * 2);
  blocks.forEach((b, i) => { g2[i * 2] = b[4]; g2[i * 2 + 1] = b[5]; });
  geo.setAttribute('gl', new THREE.InstancedBufferAttribute(g2, 2));
  const mat = new THREE.ShaderMaterial({
    uniforms: { atlas: { value: atlas }, time: { value: 0 }, lit: { value: 0.3 }, fogC: { value: new THREE.Color('#0a0820') } },
    vertexShader: `attribute vec2 gl; varying vec2 vUv; varying float vG, vR, vDepth, vY; void main(){ vUv = uv; vG = gl.x; vR = gl.y; vec4 wp = instanceMatrix * vec4(position, 1.0); vY = wp.y; vec4 mv = modelViewMatrix * wp; vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D atlas; uniform float time, lit; uniform vec3 fogC; varying vec2 vUv; varying float vG, vR, vDepth, vY;
      void main(){ vec2 cell = vec2(mod(vG, ${cols}.0), floor(vG / ${cols}.0)); vec2 uv = (cell + vec2(vUv.x, 1.0 - vUv.y)) / vec2(${cols}.0, ${rows}.0); uv.y = 1.0 - uv.y;
        float g = texture2D(atlas, uv).r; vec3 base = vec3(0.05, 0.06, 0.14);
        vec3 c = vR < 0.45 ? vec3(0.75, 0.85, 1.0) : (vR < 0.8 ? vec3(0.4, 0.9, 1.0) : vec3(1.0, 0.75, 0.4));
        float on = step(fract(vR * 7.3 + floor(time * 0.25 + vR * 3.0) * 0.37), 0.15 + 0.8 * lit);
        float edge = max(step(0.94, max(abs(vUv.x - 0.5), abs(vUv.y - 0.5)) * 2.0), 0.0);
        vec3 col = base + c * (g * (0.25 + 1.6 * on * lit) + edge * 0.35 * lit);
        float f = 1.0 - exp(-vDepth * 0.012); gl_FragColor = vec4(mix(col, fogC, f * 0.85), 1.0); }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, blocks.length);
  const m = new THREE.Matrix4();
  blocks.forEach((b, i) => { m.compose(V(b[0], b[1], b[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (b[5] - 0.5) * 0.3, 0)), V(b[3], b[3] * 0.92, b[3])); mesh.setMatrixAt(i, m); });
  mesh.frustumCulled = false; return mesh;
}
// constellation sentence: dotted text plane in the sky
function constellation(text, w) {
  const W = 2048, H = 256;
  const tex = textTex(`ntcons|${text}`, W, H, (g) => {
    const t = document.createElement('canvas'); t.width = W; t.height = H; const c = t.getContext('2d');
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 170px ${FONT}`; c.fillText(text, W / 2, H / 2);
    const d = c.getImageData(0, 0, W, H).data; let s = 3;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const pts = [];
    for (let y = 4; y < H; y += 11) for (let x = 4; x < W; x += 11) if (d[(y * W + x) * 4] > 128 && r() < 0.55) pts.push([x + (r() - 0.5) * 4, y + (r() - 0.5) * 4]);
    g.strokeStyle = 'rgba(180,200,255,0.18)'; g.lineWidth = 1.5;
    for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 30) { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } }
    for (const [x, y] of pts) { const gr = g.createRadialGradient(x, y, 0, x, y, 7); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(160,190,255,0)'); g.fillStyle = gr; g.fillRect(x - 7, y - 7, 14, 14); }
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, w * H / W), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 }));
}
// letter burst (firework of words): instanced billboards flying out from a point
class WordBurst {
  constructor(n, color) {
    this.field = new WordField(VOCAB, n, { color, motion: 'rise', size: 0.9, seed: 31 });
    const m = this.field.mat;
    m.uniforms.p0 = { value: V() }; m.uniforms.age = { value: -1 };
    m.vertexShader = m.vertexShader.replace('uniform float time,', 'uniform vec3 p0; uniform float age; uniform float time,')
      .replace(/vec3 c; float a = 1.0;[\s\S]*?vA = a;/, `float th = seed.x * 6.2832, ph = acos(2.0 * seed.y - 1.0); vec3 dir = vec3(sin(ph) * cos(th), cos(ph), sin(ph) * sin(th));
          float sp = 9.0 * (0.6 + 0.4 * seed.z); vec3 c = p0 + dir * sp * (1.0 - exp(-age * 1.6)) / 1.6 - vec3(0.0, 0.9 * age * age, 0.0);
          float a = age < 0.0 ? 0.0 : (1.0 - smoothstep(1.2, 2.6 + seed.w, age)); vA = a;`);
    this.mesh = this.field.mesh;
  }
}

export function buildNT(W) {
  const r = rng(4242);
  const S = W.sets;
  // env layers (env.js) and bloom thresholds per set
  Object.assign(W.envMap, { nt_room: 'black', nt_archive: 'library', nt_class: 'classroom', nt_hall: 'prism', nt_maze: 'library', nt_city: 'prism' });
  Object.assign(W.bloomMap, { nt_room: 0.95, nt_archive: 1.05, nt_class: 1.2, nt_hall: 1.1, nt_maze: 1.0, nt_city: 1.05 });
  const WOOD = std('#3a2418', { roughness: 0.62 }), WOODD = std('#1d120c', { roughness: 0.7 }), BRASS = std('#c99a4a', { metalness: 0.75, roughness: 0.32 });
  const lampMat = () => new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc36a').multiplyScalar(0.12), toneMapped: false });

  // ================= nt_room =================
  {
    const g = (S.nt_room = new THREE.Group());
    g.add(floorDisc(14, std('#24170f', { roughness: 0.55 })));
    const books = [], lamps = [];
    for (let u = 0; u < 9; u++) {
      const a = -Math.PI * 0.86 + (u / 8) * Math.PI * 0.72, R = 6.2;
      const unit = shelfUnit(r, 1.7, 4.2, 6, WOODD, books, 0.55);
      unit.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); unit.rotation.y = -a - Math.PI / 2; g.add(unit);
      for (let k = 0; k < 2; k++) { // brass reading lamps on the shelf top + a hanging bulb
        const lm = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), lampMat()); lm.position.set((k - 0.5) * 0.9, 4.35, 0.1); unit.add(lm);
        const h = halo('#ffc36a', 1.5, 0); h.position.copy(lm.position); unit.add(h);
        lamps.push({ m: lm, h, ord: u + k * 0.5 });
      }
    }
    bakeBooks(g, books);
    // arched moon window (left back) and its beam
    const win = new THREE.Group();
    const wtex = canvasTex(512, 900, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0a1440'); gr.addColorStop(1, '#2a3f8a'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + 0.7 * ((i * 37) % 10) / 10})`; c.fillRect((i * 173) % w, (i * 97) % (h * 0.7), 2, 2); }
      const mg = c.createRadialGradient(w * 0.62, h * 0.25, 0, w * 0.62, h * 0.25, 120); mg.addColorStop(0, 'rgba(255,250,235,1)'); mg.addColorStop(0.35, 'rgba(240,240,255,0.95)'); mg.addColorStop(0.42, 'rgba(160,190,255,0.25)'); mg.addColorStop(1, 'rgba(120,150,255,0)'); c.fillStyle = mg; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#140c08'; c.lineWidth = 16; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.moveTo(0, h * 0.45); c.lineTo(w, h * 0.45); c.moveTo(0, h * 0.75); c.lineTo(w, h * 0.75); c.stroke();
    });
    const shape = new THREE.Shape(); shape.moveTo(-1.1, 0); shape.lineTo(1.1, 0); shape.lineTo(1.1, 2.9); shape.absarc(0, 2.9, 1.1, 0, Math.PI, false); shape.lineTo(-1.1, 0);
    const pg = new THREE.ShapeGeometry(shape, 24); const pos = pg.attributes.position, uv = pg.attributes.uv; for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + 1.1) / 2.2, pos.getY(i) / 4.0);
    win.add(new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: wtex, toneMapped: false })));
    const frameM = new THREE.Mesh(new THREE.ShapeGeometry(shape), WOODD); frameM.scale.setScalar(1.08); frameM.position.z = -0.02; frameM.position.y = -0.1; win.add(frameM);
    win.position.set(-4.4, 0.9, -3.6); win.rotation.y = 0.75; g.add(win);
    const beam = shaft(0.9, 2.2, 8.5, '#9fb8ff', 0.05); beam.position.set(-2.4, 3.3, -1.6); beam.rotation.set(0.35, 0, 0.75); g.add(beam);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshBasicMaterial({ map: glowTex, color: '#7f9cff', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(-0.6, 0.01, -0.2); g.add(pool);
    // dust motes in the moonbeam
    const n = 220, dp = new Float32Array(n * 3); for (let i = 0; i < n; i++) dp.set([-3.4 + r() * 3.2, r() * 4.2, -2.6 + r() * 2.4], i * 3);
    const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dp, 3)), new THREE.PointsMaterial({ size: 0.025, color: '#cfdcff', transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    g.add(dust); W.anim.push((t) => { dust.rotation.y = Math.sin(t * 0.05) * 0.05; dust.position.y = Math.sin(t * 0.17) * 0.08; });
    W.ntRoom = { lamps };
  }

  // ================= nt_archive =================
  {
    const g = (S.nt_archive = new THREE.Group());
    const inlay = canvasTex(1024, 1024, (c, w, h) => {
      c.fillStyle = '#16122a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c9a25a'; c.lineWidth = 6;
      for (const rr of [500, 420, 300, 120]) { c.beginPath(); c.arc(w / 2, h / 2, rr, 0, TAU); c.stroke(); }
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, l = i % 2 ? 300 : 500; c.lineWidth = i % 2 ? 3 : 6; c.beginPath(); c.moveTo(w / 2, h / 2); c.lineTo(w / 2 + Math.cos(a) * l, h / 2 + Math.sin(a) * l); c.stroke(); }
      c.font = `700 40px ${FONT}`; c.fillStyle = '#c9a25a'; c.textAlign = 'center';
      'PRETRAINING · READ EVERYTHING · 세상의 글 · '.split('').forEach((ch, i, arr) => { const a = (i / arr.length) * TAU; c.save(); c.translate(w / 2 + Math.cos(a) * 460, h / 2 + Math.sin(a) * 460); c.rotate(a + Math.PI / 2); c.fillText(ch, 0, 0); c.restore(); });
    });
    g.add(floorDisc(8.4, new THREE.MeshStandardMaterial({ map: inlay, roughness: 0.35, metalness: 0.2 })));
    const books = [], R = 8.0, tiers = 7, TH = 4.3;
    for (let k = 0; k < tiers; k++) {
      for (let u = 0; u < 22; u++) {
        const a = (u / 22) * TAU + k * 0.07;
        if (k === 0 && Math.sin(a) > 0.55) continue; // open toward the camera at floor level
        const unit = shelfUnit(r, 2.15, TH - 0.2, 7, WOOD, books, 0.9 - k * 0.07);
        unit.position.set(Math.cos(a) * R, k * TH, Math.sin(a) * R); unit.rotation.y = -a - Math.PI / 2; g.add(unit);
      }
      const rim = new THREE.Mesh(new THREE.TorusGeometry(R - 0.55, 0.05, 6, 96), glow('#ffc36a', 1.3)); rim.rotation.x = Math.PI / 2; rim.position.y = (k + 1) * TH - 0.05; g.add(rim);
      const rail = new THREE.Mesh(new THREE.TorusGeometry(R - 0.7, 0.025, 6, 96), BRASS); rail.rotation.x = Math.PI / 2; rail.position.y = (k + 1) * TH + 0.9; g.add(rail);
    }
    bakeBooks(g, books);
    const ocul = new THREE.Mesh(new THREE.CircleGeometry(3.4, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color('#bfd0ff').multiplyScalar(1.4), toneMapped: false })); ocul.rotation.x = Math.PI / 2; ocul.position.y = tiers * TH + 4; g.add(ocul);
    const sh = shaft(3.0, 4.6, tiers * TH, '#c8d6ff', 0.035); sh.position.y = tiers * TH / 2 + 0.5; g.add(sh);
    // floating open books orbiting
    const fb = [];
    for (let i = 0; i < 34; i++) { const b = openBook(r); const rr = 3.2 + r() * 3.6, a0 = r() * TAU, y0 = 2.2 + r() * 16, sp = (0.03 + r() * 0.04) * (r() < 0.5 ? 1 : -1), ph = r() * TAU; b.scale.setScalar(0.9 + r() * 0.8); g.add(b); fb.push(b);
      W.anim.push((t) => { const a = a0 + t * sp; b.position.set(Math.cos(a) * rr, y0 + Math.sin(t * 0.4 + ph) * 0.3, Math.sin(a) * rr); b.rotation.set(0.25 + Math.sin(t * 0.5 + ph) * 0.1, -a, Math.sin(t * 0.3 + ph) * 0.15); b.userData.flip.rotation.z = -((t * 0.35 + ph) % 1) * Math.PI; }); }
    const stream = new WordField(VOCAB, 560, { motion: 'spiral', radius: 6.6, inner: 2.4, height: 26, size: 0.62, color: '#ffc36a', seed: 11 });
    g.add(stream.mesh);
    const stream2 = new WordField(VOCAB, 260, { motion: 'spiral', radius: 4.0, inner: 2.2, height: 8, size: 0.4, color: '#8fe9ff', seed: 19, speed: 1.6 });
    g.add(stream2.mesh);
    // rolling ladder
    const lad = new THREE.Group(); for (const x of [-0.25, 0.25]) lad.add(box(0.05, 6, 0.05, BRASS, x, 3, 0)); for (let i = 0; i < 15; i++) lad.add(box(0.5, 0.03, 0.04, BRASS, 0, 0.3 + i * 0.4, 0));
    lad.position.set(-5.2, 0, -5.4); lad.rotation.set(-0.16, 0.75, 0); g.add(lad);
    W.ntArchive = { stream, stream2 };
  }

  // ================= nt_class =================
  {
    const g = (S.nt_class = new THREE.Group());
    const planks = canvasTex(1024, 1024, (c, w, h) => { for (let i = 0; i < 16; i++) { c.fillStyle = ['#7a5434', '#6e4a2e', '#845c3a'][i % 3]; c.fillRect(0, i * 64, w, 62); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(((i * 397) % w), i * 64, 3, 62); } });
    planks.wrapS = planks.wrapT = THREE.RepeatWrapping; planks.repeat.set(3, 3);
    g.add(floorDisc(11, new THREE.MeshStandardMaterial({ map: planks, roughness: 0.6 })));
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 6, 48, 1, true, Math.PI * 0.75, Math.PI * 1.5), std('#2a2446', { roughness: 0.9, side: THREE.BackSide })); wall.position.y = 3; wall.rotation.y = Math.PI; g.add(wall);
    const nightTex = canvasTex(256, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#120a3a'); gr.addColorStop(1, '#5a3a8a'); c.fillStyle = gr; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect((i * 71) % w, (i * 53) % (h * 0.6), 2, 2); } c.strokeStyle = '#1b1030'; c.lineWidth = 10; c.strokeRect(0, 0, w, h); c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke(); });
    for (let i = 0; i < 5; i++) { const a = Math.PI * (1.18 + i * 0.16); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.8), new THREE.MeshBasicMaterial({ map: nightTex, toneMapped: false })); m.position.set(Math.cos(a) * 7.3, 2.8, Math.sin(a) * 7.3); m.lookAt(0, 2.8, 0); g.add(m); }
    // card racks on the wall, lamps
    for (let i = 0; i < 4; i++) { const a = Math.PI * (1.24 + i * 0.17) + 0.08; const rack = new THREE.Group(); rack.add(box(1.0, 0.05, 0.18, WOOD, 0, 0, 0)); for (let k = 0; k < 6; k++) { const cd = box(0.13, 0.18, 0.01, std(['#fbf6ea', '#ffe3b8', '#e3ecff'][k % 3]), -0.4 + k * 0.16, 0.1, 0.02); cd.rotation.x = -0.2; rack.add(cd); } rack.position.set(Math.cos(a) * 7.0, 1.4, Math.sin(a) * 7.0); rack.lookAt(0, 1.4, 0); g.add(rack); }
    for (const [x, z] of [[-3.5, -2.5], [3.5, -2.5]]) { const l = new THREE.Group(); l.add(cyl(0.02, 0.02, 3.0, BRASS, 0, 1.5, 0)); const sh2 = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.25, 16, 1, true), std('#2f5a48', { side: THREE.DoubleSide })); sh2.position.y = 3.0; l.add(sh2); const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), glow('#ffd08a', 2.2)); b.position.y = 2.95; l.add(b); l.add(place(halo('#ffc36a', 1.6, 0.5), V(0, 2.9, 0))); l.position.set(x, 0, z); g.add(l); }
    // floating pens and notebooks
    for (let i = 0; i < 16; i++) { const o = i % 2 ? box(0.24, 0.02, 0.17, std(['#e2546f', '#4f8fe0', '#f2b84b'][i % 3])) : cyl(0.008, 0.008, 0.16, std('#f0d070'), 0, 0, 0, 6); const b0 = V((r() - 0.5) * 9, 2.4 + r() * 2.5, -2.5 - r() * 3.5), ph = r() * TAU; g.add(o); W.anim.push((t) => { o.position.set(b0.x + Math.sin(t * 0.3 + ph) * 0.2, b0.y + Math.sin(t * 0.5 + ph) * 0.15, b0.z); o.rotation.set(t * 0.2 + ph, t * 0.13, ph); }); }
  }

  // ================= nt_hall =================
  {
    const g = (S.nt_hall = new THREE.Group());
    g.add(floorDisc(12, std('#1c2236', { roughness: 0.25, metalness: 0.5 })));
    for (let i = 0; i < 10; i++) { const a = Math.PI * (1.05 + i * 0.1); const c = cyl(0.32, 0.38, 9, std('#c8cfe6', { roughness: 0.35, metalness: 0.3 }), Math.cos(a) * 8.5, 4.5, Math.sin(a) * 8.5, 20); g.add(c); const bn = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 3.6), new THREE.MeshStandardMaterial({ color: '#3a3f7a', emissive: '#2a2f6a', emissiveIntensity: 0.6, side: THREE.DoubleSide })); bn.position.set(Math.cos(a + 0.05) * 7.6, 5.6, Math.sin(a + 0.05) * 7.6); bn.lookAt(0, 5.6, 0); g.add(bn); }
    // flow path: three stations behind the performers
    const ST = [[-3.0, -2.6, 'PREFERENCES', 'A ≺ B', SWCOL.silver], [0.0, -3.1, 'REWARD MODEL', 'r(x, y)', SWCOL.gold], [3.0, -2.6, 'POLICY', 'π_θ  (+KL)', SWCOL.cyan]];
    const stations = ST.map(([x, z, t1, t2, col]) => {
      const p = new THREE.Group(); p.position.set(x, 0, z);
      p.add(cyl(0.55, 0.65, 0.7, std('#d8def0', { roughness: 0.3, metalness: 0.4 }), 0, 0.35, 0, 32));
      const top = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(0.2), toneMapped: false })); top.rotation.x = -Math.PI / 2; top.position.y = 0.71; p.add(top);
      const l1 = bigLabel(t1, col, 0.34, 110); l1.position.set(0, 1.55, 0); p.add(l1); const l2 = bigLabel(t2, '#ffffff', 0.26, 100); l2.position.set(0, 1.15, 0); p.add(l2);
      l1.material.opacity = 0.25; l2.material.opacity = 0.25; g.add(p);
      return { top, l1, l2, col: new THREE.Color(col) };
    });
    const pathPts = [V(-3.0, 0.02, -2.6), V(-1.5, 0.02, -3.2), V(0, 0.02, -3.1), V(1.5, 0.02, -3.2), V(3.0, 0.02, -2.6)];
    const curve = new THREE.CatmullRomCurve3(pathPts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.05, 8), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { prog: { value: 0 }, time: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: 'varying vec2 vUv; uniform float prog, time; void main(){ float on = step(vUv.x, prog); float pulse = 0.6 + 0.4 * sin((vUv.x - time * 0.5) * 40.0); vec3 c = mix(vec3(0.9,0.93,1.0), vec3(1.0,0.82,0.45), smoothstep(0.3,0.6,vUv.x)); c = mix(c, vec3(0.45,0.9,1.0), smoothstep(0.7,1.0,vUv.x)); gl_FragColor = vec4(c * (0.12 + on * pulse * 1.6), 1.0); }' }));
    g.add(tube);
    // the preference balance (tilts toward B)
    const bal = new THREE.Group(); bal.position.set(0, 0, -5.6);
    bal.add(cyl(0.08, 0.14, 3.2, BRASS, 0, 1.6, 0)); const beamG = new THREE.Group(); beamG.position.y = 3.2; bal.add(beamG);
    beamG.add(box(3.0, 0.07, 0.07, BRASS, 0, 0, 0));
    const pans = [-1.45, 1.45].map((x, k) => { const pn = new THREE.Group(); pn.position.x = x; pn.add(cyl(0.008, 0.008, 0.8, BRASS, 0, -0.4, 0, 4)); pn.add(cyl(0.38, 0.28, 0.06, BRASS, 0, -0.82, 0, 24)); const lab = bigLabel(k ? 'B' : 'A', k ? SWCOL.gold : SWCOL.silver, 0.42, 120); lab.position.set(0, -0.4, 0.3); pn.add(lab); beamG.add(pn); return pn; });
    g.add(bal);
    W.ntHall = { stations, tube, beamG, pans };
  }

  // ================= nt_maze =================
  {
    const g = (S.nt_maze = new THREE.Group());
    const conf = (W.sb.swconf && W.sb.swconf.maze) || { walls: [], paths: {} };
    g.add(floorDisc(26, std('#2e2846', { roughness: 0.6 })));
    const spineTex = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#20140e'; c.fillRect(0, 0, w, h); let x = 0; let s = 5; const rr = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let row = 0; row < 3; row++) { x = 0; while (x < w) { const bw = 10 + rr() * 16; c.fillStyle = BOOKC[Math.floor(rr() * BOOKC.length)]; const bh = 60 + rr() * 20; c.fillRect(x, row * 85 + (85 - bh), bw - 1, bh); x += bw; } c.fillStyle = '#3a2418'; c.fillRect(0, row * 85 + 82, w, 4); } });
    spineTex.wrapS = THREE.RepeatWrapping;
    const walls = [], MW = std('#1d120c', { roughness: 0.7 });
    for (const [x1, z1, x2, z2] of conf.walls) {
      const len = Math.hypot(x2 - x1, z2 - z1), mat = new THREE.MeshStandardMaterial({ map: spineTex.clone(), roughness: 0.8 });
      mat.map.wrapS = THREE.RepeatWrapping; mat.map.repeat.set(len / 2, 1); mat.map.needsUpdate = true;
      const wm = new THREE.Mesh(new THREE.BoxGeometry(len, 2.6, 0.5), [MW, MW, MW, MW, mat, mat]);
      wm.position.set((x1 + x2) / 2, 1.3, (z1 + z2) / 2); wm.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
      const pivot = new THREE.Group(); pivot.add(wm); g.add(pivot); walls.push({ pivot, wm, c: V((x1 + x2) / 2, 0, (z1 + z2) / 2) });
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), glow('#ffc36a', 1.8)); lamp.position.set(0, 1.42, 0); wm.add(lamp);
    }
    // floor light paths (named), grown / coloured by events `path`
    const paths = {};
    for (const [name, pts] of Object.entries(conf.paths)) {
      const P3 = pts.map(([x, z]) => V(x, 0.015, z)); const curve = new THREE.CatmullRomCurve3(P3, false, 'catmullrom', 0.05);
      const len = curve.getLength();
      const geo = new THREE.TubeGeometry(curve, Math.max(20, Math.round(len * 12)), 0.09, 6); geo.scale(1, 0.15, 1);
      const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { prog: { value: 0 }, col: { value: new THREE.Color(SWCOL.cyan) }, amt: { value: 0.15 }, time: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
        fragmentShader: 'varying vec2 vUv; uniform float prog, amt, time; uniform vec3 col; void main(){ float on = step(vUv.x, prog); float pulse = 0.75 + 0.25 * sin((vUv.x * 30.0 - time * 3.0)); gl_FragColor = vec4(col * (0.08 + on * amt * pulse), 1.0); }' });
      const m = new THREE.Mesh(geo, mat); g.add(m);
      const end = halo(SWCOL.cyan, 1.0, 0); end.position.copy(P3[P3.length - 1]).setY(0.3); g.add(end);
      paths[name] = { mat, end };
    }
    // door of light
    if (conf.door) { const [dx, dz, dyaw] = conf.door; const d = new THREE.Group(); const arch = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.6), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd89a').multiplyScalar(1.6), toneMapped: false, transparent: true, opacity: 0.2 })); arch.position.y = 1.3; d.add(arch); d.add(place(halo('#ffd89a', 5, 0.2), V(0, 1.3, 0.1))); d.position.set(dx, 0, dz); d.rotation.y = dyaw; g.add(d); W.ntDoor = { arch, h: d.children[1] }; }
    const rise = new WordField(VOCAB, 700, { motion: 'rise', radius: 14, inner: 2.5, height: 30, size: 0.75, color: '#ffc36a', seed: 23, speed: 1.4 });
    g.add(rise.mesh);
    W.ntMaze = { walls, paths, rise };
  }

  // ================= nt_city =================
  {
    const g = (S.nt_city = new THREE.Group());
    const stageTex = canvasTex(2048, 2048, (c, w, h) => {
      c.fillStyle = '#0c0c22'; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(140,170,255,0.35)'; c.lineWidth = 3; for (const rr of [980, 900, 600, 300]) { c.beginPath(); c.arc(w / 2, h / 2, rr, 0, TAU); c.stroke(); }
      c.font = `800 150px ${FONT}`; c.fillStyle = 'rgba(200,215,255,0.55)'; c.textAlign = 'center';
      'NEXT TOKEN  다음 토큰  NEXT TOKEN  다음 토큰  '.split('').forEach((ch, i, arr) => { const a = (i / arr.length) * TAU; c.save(); c.translate(w / 2 + Math.cos(a) * 790, h / 2 + Math.sin(a) * 790); c.rotate(a + Math.PI / 2); c.fillText(ch, 0, 0); c.restore(); });
    });
    const stage = floorDisc(7.2, new THREE.MeshStandardMaterial({ map: stageTex, roughness: 0.25, metalness: 0.35, emissive: '#ffffff', emissiveMap: stageTex, emissiveIntensity: 0.35 }));
    g.add(stage);
    const edge = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.05, 6, 120), glow('#8fe9ff', 1.6)); edge.rotation.x = Math.PI / 2; edge.position.y = 0.02; g.add(edge);
    g.add(floorDisc(80, std('#05060f', { roughness: 0.4, metalness: 0.4 }), -0.01));
    // three lettered steps (climbable, along +x): PRETRAIN / FINE-TUNE / RLHF
    const STEPS = (W.sb.swconf && W.sb.swconf.steps) || [[0.3, 1.1, 0.18, 'PRETRAIN', SWCOL.amber], [1.1, 1.9, 0.36, 'FINE-TUNE', SWCOL.violet], [1.9, 2.7, 0.54, 'RLHF', SWCOL.cyan]];
    const stepObjs = STEPS.map(([x0, x1, h, label, col]) => {
      const s = box(x1 - x0, h, 1.8, std('#1a1d3a', { roughness: 0.3, metalness: 0.4 }), (x0 + x1) / 2, h / 2, 0.2); g.add(s);
      const strip = box(x1 - x0, 0.03, 0.03, glow(col, 1.5), (x0 + x1) / 2, h, 1.1); g.add(strip);
      const lab = bigLabel(label, col, 0.12, 90); lab.position.set((x0 + x1) / 2, h * 0.55, 1.111); g.add(lab);
      return { strip, lab, col: new THREE.Color(col) };
    });
    W.ntSteps = STEPS;
    const towers = glyphTowers(r, 120, 14, 60); g.add(towers);
    const lanterns = new WordField(VOCAB, 900, { motion: 'rise', radius: 40, inner: 10, height: 45, size: 1.1, color: '#ffc36a', seed: 41, speed: 0.8 });
    const sky = new WordField(VOCAB, 500, { motion: 'sky', radius: 70, height: 20, size: 2.2, color: '#9fd8ff', seed: 43 });
    g.add(lanterns.mesh, sky.mesh);
    const cons = [['the library remembers every word', V(-18, 26, -55), 46], ['예측을 넘어서 생각하는 나로', V(22, 34, -60), 40], ['next token and beyond', V(0, 44, -70), 44]].map(([txt, p, w]) => { const m = constellation(txt, w); m.position.copy(p); m.lookAt(0, 6, 8); g.add(m); return m; });
    const bursts = [0, 1, 2, 3, 4, 5].map((i) => { const b = new WordBurst(160, ['#ffc36a', '#8fe9ff', '#d6b8ff'][i % 3]); b.mesh.visible = false; g.add(b.mesh); return b; });
    W.ntCity = { towers, lanterns, sky, cons, bursts, stepObjs, edge };
  }

  // ================= fixtures =================
  Object.assign(W.fixtureKinds, {
    typewriter: (f) => {
      const g = new THREE.Group();
      g.add(box(1.2, 0.05, 0.62, WOOD, 0, 0.76, 0)); for (const [x, z] of [[-0.55, -0.26], [0.55, -0.26], [-0.55, 0.26], [0.55, 0.26]]) g.add(box(0.05, 0.74, 0.05, WOODD, x, 0.37, z));
      const tw = new THREE.Group(); tw.position.set(0, 0.79, 0.02);
      tw.add(box(0.46, 0.1, 0.32, std('#1d1d24', { metalness: 0.5, roughness: 0.35 }), 0, 0.05, 0));
      const body = box(0.42, 0.12, 0.2, std('#22222c', { metalness: 0.5, roughness: 0.3 }), 0, 0.14, -0.06); body.rotation.x = -0.35; tw.add(body);
      tw.add(cyl(0.035, 0.035, 0.52, std('#111', { roughness: 0.4 }), 0, 0.2, -0.12, 16)); tw.children[tw.children.length - 1].rotation.z = Math.PI / 2;
      for (let i = 0; i < 24; i++) { const k = cyl(0.013, 0.013, 0.012, std('#e9e0c8', { roughness: 0.5 }), -0.17 + (i % 8) * 0.048 + (Math.floor(i / 8) % 2) * 0.02, 0.105 + Math.floor(i / 8) * 0.012, 0.09 - Math.floor(i / 8) * 0.035, 10); tw.add(k); }
      const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.34), new THREE.MeshBasicMaterial({ map: textTex('ntpaper', 256, 290, (c, w, h) => { c.fillStyle = '#f7f0de'; c.fillRect(0, 0, w, h); }), toneMapped: false, side: THREE.DoubleSide, color: new THREE.Color(0.55, 0.5, 0.45) }));
      paper.position.set(0, 0.36, -0.15); paper.rotation.x = -0.25; tw.add(paper);
      const cursor = new THREE.Mesh(new THREE.PlaneGeometry(0.018, 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc36a').multiplyScalar(3), toneMapped: false, side: THREE.DoubleSide })); cursor.position.set(-0.08, 0.32, -0.142); cursor.rotation.x = -0.25; tw.add(cursor);
      const ch = halo('#ffc36a', 0.35, 0.7); ch.position.copy(cursor.position); tw.add(ch);
      const lit = halo('#ffc36a', 1.4, 0.25); lit.position.set(0, 0.3, 0); tw.add(lit);
      g.add(tw);
      g.userData.update = (t, fx) => { const on = (fx.blink === false) || Math.floor((t - fx.t0) * 2.2) % 2 === 0; cursor.visible = on; ch.visible = on; paper.material.color.setScalar(fx.blank ? 0.9 : 0.55); };
      return g;
    },
    seat: (f) => { // window seat: upholstered bench with cushions and books
      const g = new THREE.Group(); g.add(box(1.5, 0.42, 0.6, WOODD, 0, 0.21, 0)); g.add(box(1.4, 0.08, 0.55, std('#5a2f4a', { roughness: 0.95 }), 0, 0.46, 0));
      const c1 = box(0.4, 0.3, 0.12, std('#c8a2d8', { roughness: 0.95 }), -0.5, 0.62, -0.22); c1.rotation.x = -0.2; g.add(c1);
      const b = box(0.24, 0.12, 0.17, std('#24406a'), 0.55, 0.56, 0.0); b.rotation.y = 0.3; g.add(b); return g;
    },
    desk: (f) => {
      const g = new THREE.Group(); g.add(box(1.0, 0.05, 0.55, WOOD, 0, 0.72, 0.45)); for (const [x, z] of [[-0.45, 0.22], [0.45, 0.22], [-0.45, 0.68], [0.45, 0.68]]) g.add(box(0.04, 0.7, 0.04, WOODD, x, 0.35, z));
      g.add(box(0.42, 0.04, 0.4, WOOD, 0, 0.44, 0), box(0.42, 0.42, 0.03, WOOD, 0, 0.66, -0.2)); for (const [x, z] of [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.17], [0.18, 0.17]]) g.add(box(0.03, 0.44, 0.03, WOODD, x, 0.22, z));
      const nb = box(0.26, 0.015, 0.2, std('#fbf6ea'), 0.2, 0.755, 0.42); g.add(nb); const pen = cyl(0.007, 0.007, 0.15, std('#c99a4a', { metalness: 0.6 }), -0.05, 0.76, 0.42, 6); pen.rotation.z = Math.PI / 2; g.add(pen);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), glow('#ffd08a', 1.5)); lamp.position.set(0.4, 0.95, 0.66); g.add(lamp, place(halo('#ffc36a', 0.45, 0.35), V(0.4, 0.95, 0.66)));
      return g;
    },
    glass: (f) => { // transparent teaching board on a stand
      const g = new THREE.Group(); const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.3), new THREE.MeshStandardMaterial({ color: '#cfe6ff', transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide })); pane.position.y = 1.55; g.add(pane);
      const fr = new THREE.Mesh(new THREE.EdgesGeometry(new THREE.PlaneGeometry(2.2, 1.3)), new THREE.LineBasicMaterial({ color: new THREE.Color('#dfe8ff').multiplyScalar(1.4), toneMapped: false })); fr.position.y = 1.55; g.add(fr);
      for (const x of [-1.0, 1.0]) g.add(box(0.035, 1.0, 0.035, BRASS, x, 0.45, 0)); return g;
    },
    easel: (f) => { const g = new THREE.Group(); g.add(box(0.05, 1.5, 0.05, BRASS, -0.35, 0.75, 0), box(0.05, 1.5, 0.05, BRASS, 0.35, 0.75, 0), box(0.9, 0.05, 0.12, BRASS, 0, 0.8, 0.04)); return g; },
  });

  // ================= update =================
  const ground = (set, x, z) => {
    if (set === 'nt_city') { for (const [x0, x1, h] of W.ntSteps) if (x >= x0 && x < x1 && z > -0.7 && z < 1.1) return h; }
    return 0;
  };
  function update(name, t, o) {
    const { sw, bp = 0, envT = t } = o;
    if (name === 'nt_room') {
      const e = sw.evLast('lamps', t); const u = e ? Math.min(1, Math.max(0, (t - e.t0) / (e.t1 - e.t0))) : 0;
      W.ntRoom.lamps.forEach((L, i) => { const on = smooth((u * 10 - L.ord) / 1.2); L.m.material.color.set('#ffc36a').multiplyScalar(0.12 + 2.0 * on); L.h.material.opacity = 0.65 * on; });
    }
    if (name === 'nt_archive') { W.ntArchive.stream.update(envT, 1); W.ntArchive.stream2.update(envT, 0.9); }
    if (name === 'nt_hall') {
      const e = sw.evLast('flow', t); const u = e ? Math.min(1, Math.max(0, (t - e.t0) / (e.t1 - e.t0))) : 0;
      W.ntHall.tube.material.uniforms.prog.value = u; W.ntHall.tube.material.uniforms.time.value = t;
      W.ntHall.stations.forEach((s, i) => { const on = smooth((u - i * 0.42) / 0.15); s.top.material.color.copy(s.col).multiplyScalar(0.2 + 1.6 * on); s.l1.material.opacity = 0.25 + 0.75 * on; s.l2.material.opacity = 0.25 + 0.75 * on; });
      const bb = sw.evLast('balance', t); const tilt = bb ? smooth((t - bb.t0) / (bb.t1 - bb.t0)) : 0;
      W.ntHall.beamG.rotation.z = -0.22 * tilt; W.ntHall.pans.forEach((p) => { p.rotation.z = 0.22 * tilt; });
    }
    if (name === 'nt_maze') {
      for (const [pn, P] of Object.entries(W.ntMaze.paths)) {
        let st = null; for (const e of sw.ev) if (e.type === 'path' && e.name === pn && t >= e.t0) st = e;
        if (!st) { P.mat.uniforms.prog.value = 1; P.mat.uniforms.amt.value = 0.0; P.end.material.opacity = 0; continue; }
        const u = st.grow ? smooth((t - st.t0) / (st.t1 - st.t0)) : 1;
        P.mat.uniforms.prog.value = u; P.mat.uniforms.time.value = t;
        const col = { lit: SWCOL.cyan, red: SWCOL.red, gold: SWCOL.gold, dim: '#6070a0' }[st.state] || SWCOL.cyan;
        P.mat.uniforms.col.value.set(col); P.mat.uniforms.amt.value = st.state === 'dim' ? 0.5 : 1.6;
        P.end.material.color.set(col); P.end.material.opacity = (st.state === 'red' ? 0.9 : st.state === 'gold' ? 0.8 : 0) * u;
      }
      const uf = sw.evLast('unfold', t); const k = uf ? smooth((t - uf.t0) / (uf.t1 - uf.t0)) : 0;
      W.ntMaze.walls.forEach((w, i) => { const d = Math.hypot(w.c.x, w.c.z) || 1; const dir = V(w.c.x / d, 0, w.c.z / d); w.pivot.position.copy(dir).multiplyScalar(k * (6 + (i % 5) * 2)); w.pivot.position.y = k * k * (2 + (i % 3)); w.wm.material.forEach((m) => { m.transparent = k > 0; m.opacity = 1 - k; }); });
      W.ntMaze.rise.update(envT, 0.15 + 0.85 * k);
      const d = sw.evLast('door', t); if (W.ntDoor) { const dv = d ? smooth((t - d.t0) / (d.t1 - d.t0)) : 0; W.ntDoor.arch.material.opacity = 0.12 + 0.4 * dv; W.ntDoor.h.material.opacity = 0.12 + 0.33 * dv; }
    }
    if (name === 'nt_city') {
      const C = W.ntCity; const lit = sw.evLast('citylit', t); const L = lit ? smooth((t - lit.t0) / (lit.t1 - lit.t0)) : 0.3;
      C.towers.material.uniforms.time.value = t; C.towers.material.uniforms.lit.value = 0.25 + 0.75 * L * (1 + 0.15 * bp);
      C.lanterns.update(envT, 0.4 + 0.6 * L); C.sky.update(envT, 0.5 * L);
      const aw = sw.evLast('cons', t); const A = aw ? smooth((t - aw.t0) / (aw.t1 - aw.t0)) : 0;
      C.cons.forEach((m, i) => { m.material.opacity = smooth(A * 1.6 - i * 0.3) * 0.95; });
      C.edge.material.color.set('#8fe9ff').multiplyScalar(1.2 + 1.2 * bp);
      const bursts = sw.ev.filter((e) => e.type === 'burst' && t >= e.t && t < e.t + 4);
      C.bursts.forEach((b, i) => { const e = bursts[i]; b.mesh.visible = !!e; if (e) { b.field.mat.uniforms.p0.value.set(...e.pos); b.field.mat.uniforms.age.value = t - e.t; b.field.mat.uniforms.amt.value = 1; b.field.mat.uniforms.time.value = t; } });
      const sl = sw.evAt('steplit', t);
      C.stepObjs.forEach((s, i) => { const on = sl.some((e) => e.i === i) ? 1 : 0.35; s.strip.material.color.copy(s.col).multiplyScalar(0.6 + 1.6 * on * (1 + 0.3 * bp)); });
    }
  }
  return { update, ground };
}
