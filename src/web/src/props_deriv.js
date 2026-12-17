// Differentiate Me (미분계수): the world (docs/DIFFERENTIATE_DIRECTION.md). Members face +z, sets recede to −z.
// Motif: "as the two points get closer, the hidden slope is revealed". SEOL is the point P (sky blue), BOMI is Q (rose);
// the secant through them is pale lilac and becomes the gold tangent as Δx → 0.
// Sets (anchor at the origin):
//   dv_terrace : twilight graph terrace (open rooftop at dusk): pale stone floor with a faint graph grid and glowing
//                axes, low balustrade, distant city lights, drifting lantern glows
//   dv_stairs  : the stairway of slope: a wide marble staircase rising left → right across the frame (its side profile
//                IS a slope), glowing nosings, a handrail, tall arched dusk windows, hanging crystal lights
//   dv_hall    : glass calculus hall: pearl floor, pale blue / rose cyclorama, rows of transparent formula boards with
//                silver frames; product-rule panels and chain-rule nested frames (events `panels`, `nest`)
//   dv_garden  : the limit garden: lavender night, glowing flowers, petals, the hero curve hanging in the air,
//                converging limit rings around P (event `rings`)
//   dv_stage   : final tangent stage: rose-violet gloss floor, ring lights, the giant hero curve with a long tangent
//                beam across the set, light columns, stars
// Shared (any set): hero curve (event `hc`), hand thread between the members (event `thread`), floor point marks
// under the members (event `marks`). Everything is a pure function of time t.
import * as THREE from 'three';
import { V } from './props.js';
import { glowTex, textTex } from './songworld.js';
import { rng } from './nn.js';
import { DC, F, DF, hAt, A0, XMAX, drawCardOn } from './hud_deriv.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const FONT = "Pretendard, 'Noto Sans CJK KR', 'DejaVu Sans', sans-serif";
const MFONT = "'Noto Serif', 'DejaVu Serif', Pretendard, serif";
// staircase (shared with src/storyboard/deriv.py: keep in sync)
export const STAIR = { x0: -2.6, run: 0.46, rise: 0.17, n: 10, zHalf: 1.6, landing: 4.6 };
export function stairHeight(x, z) {
  const S = STAIR;
  if (Math.abs(z) > S.zHalf + 0.05 || x < S.x0) return 0;
  if (x > S.x0 + S.n * S.run + S.landing) return 0;
  return Math.min(S.n, Math.floor((x - S.x0) / S.run) + 1) * S.rise;
}

// the walkable curve on the final stage: y = A f((x - ox) / B) (shared with src/storyboard/deriv.py: keep in sync).
// The vertical scale is A/B of the horizontal one so the ridge stays walkable; its secants change slope just like f's.
export const RIDGE = { ox: 0.3, zc: -0.4, zHalf: 0.45, A: 0.63, B: 1.4, u0: -2.0, u1: 1.9 };
export function ridgeHeight(x, z) {
  const R0 = RIDGE, u = (x - R0.ox) / R0.B;
  if (Math.abs(z - R0.zc) > R0.zHalf + 0.03 || u < R0.u0 || u > R0.u1) return 0;
  return R0.A * F(u);
}
function halo(color, s, op = 0.6) { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); h.scale.setScalar(s); return h; }
const lineMat = (color, k = 1.6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false, transparent: true });
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
// glowing rod between two points
function rod(color, r = 0.02) {
  const g = new THREE.Group(); const mat = lineMat(color, 1.6);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 12, 1), mat); g.add(m);
  const hl = new THREE.Mesh(new THREE.CylinderGeometry(r * 3.4, r * 3.4, 1, 12, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); g.add(hl);
  g.userData.base = new THREE.Color(color);
  g.userData.set = (a, b, glowK = 1, alpha = 1, col) => {
    const d = b.clone().sub(a), L = d.length();
    g.visible = L > 1e-3 && alpha > 0.003; if (!g.visible) return;
    g.position.copy(a).addScaledVector(d.normalize(), L / 2); g.quaternion.setFromUnitVectors(V(0, 1, 0), d);
    m.scale.set(1, L, 1); hl.scale.set(1, L, 1);
    mat.color.copy(col || g.userData.base).multiplyScalar(1.1 + 1.5 * glowK); mat.opacity = alpha; hl.material.opacity = (0.08 + 0.22 * glowK) * alpha;
    if (col) hl.material.color.copy(col);
  };
  return g;
}
function label(text, color, h = 0.22, italic = false) {
  const px = 120, W = Math.max(256, Math.ceil(text.length * px * 0.62 + 80)), H = 170;
  const tex = textTex(`dvl|${text}|${color}|${italic}`, W, H, (c) => {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `${italic ? 'italic ' : ''}800 ${px}px ${italic ? MFONT : FONT}`;
    c.shadowColor = color; c.shadowBlur = 26; c.fillStyle = color; c.fillText(text, W / 2, H / 2); c.shadowBlur = 0; c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillText(text, W / 2, H / 2);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(h * W / H, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, fog: false }));
  return m;
}
// faint formula writing for the glass boards (canvas texture, cached)
function boardTex(lines, tint) {
  return textTex(`dvb|${lines.join('|')}|${tint}`, 1024, 1400, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 1400); g.addColorStop(0, 'rgba(220,236,255,0.20)'); g.addColorStop(1, 'rgba(255,226,240,0.14)');
    c.fillStyle = g; c.fillRect(0, 0, 1024, 1400);
    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 10; c.strokeRect(5, 5, 1014, 1390);
    c.fillStyle = tint; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    lines.forEach((ln, i) => { c.font = `${i % 2 ? '' : 'italic '}600 ${i === 0 ? 120 : 84}px ${MFONT}`; c.globalAlpha = i === 0 ? 0.9 : 0.6; c.fillText(ln, 80, 220 + i * 210); });
  });
}
function gloss(R0, col, rough = 0.3, metal = 0.5) { const m = new THREE.Mesh(new THREE.CircleGeometry(R0, 96), new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: metal })); m.rotation.x = -Math.PI / 2; return m; }
// square graph grid with brighter axes (additive or alpha-blended on light floors)
function gridFloor(R0, col, axisCol, amt = 1, light = false) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(R0, 96), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: light ? THREE.NormalBlending : THREE.AdditiveBlending, toneMapped: false,
    uniforms: { col: { value: new THREE.Color(col) }, axc: { value: new THREE.Color(axisCol) }, amt: { value: amt }, beat: { value: 0 }, pulse: { value: -1 } },
    vertexShader: 'varying vec2 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec2 vW; uniform vec3 col, axc; uniform float amt, beat, pulse;
      float ln(float v, float k){ float f = abs(fract(v * k) - 0.5); return 1.0 - smoothstep(0.0, fwidth(v * k) * 1.3, f - 0.47); }
      void main(){ vec2 p = vW; float g = max(ln(p.x, 1.0), ln(p.y, 1.0)) * 0.7 + max(ln(p.x, 4.0), ln(p.y, 4.0)) * 0.18;
        float ax = (1.0 - smoothstep(0.0, 0.03 + fwidth(p.x), abs(p.x))) + (1.0 - smoothstep(0.0, 0.03 + fwidth(p.y), abs(p.y + 1.6)));
        float d = length(p); float fade = exp(-d * 0.09);
        float pr = pulse >= 0.0 ? exp(-pow((d - pulse) * 2.5, 2.0)) : 0.0;
        vec3 c = col * g * (0.22 + 0.1 * beat) * fade + axc * ax * 0.55 * fade + axc * pr * 0.5;
        ${light ? 'gl_FragColor = vec4(col, clamp((g * 0.5 + ax * 0.9 + pr) * fade * amt, 0.0, 0.6));' : 'gl_FragColor = vec4(c * amt, 1.0);'} }`,
  }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.004; return m;
}
// vertical light column with travelling segments
function beam(color, h, dir, w = 0.07, seed = 0) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
    uniforms: { col: { value: new THREE.Color(color) }, time: { value: 0 }, amt: { value: 0.3 }, dir: { value: dir }, seed: { value: seed } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `varying vec2 vUv; uniform vec3 col; uniform float time, amt, dir, seed;
      void main(){ float x = abs(vUv.x - 0.5) * 2.0; float core = exp(-x * x * 8.0);
        float ph = fract(vUv.y * 1.6 - dir * time * 0.3 + seed); float seg = smoothstep(0.0, 0.2, ph) * (1.0 - smoothstep(0.4, 0.75, ph));
        float fade = smoothstep(0.0, 0.1, vUv.y) * (1.0 - smoothstep(0.8, 1.0, vUv.y));
        gl_FragColor = vec4(col * core * (0.3 + 1.2 * seg) * fade * amt, 1.0); }`,
  }));
}
// drifting soft particles (petals / fireflies), instanced points
function drift(n, seed, box, center, colors, size = 0.06) {
  const r = rng(seed), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), ph = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    pos.set([center[0] + (r() - 0.5) * box[0], center[1] + r() * box[1], center[2] + (r() - 0.5) * box[2]], i * 3);
    const c = new THREE.Color(colors[Math.floor(r() * colors.length)]); col.set([c.r, c.g, c.b], i * 3); ph.set([r(), r(), 0.4 + r(), r()], i * 4);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('ph', new THREE.BufferAttribute(ph, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, vertexColors: true,
    uniforms: { time: { value: 0 }, px: { value: 1 }, amt: { value: 1 }, map: { value: glowTex }, size: { value: size }, H: { value: box[1] }, base: { value: center[1] } },
    vertexShader: `attribute vec4 ph; uniform float time, px, size, H, base; varying vec3 vC; varying float vA;
      void main(){ vec3 p = position; float s = ph.z;
        p.y = base + mod(p.y - base - time * 0.12 * s + 100.0 * H, H);
        p.x += sin(time * 0.3 * s + ph.x * 30.0) * 0.6; p.z += cos(time * 0.27 * s + ph.y * 20.0) * 0.5;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = size * px * 900.0 / max(0.5, -mv.z); vC = color; vA = 0.55 + 0.45 * sin(time * 1.3 + ph.w * 30.0);
        float k = (p.y - base) / H; vA *= smoothstep(0.0, 0.1, k) * (1.0 - smoothstep(0.85, 1.0, k)); }`,
    fragmentShader: 'uniform sampler2D map; uniform float amt; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC * t.a * vA * amt * 1.4, 1.0); }',
  });
  const p = new THREE.Points(geo, mat); p.frustumCulled = false; return p;
}

// ---------------- the hero curve ----------------
// local frame: math (u, f(u)) -> (u * s, f(u) * s, 0); the group sits at `at` (world position of the math origin)
function heroCurve() {
  const g = new THREE.Group();
  const pts = []; for (let i = 0; i <= 240; i++) { const u = -2 + 4.2 * i / 240; pts.push(V(u, F(u), 0)); }
  const path = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(path, 480, 0.022, 10, false), lineMat(DC.curve, 1.5)); g.add(tube);
  const tubeHalo = new THREE.Mesh(new THREE.TubeGeometry(path, 480, 0.09, 10, false), new THREE.MeshBasicMaterial({ color: '#b8a8ff', transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); g.add(tubeHalo);
  // faint axes
  const axX = rod('#cfd6ff', 0.006), axY = rod('#cfd6ff', 0.006); g.add(axX, axY);
  const sec = rod(DC.sec, 0.016), tan = rod(DC.tan, 0.02), ext = rod(DC.tan, 0.02), dx = rod(DC.dx, 0.012), dy = rod(DC.dy, 0.012);
  g.add(sec, tan, ext, dx, dy);
  const mk = (col, r0) => { const m = new THREE.Group(); const core = new THREE.Mesh(new THREE.SphereGeometry(r0, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(1.8), toneMapped: false, transparent: true })); m.add(core); const h = halo(col, r0 * 7, 0.7); m.add(h); m.userData = { core, h }; return m; };
  const P = mk(DC.P, 0.05), Q = mk(DC.Q, 0.05), X = mk(DC.tan, 0.055); g.add(P, Q, X);
  const flash = halo(DC.tan, 1, 0); g.add(flash);
  const labs = { P: label('P', DC.P, 0.2, true), Q: label('Q', DC.Q, 0.2, true), dx: label('Δx', DC.dx, 0.2), dy: label('Δy', DC.dy, 0.2), ext: label("f′(c) = 0", DC.tan, 0.2, true), tan: label('접선', DC.tan, 0.2), sec: label('할선', DC.sec, 0.2) };
  Object.values(labs).forEach((l) => g.add(l));
  // converging limit rings around P
  const rings = []; for (let i = 0; i < 4; i++) { const rg = new THREE.Mesh(new THREE.RingGeometry(0.96, 1.0, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(DC.tan).multiplyScalar(1.4), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); g.add(rg); rings.push(rg); }
  g.userData = { tube, tubeHalo, axX, axY, sec, tan, ext, dx, dy, P, Q, X, flash, labs, rings };
  return g;
}

export function buildDeriv(W) {
  const r = rng(5150), S = W.sets;
  Object.assign(W.envMap, { dv_terrace: 'garden', dv_stairs: 'garden', dv_hall: 'white', dv_garden: 'garden', dv_stage: 'garden', dv_class: 'white', dv_paper: 'white' });
  Object.assign(W.bloomMap, { dv_terrace: 0.95, dv_stairs: 1.0, dv_hall: 1.35, dv_garden: 0.92, dv_stage: 0.92, dv_class: 1.1, dv_paper: 0.6 });
  W.floorMap = {};   // no mirror floors anywhere (Q1: a planar reflector shows the underside of skirts)

  // ================= dv_terrace: twilight graph terrace =================
  {
    const g = (S.dv_terrace = new THREE.Group());
    g.add(gloss(30, '#c9bdd6', 0.55, 0.12));
    const grid = gridFloor(14, '#b9a8ff', '#ffd6a8', 0.9); g.add(grid); W.dvGridT = grid;
    // low balustrade on an arc behind the members (open toward the camera)
    const stone = new THREE.MeshStandardMaterial({ color: '#e9dfe9', roughness: 0.6, metalness: 0.05 });
    const R0 = 8.5; for (let i = 0; i <= 26; i++) { const a = Math.PI * (0.08 + 0.84 * i / 26) + Math.PI; const x = Math.cos(a) * R0, z = Math.sin(a) * R0 * 0.7 - 1.0;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.0, 12), stone); post.position.set(x, 0.5, z); g.add(post); }
    const rail = new THREE.Mesh(new THREE.TorusGeometry(R0, 0.08, 8, 120, Math.PI * 0.84), stone); rail.rotation.set(Math.PI / 2, 0, Math.PI * 1.08); rail.scale.set(1, 0.7, 1); rail.position.set(0, 1.02, -1.0); g.add(rail);
    // distant city lights below the horizon
    const cityN = 900, cg = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 0.12, 0.02), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), cityN);
    const m4 = new THREE.Matrix4(), cc = new THREE.Color();
    for (let i = 0; i < cityN; i++) { const a = Math.PI * (1.05 + 0.9 * r()), d = 34 + r() * 26; m4.makeTranslation(Math.cos(a) * d, -2.5 + r() * r() * 7, Math.sin(a) * d); cg.setMatrixAt(i, m4); cc.set(r() < 0.6 ? '#ffd9a8' : r() < 0.5 ? '#bcd6ff' : '#ffb8d8').multiplyScalar(0.7 + r() * 0.8); cg.setColorAt(i, cc); }
    g.add(cg);
    // lantern glows drifting slowly + a low moon
    const lan = []; for (let i = 0; i < 18; i++) { const h = halo(r() < 0.5 ? '#ffd2a0' : '#ffc4e0', 0.25 + r() * 0.35, 0.75); let x, z; do { x = (r() - 0.5) * 20; z = -2 - r() * 12; } while (Math.abs(x) < 3.4 && z > -5); h.position.set(x, 2.2 + r() * 4, z); h.userData.p = r() * 6; g.add(h); lan.push(h); }
    W.anim.push((t) => lan.forEach((h) => { h.position.y += Math.sin(t * 0.4 + h.userData.p) * 0.0009; }));
    g.add(at(halo('#fff2e0', 5.5, 0.55), -11, 9, -34)); g.add(at(halo('#ffb0a0', 34, 0.18), 0, 1, -40));
  }

  // ================= dv_stairs: the stairway of slope =================
  {
    const g = (S.dv_stairs = new THREE.Group()), St = STAIR;
    g.add(gloss(30, '#d9cfe2', 0.45, 0.15));
    const marble = new THREE.MeshStandardMaterial({ color: '#f1ebf3', roughness: 0.32, metalness: 0.08 });
    const riserM = new THREE.MeshStandardMaterial({ color: '#e3d8ea', roughness: 0.4, metalness: 0.06 });
    const W2 = St.zHalf * 2;
    for (let k = 1; k <= St.n; k++) { // solid block per step (tread top at k * rise)
      const x0 = St.x0 + (k - 1) * St.run, h = k * St.rise;
      const b = new THREE.Mesh(new THREE.BoxGeometry(St.run + 0.002, h, W2), k % 2 ? marble : riserM); b.position.set(x0 + St.run / 2, h / 2, 0); g.add(b);
    }
    const land = new THREE.Mesh(new THREE.BoxGeometry(St.landing, St.n * St.rise, W2), marble); land.position.set(St.x0 + St.n * St.run + St.landing / 2, St.n * St.rise / 2, 0); g.add(land);
    // glowing nosing strips (rose at the bottom → blue at the top), the slope written in light
    const nos = [];
    for (let k = 1; k <= St.n; k++) { const c = new THREE.Color(DC.Q).lerp(new THREE.Color(DC.P), (k - 1) / (St.n - 1)); const s = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.018, W2 + 0.01), lineMat(c, 1.4)); s.position.set(St.x0 + (k - 1) * St.run + 0.015, k * St.rise + 0.006, 0); g.add(s); nos.push(s); }
    W.dvNosings = nos;
    // the front stringer profile (zigzag outline on the near face) and the secant line along the noses
    const zig = []; zig.push(V(St.x0 - 0.6, 0.004, St.zHalf + 0.004));
    for (let k = 1; k <= St.n; k++) { const x = St.x0 + (k - 1) * St.run; zig.push(V(x, (k - 1) * St.rise, St.zHalf + 0.004), V(x, k * St.rise, St.zHalf + 0.004)); }
    zig.push(V(St.x0 + St.n * St.run + St.landing, St.n * St.rise, St.zHalf + 0.004));
    const zl = new THREE.Line(new THREE.BufferGeometry().setFromPoints(zig), new THREE.LineBasicMaterial({ color: new THREE.Color('#ffe8f4').multiplyScalar(1.3), toneMapped: false, transparent: true, opacity: 0.8 })); g.add(zl);
    const sline = rod(DC.sec, 0.012); g.add(sline); W.dvStairLine = sline;
    // handrail on the far side following the slope + balusters
    const brass = new THREE.MeshStandardMaterial({ color: '#e8d6c0', roughness: 0.25, metalness: 0.75 });
    const rA = V(St.x0, 0.95, -St.zHalf + 0.12), rB = V(St.x0 + St.n * St.run, St.n * St.rise + 0.95, -St.zHalf + 0.12);
    const rl = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, rA.distanceTo(rB), 12), brass); rl.position.copy(rA).add(rB).multiplyScalar(0.5); rl.quaternion.setFromUnitVectors(V(0, 1, 0), rB.clone().sub(rA).normalize()); g.add(rl);
    for (let k = 1; k <= St.n; k++) { const x = St.x0 + (k - 0.5) * St.run; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.95, 8), brass); b.position.set(x, k * St.rise + 0.475, -St.zHalf + 0.12); g.add(b); }
    // tall arched windows (dusk gradient) on the back wall
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 16), new THREE.MeshStandardMaterial({ color: '#cbbfd8', roughness: 0.85 })); wall.position.set(0, 8, -6.5); g.add(wall);
    const winMat = new THREE.ShaderMaterial({ uniforms: {}, transparent: false, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: `varying vec2 vUv; void main(){ vec2 p = vUv - vec2(0.5, 0.0); float arch = step(0.0, 0.5 - length(vec2(p.x, max(0.0, vUv.y - 0.78) * 1.8)) ) ;
        if (vUv.y > 0.78 && length(vec2(p.x * 1.0, (vUv.y - 0.78) * 2.2)) > 0.5) discard;
        vec3 top = vec3(0.32, 0.30, 0.62), mid = vec3(0.98, 0.66, 0.72), low = vec3(1.0, 0.86, 0.70);
        vec3 c = mix(low, mid, smoothstep(0.05, 0.45, vUv.y)); c = mix(c, top, smoothstep(0.45, 1.0, vUv.y));
        float bar = step(abs(fract(vUv.x * 3.0) - 0.5), 0.015) + step(abs(fract(vUv.y * 4.0) - 0.5), 0.01);
        c = mix(c, vec3(0.95, 0.92, 0.98), clamp(bar, 0.0, 1.0) * 0.8); gl_FragColor = vec4(c * 1.15, 1.0); }` });
    for (let i = -3; i <= 3; i++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 6.2), winMat); w.position.set(i * 3.4, 4.2, -6.45); g.add(w); }
    // crystal pendant lights
    for (let i = 0; i < 7; i++) { const x = -5 + i * 1.9, y = 5.8 - (i % 2) * 0.6, z = -2.8 - (i % 3) * 0.9; const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshStandardMaterial({ color: '#fff4fb', emissive: '#ffd6ea', emissiveIntensity: 1.2, roughness: 0.1 })); cr.position.set(x, y, z); g.add(cr); g.add(at(halo('#ffe0ef', 1.1, 0.5), x, y, z)); const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 8 - y), brass); wire.position.set(x, y + (8 - y) / 2, z); g.add(wire); }
    const pet = drift(160, 77, [16, 7, 10], [0, 0.3, -1.5], ['#ffc8de', '#ffe2ee', '#d9e6ff'], 0.05); g.add(pet); W.dvPetS = pet;
    const lamp = new THREE.PointLight('#ffe2ec', 5, 12, 1.5); lamp.position.set(0, 4.2, 2.5); g.add(lamp);
  }

  // ================= dv_hall: glass calculus hall =================
  {
    const g = (S.dv_hall = new THREE.Group());
    const fl = new THREE.Mesh(new THREE.CircleGeometry(30, 96), new THREE.MeshStandardMaterial({ color: '#eef0f8', roughness: 0.22, metalness: 0.06 })); fl.rotation.x = -Math.PI / 2; g.add(fl);
    g.add(gridFloor(16, '#a9b4ff', '#ff9ccb', 0.6, true));
    const cyc = new THREE.Mesh(new THREE.CylinderGeometry(17, 17, 15, 96, 1, true, Math.PI * 0.6, Math.PI * 0.8), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: {},
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: 'varying vec2 vUv; void main(){ vec3 a = vec3(0.96,0.97,1.0), b = vec3(0.78,0.86,0.99), c = vec3(1.0,0.86,0.93); vec3 col = mix(a, b, smoothstep(0.1, 0.95, vUv.y)); col = mix(col, c, 0.35 * exp(-pow((vUv.x - 0.5) * 3.0, 2.0)) * (1.0 - vUv.y)); gl_FragColor = vec4(col, 1.0); }' }));
    cyc.position.set(0, 7.4, 0); g.add(cyc);
    // rows of glass formula boards with silver frames (kept beside and behind the dance area)
    const boards = [
      ["f′(x)", 'lim  Δy/Δx', 'Δx → 0'], ['(xⁿ)′ = n xⁿ⁻¹', '(x²)′ = 2x', '(x³)′ = 3x²'], ["(fg)′", "= f′g + fg′"], ['dy/dx', '= dy/du · du/dx'],
      ["f′(c) = 0", 'local max', 'local min'], ['Δy / Δx', 'secant', 'tangent'], ['lim', 'h → 0'], ['y = f(x)', "y′ = f′(x)"],
    ];
    const silver = new THREE.MeshStandardMaterial({ color: '#dfe3ee', roughness: 0.2, metalness: 0.85 });
    const slots = [[-5.2, -3.2, 0.35], [-3.0, -4.4, 0.2], [3.0, -4.4, -0.2], [5.2, -3.2, -0.35], [-7.2, -5.6, 0.5], [7.2, -5.6, -0.5], [-1.2, -6.4, 0.08], [1.4, -6.6, -0.08]];
    slots.forEach(([x, z, yaw], i) => {
      const bg = new THREE.Group();
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.3), new THREE.MeshBasicMaterial({ map: boardTex(boards[i], i % 2 ? '#5a7bd8' : '#c65b92'), transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      pane.position.y = 1.85; bg.add(pane);
      for (const sx of [-0.87, 0.87]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.04, 3.1, 0.04), silver); p.position.set(sx, 1.55, 0); bg.add(p); }
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.04, 0.04), silver); top.position.y = 3.05; bg.add(top);
      bg.position.set(x, 0, z); bg.rotation.y = yaw; g.add(bg);
    });
    // product-rule panels (f rose, g blue) and chain-rule nested frames, behind the members
    const frame = (w, h, col, r0 = 0.02) => { const fg = new THREE.Group(); const A = V(-w / 2, 0, 0), B = V(w / 2, 0, 0), C = V(w / 2, h, 0), D = V(-w / 2, h, 0); for (const [p, q] of [[A, B], [B, C], [C, D], [D, A]]) { const s = rod(col, r0); s.userData.set(p, q, 0.6, 1); fg.add(s); s.userData.pq = [p, q]; } fg.userData.sides = fg.children.slice(); return fg; };
    const pf = frame(1.5, 1.6, DC.f), pg = frame(1.5, 1.6, DC.g); const pfl = label('f', DC.f, 0.42, true), pgl = label('g', DC.g, 0.42, true);
    pf.add(at(pfl, 0, 0.8, 0.01)); pg.add(at(pgl, 0, 0.8, 0.01)); pf.position.set(-1.4, 1.5, -2.6); pg.position.set(1.4, 1.5, -2.6); g.add(pf, pg);
    const nO = frame(4.6, 3.0, DC.f, 0.026), nI = frame(2.4, 1.7, DC.g, 0.022);
    const nOl = label('f (  겉  )', DC.f, 0.3), nIl = label('g(x)  속', DC.g, 0.3); nO.add(at(nOl, 0, 2.7, 0.01)); nI.add(at(nIl, 0, 1.45, 0.01));
    nO.position.set(0, 0.8, -3.2); nI.position.set(0, 1.45, -3.1); g.add(nO, nI);
    W.dvPanels = { pf, pg }; W.dvNest = { nO, nI };
    const tets = []; for (let i = 0; i < 16; i++) { const geo = new THREE.OctahedronGeometry(0.12 + r() * 0.22); const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: r() < 0.5 ? '#ffd6ea' : '#d4e6ff', roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.6 })); let x, z; do { x = (r() - 0.5) * 18; z = -1 - r() * 10; } while (Math.abs(x) < 4.2 && z > -4.8); m.position.set(x, 0.8 + r() * 4, z); m.userData.sp = [(r() - 0.5) * 0.5, (r() - 0.5) * 0.5, r() * 6]; g.add(m); tets.push(m); }
    W.anim.push((t) => tets.forEach((m) => { const [a, b, p] = m.userData.sp; m.rotation.set(t * a + p, t * b, p); }));
    const lamp = new THREE.PointLight('#fff0f6', 6, 14, 1.6); lamp.position.set(0, 4.5, 1.8); g.add(lamp);
  }

  // ================= dv_garden: the limit garden =================
  {
    const g = (S.dv_garden = new THREE.Group());
    g.add(gloss(36, '#1a1636', 0.4, 0.4));
    g.add(gridFloor(18, '#8f86ff', '#ffd77a', 0.45));
    // glowing flowers: instanced petal cups on thin stems, never in the dance area
    const fN = 420, cup = new THREE.InstancedMesh(new THREE.ConeGeometry(0.07, 0.1, 6, 1, true), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, side: THREE.DoubleSide }), fN);
    const stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 4), new THREE.MeshBasicMaterial({ color: '#7d76c8' }), fN);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), cc = new THREE.Color();
    for (let i = 0; i < fN; i++) {
      let x, z; do { x = (r() - 0.5) * 26; z = 2.5 - r() * 16; } while (Math.abs(x) < 3.6 && z > -3.2);
      const h = 0.25 + r() * 0.6;
      m4.compose(V(x, h, z), q.setFromEuler(new THREE.Euler(Math.PI, 0, 0)), sc.set(1, 1, 1)); cup.setMatrixAt(i, m4);
      cc.set([DC.Q, DC.P, '#ffe6a8', '#d8c8ff'][Math.floor(r() * 4)]).multiplyScalar(1.1 + r() * 0.7); cup.setColorAt(i, cc);
      m4.compose(V(x, h / 2, z), q.identity(), sc.set(1, h, 1)); stem.setMatrixAt(i, m4);
    }
    g.add(cup, stem);
    const pet = drift(260, 91, [22, 8, 14], [0, 0.2, -3], ['#ffc8de', '#d6e4ff', '#fff0c8', '#e6d8ff'], 0.05); g.add(pet); W.dvPetG = pet;
    for (let i = 0; i < 60; i++) { const s = halo(r() < 0.5 ? '#ffe0f0' : '#dce8ff', 0.15 + r() * 0.3, 0.75); s.position.set((r() - 0.5) * 44, 3 + r() * 14, -14 - r() * 16); g.add(s); }
    g.add(at(halo('#9c8cff', 30, 0.16), 0, 4, -24)); g.add(at(halo('#ff9cc8', 16, 0.12), -8, 2, -14));
  }

  // ================= dv_stage: final tangent stage =================
  {
    const g = (S.dv_stage = new THREE.Group());
    g.add(gloss(40, '#06122a', 0.3, 0.55));
    g.add(gridFloor(20, '#4fa8e8', '#8ff0dc', 0.5));
    const rings = []; for (let i = 0; i < 3; i++) { const rg = new THREE.Mesh(new THREE.RingGeometry(1.9 + i * 1.3, 1.93 + i * 1.3, 160), new THREE.MeshBasicMaterial({ color: new THREE.Color(i % 2 ? '#7fd8ff' : '#9c8cff').multiplyScalar(1.1), transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); rg.rotation.x = -Math.PI / 2; rg.position.set(0, 0.01, 0.6); g.add(rg); rings.push(rg); }
    W.dvStageRings = rings;
    const cols = []; for (let i = 0; i < 12; i++) { const side = i < 6 ? -1 : 1, k = i % 6; const b = beam(side < 0 ? '#5fc8ff' : '#8f9cff', 10 + r() * 4, k % 2 ? 1 : -1, 0.1, r()); b.position.set(side * (4.2 + k * 1.1), 5, -3 - (k % 3) * 1.5 - r()); g.add(b); cols.push(b); }
    W.dvCols = cols;
    // long tangent beam across the set (event `tbeam` controls it)
    const tb = rod(DC.tan, 0.03); g.add(tb); W.dvTBeam = tb;
    for (let i = 0; i < 70; i++) { const s = halo(r() < 0.5 ? '#e0f6ff' : '#dce8ff', 0.15 + r() * 0.35, 0.75); s.position.set((r() - 0.5) * 50, 2 + r() * 16, -14 - r() * 16); g.add(s); }
    g.add(at(halo('#3fd0c0', 20, 0.13), -10, 4, -18)); g.add(at(halo('#7fb4ff', 20, 0.14), 10, 4, -18)); g.add(at(halo('#b8a8ff', 14, 0.1), 0, 7, -22));
    const pet = drift(200, 53, [20, 8, 12], [0, 0.2, -2], ['#cfe8ff', '#dff7f2', '#e2dcff'], 0.05); g.add(pet); W.dvPetX = pet;
  }

  // the walkable ridge y = A f((x - ox)/B) on the stage, with a glowing graph edge and a gold point at P
  {
    const g = S.dv_stage, R0 = RIDGE, sh = new THREE.Shape(), N = 160;
    const X = (u) => R0.ox + u * R0.B, Y = (u) => R0.A * F(u);
    sh.moveTo(X(R0.u0), 0);
    for (let i = 0; i <= N; i++) { const u = R0.u0 + (R0.u1 - R0.u0) * i / N; sh.lineTo(X(u), Y(u)); }
    sh.lineTo(X(R0.u1), 0); sh.lineTo(X(R0.u0), 0);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: R0.zHalf * 2, bevelEnabled: false, curveSegments: 1, steps: 1 });
    const rm = new THREE.MeshStandardMaterial({ color: '#4f7cc4', emissive: '#18407a', emissiveIntensity: 0.9, roughness: 0.22, metalness: 0.25, transparent: true, opacity: 0.92 });
    const ridge = new THREE.Mesh(geo, rm); ridge.position.z = R0.zc - R0.zHalf; g.add(ridge);
    const edge = (z, r0) => { const pts = []; for (let i = 0; i <= N; i++) { const u = R0.u0 + (R0.u1 - R0.u0) * i / N; pts.push(V(X(u), Y(u) + 0.006, z)); }
      const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 320, r0, 8, false), lineMat(DC.curve, 1.6)); g.add(tb); return tb; };
    edge(R0.zc + R0.zHalf + 0.004, 0.024); edge(R0.zc - R0.zHalf - 0.004, 0.014);
    // faint vertical graph lines on the front face
    for (let k = Math.ceil(R0.u0 * 2); k <= Math.floor(R0.u1 * 2); k++) { const u = k / 2, hgt = Y(u); if (hgt < 0.03) continue; const ln = new THREE.Mesh(new THREE.PlaneGeometry(0.008, hgt), new THREE.MeshBasicMaterial({ color: '#cfc6ff', transparent: true, opacity: k === 0 ? 0.5 : 0.18, toneMapped: false })); ln.position.set(X(u), hgt / 2, R0.zc + R0.zHalf + 0.003); g.add(ln); }
    const pP = halo(DC.P, 0.5, 0.6); pP.position.set(X(0), Y(0) + 0.03, R0.zc + R0.zHalf + 0.02); g.add(pP); W.dvRidgeP = pP;
  }

  // ================= dv_paper: giant graph paper (owner 2026-12-16: the opening on graph paper with x and y axes;
  // line 14 lying on it). Cream paper, blue grid (10 cm / 50 cm / 1 m), ink axes with arrows, ticks and numbers on
  // the floor and on a tall back wall, the MV curve drawn on the wall in pencil-blue. Lit material (takes the mood).
  {
    const g = (S.dv_paper = new THREE.Group());
    const tile = textTex('dvpaper|1', 1024, 1024, (c) => {
      c.fillStyle = '#fbf8f1'; c.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i <= 10; i++) { const x = Math.round(i * 102.4); const major = i % 10 === 0, mid = i % 5 === 0;
        c.strokeStyle = major ? 'rgba(84,132,206,0.95)' : mid ? 'rgba(110,156,222,0.75)' : 'rgba(140,182,232,0.55)'; c.lineWidth = major ? 7 : mid ? 4.5 : 2.4;
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 1024); c.stroke(); c.beginPath(); c.moveTo(0, x); c.lineTo(1024, x); c.stroke(); }
    });
    const mkPaper = (w, h) => { const t = tile.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w, h); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, metalness: 0.0 }); };
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), mkPaper(40, 40)); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0, 0); fl.receiveShadow = true; g.add(fl);
    const WZ = -7, wall = new THREE.Mesh(new THREE.PlaneGeometry(44, 18), mkPaper(44, 18)); wall.position.set(0, 9 - 0.0, WZ); g.add(wall);
    const ink = new THREE.MeshBasicMaterial({ color: '#2b3566' }), inkD = new THREE.MeshBasicMaterial({ color: '#2b3566', side: THREE.DoubleSide });
    const inkLabel = (text, h, italic = true) => {
      const px = 150, Wt = Math.max(200, Math.ceil(text.length * px * 0.66 + 60)), Ht = 200;
      const tex = textTex(`dvink|${text}|${italic}`, Wt, Ht, (c) => { c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `${italic ? 'italic ' : ''}700 ${px}px ${MFONT}`; c.fillStyle = '#2b3566'; c.fillText(text, Wt / 2, Ht / 2); });
      return new THREE.Mesh(new THREE.PlaneGeometry(h * Wt / Ht, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    };
    // wall axes: x axis at height YA, y axis at x = 0, unit 1 m
    const YA = 1.0, wz = WZ + 0.01;
    const bar = (w, h, x, y, z) => at(new THREE.Mesh(new THREE.PlaneGeometry(w, h), ink), x, y, z);
    g.add(bar(36, 0.05, 0, YA, wz)); g.add(bar(0.05, 15, 0, 7.5, wz));
    const arrow = (x, y, rot) => { const sh = new THREE.Shape(); sh.moveTo(0, 0.22); sh.lineTo(-0.13, -0.08); sh.lineTo(0.13, -0.08); sh.closePath(); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), inkD); m.position.set(x, y, wz + 0.002); m.rotation.z = rot; return m; };
    g.add(arrow(18, YA, -Math.PI / 2)); g.add(arrow(0, 15, 0));
    for (let i = -16; i <= 16; i++) { if (!i) continue; g.add(bar(0.035, 0.22, i, YA, wz + 0.001)); if (Math.abs(i) <= 9) g.add(at(inkLabel(String(i), 0.32, false), i, YA - 0.34, wz + 0.003)); }
    for (let j = 1; j <= 13; j++) { g.add(bar(0.22, 0.035, 0, YA + j, wz + 0.001)); if (j <= 9) g.add(at(inkLabel(String(j), 0.32, false), -0.32, YA + j, wz + 0.003)); }
    g.add(at(inkLabel('x', 0.55), 18.2, YA - 0.45, wz + 0.003)); g.add(at(inkLabel('y', 0.55), 0.45, 15.0, wz + 0.003)); g.add(at(inkLabel('O', 0.42), -0.32, YA - 0.36, wz + 0.003));
    // y = f(x) on the wall (2 m per unit, so the hill and valley read from the members' distance), pencil blue line
    const pts = []; for (let u = -2.6; u <= 2.6; u += 0.02) pts.push(V(u * 2, YA + (-(u ** 3) / 3 + u + 1) * 2, wz + 0.004));
    const fc = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, 0.035, 6, false), new THREE.MeshBasicMaterial({ color: '#c0507e' })); g.add(fc);
    g.add(at(inkLabel('y = f(x)', 0.5), 6.4, YA - 1.7, wz + 0.003));
    // floor axes: x axis along world x at z = ZA, y axis along z at x = 0 (ink tapes lying on the paper)
    const ZA = -1.6, fy = 0.003;
    const tape = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), ink); m.rotation.x = -Math.PI / 2; m.position.set(x, fy, z); return m; };
    g.add(tape(36, 0.05, 0, ZA)); g.add(tape(0.05, 22, 0, ZA + 9));
    for (let i = -12; i <= 12; i++) if (i) g.add(tape(0.035, 0.22, i, ZA));
    for (let j = -8; j <= 12; j++) if (j) g.add(tape(0.22, 0.035, 0, ZA + j));
    const flat = (m, x, z, rz = 0) => { m.rotation.set(-Math.PI / 2, 0, rz); m.position.set(x, fy + 0.001, z); return m; };
    g.add(flat(inkLabel('x', 0.5), 12.4, ZA + 0.4)); g.add(flat(inkLabel('O', 0.4), -0.3, ZA + 0.32));
    for (let i = -6; i <= 6; i++) if (i) g.add(flat(inkLabel(String(i), 0.3, false), i, ZA + 0.34));
    // a few soft pastel motes and a warm light so the paper is not flat
    const pl = new THREE.PointLight('#ffd9e8', 6, 14, 1.6); pl.position.set(-3, 4.5, 3); g.add(pl);
  }

  // ================= dv_class: sunset classroom with a chalk blackboard =================
  {
    const g = (S.dv_class = new THREE.Group());
    const wood = new THREE.MeshStandardMaterial({ color: '#b48a62', roughness: 0.55, metalness: 0.02 });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(16, 14), wood); fl.rotation.x = -Math.PI / 2; fl.position.z = 0.5; g.add(fl);
    for (let i = -8; i <= 8; i++) { const ln = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 14), new THREE.MeshBasicMaterial({ color: '#8d6a4a', transparent: true, opacity: 0.35 })); ln.rotation.x = -Math.PI / 2; ln.position.set(i * 0.5, 0.002, 0.5); g.add(ln); }
    const wallM = new THREE.MeshStandardMaterial({ color: '#efe2d4', roughness: 0.9 });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(16, 5), wallM); back.position.set(0, 2.5, -4); g.add(back);
    const right = new THREE.Mesh(new THREE.PlaneGeometry(14, 5), wallM); right.rotation.y = -Math.PI / 2; right.position.set(6, 2.5, 0.5); g.add(right);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(16, 14), new THREE.MeshStandardMaterial({ color: '#f4ece4', roughness: 1 })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 4.2, 0.5); g.add(ceil);
    for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, 0.22), new THREE.MeshBasicMaterial({ color: '#fff6ea', toneMapped: false })); l.position.set(0, 4.17, -2.5 + i * 2.4); g.add(l); }
    // left wall = big windows with the sunset outside (no wall pane: the sky shader is the window)
    const sky = new THREE.ShaderMaterial({ uniforms: {}, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: `varying vec2 vUv; void main(){ vec3 low = vec3(1.0, 0.72, 0.46), mid = vec3(1.0, 0.58, 0.62), top = vec3(0.52, 0.46, 0.82);
        vec3 c = mix(low, mid, smoothstep(0.1, 0.5, vUv.y)); c = mix(c, top, smoothstep(0.5, 1.0, vUv.y));
        float sun = exp(-pow(length((vUv - vec2(0.62, 0.26)) * vec2(2.4, 1.6)) * 3.0, 2.0)); c += vec3(1.0, 0.85, 0.6) * sun * 0.9;
        float bar = step(abs(fract(vUv.x * 5.0) - 0.5), 0.012) + step(abs(fract(vUv.y * 2.0) - 0.5), 0.01);
        c = mix(c, vec3(0.93, 0.9, 0.88), clamp(bar, 0.0, 1.0)); gl_FragColor = vec4(c * 1.1, 1.0); }` });
    const win = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.2), sky); win.rotation.y = Math.PI / 2; win.position.set(-6, 2.1, 0.5); g.add(win);
    // light shafts from the windows
    for (let i = 0; i < 5; i++) { const sh2 = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 6), new THREE.MeshBasicMaterial({ color: '#ffcf9e', transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }));
      sh2.position.set(-3.6, 2.0, -2.4 + i * 1.6); sh2.rotation.set(0, Math.PI / 2, -0.75); g.add(sh2); }
    // blackboard (canvas texture redrawn from the `board` event) + wooden frame + chalk tray
    const bw = 6.4, bh = 2.6, cv = document.createElement('canvas'); cv.width = 2560; cv.height = 1040;
    const btex = new THREE.CanvasTexture(cv); btex.colorSpace = THREE.SRGBColorSpace; btex.anisotropy = 8;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ map: btex, toneMapped: false })); board.position.set(0, 1.95, -3.96); g.add(board);
    const frameM = new THREE.MeshStandardMaterial({ color: '#8a6040', roughness: 0.6 });
    for (const [w0, h0, x0, y0] of [[bw + 0.16, 0.08, 0, 1.95 + bh / 2 + 0.04], [bw + 0.16, 0.08, 0, 1.95 - bh / 2 - 0.04], [0.08, bh, -bw / 2 - 0.04, 1.95], [0.08, bh, bw / 2 + 0.04, 1.95]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w0, h0, 0.06), frameM); b.position.set(x0, y0, -3.95); g.add(b); }
    const tray = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.04, 0.12), frameM); tray.position.set(0, 1.95 - bh / 2 - 0.08, -3.9); g.add(tray);
    W.dvBoard = { cv, ctx: cv.getContext('2d'), tex: btex, key: '' };
    // desks along the sides (never between the camera and the board)
    const deskM = new THREE.MeshStandardMaterial({ color: '#c9a27a', roughness: 0.5 }), legM = new THREE.MeshStandardMaterial({ color: '#7d828c', roughness: 0.4, metalness: 0.6 });
    for (const sx of [-1, 1]) for (let rI = 0; rI < 3; rI++) for (let cI = 0; cI < 2; cI++) {
      const x = sx * (3.1 + cI * 1.25), z = -1.6 + rI * 1.5, d = new THREE.Group();
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.6), deskM); top.position.y = 0.74; d.add(top);
      for (const [lx, lz] of [[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.74, 6), legM); l.position.set(lx, 0.37, lz); d.add(l); }
      const chair = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.42), deskM); chair.position.set(0, 0.45, 0.55); d.add(chair);
      d.position.set(x, 0, z); g.add(d);
    }
    const sunL = new THREE.PointLight('#ffb98a', 9, 14, 1.4); sunL.position.set(-5.2, 2.6, 0); g.add(sunL);
    const motes = drift(140, 33, [10, 3.6, 8], [0, 0.3, -0.5], ['#ffe2b8', '#fff0d8', '#ffd0dc'], 0.035); g.add(motes); W.dvPetC = motes;
  }

  // ================= shared: hero curve, hand thread, floor marks =================
  const hero = heroCurve(); hero.visible = false; W.scene.add(hero); W.dvHero = hero;
  const thread = rod('#fff0f8', 0.006); thread.visible = false; W.scene.add(thread);
  const spark = halo(DC.tan, 0.35, 0); W.scene.add(spark);
  const marks = {}; for (const [who, col] of [['seol', DC.P], ['bomi', DC.Q]]) { const m = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.4, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(1.3), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; W.scene.add(m); const d = halo(col, 0.9, 0); d.material.depthTest = true; W.scene.add(d); marks[who] = { m, d }; }

  const fadeU = (e, t, din = 0.4, dout = 0.4) => Math.min(smooth((t - e.t0) / din), smooth((e.t1 - t) / dout));
  const keyU = (v, t) => (v === undefined ? 0 : v === true ? 1 : typeof v === 'number' ? v : Array.isArray(v) ? (v.length === 2 && typeof v[0] === 'number' ? smooth((t - v[0]) / Math.max(0.01, v[1] - v[0])) : 0) : 0);
  function updateHero(t, o) {
    const { sw, camera, bp = 0 } = o;
    const act = sw.evAt('hc', t).filter((e) => !e.set || e.set === o.setName);
    const e = act.length ? act.reduce((x, y) => (y.t0 >= x.t0 ? y : x)) : null;
    hero.visible = !!e && !o.hide; if (!hero.visible) return;
    const U = hero.userData, s = e.s ?? 1.3, fa = fadeU(e, t, e.fin ?? 0.35, e.fout ?? 0.3);
    hero.position.set(...e.at); hero.rotation.set(0, e.yaw ?? 0, 0); hero.scale.setScalar(s);
    const dr = keyU(e.draw, t) || (e.draw ? 0 : 1);
    U.tube.geometry.setDrawRange(0, Math.floor(U.tube.geometry.index.count * clamp(e.draw ? dr : 1) / 3) * 3);
    U.tubeHalo.geometry.setDrawRange(0, Math.floor(U.tubeHalo.geometry.index.count * clamp(e.draw ? dr : 1) / 3) * 3);
    U.tube.material.opacity = fa; U.tube.material.color.set(DC.curve).multiplyScalar(1.3 + 0.1 * bp); U.tubeHalo.material.opacity = 0.13 * fa;
    U.axX.userData.set(V(-2.1, 0, -0.01), V(2.3, 0, -0.01), 0.2, 0.5 * fa * (e.axes === false ? 0 : 1)); U.axY.userData.set(V(0, -0.5, -0.01), V(0, 2.0, -0.01), 0.2, 0.5 * fa * (e.axes === false ? 0 : 1));
    // points P (a, f(a)) and Q (a + h, f(a + h)); h from the shared keys
    const a = e.a ?? A0, h = hAt(e.hk || [[0, 1.6]], t), b = a - h, ya = F(a), yb = F(b);   // Q left of P
    const near = 1 - clamp(Math.abs(h) / 0.5), merged = Math.abs(h) < 0.01;
    const pA = keyU(e.pts ?? true, t) * fa;
    U.P.position.set(a, ya, 0.01); U.Q.position.set(b, yb, 0.012);
    U.P.visible = pA > 0.003; U.Q.visible = pA > 0.003 && !merged;
    U.P.userData.core.material.opacity = pA; U.Q.userData.core.material.opacity = pA; U.P.userData.h.material.opacity = 0.7 * pA * (1 + 0.3 * bp); U.Q.userData.h.material.opacity = 0.7 * pA * (1 - 0.5 * near);
    const pulse = 1 + 0.12 * Math.sin(t * 3.0);
    U.P.scale.setScalar(pulse / s * 1.3); U.Q.scale.setScalar(pulse / s * 1.3);
    // secant (lilac → gold as Δx → 0)
    const secA = keyU(e.sec, t) * fa, m = Math.abs(h) < 1e-6 ? DF(a) : (ya - yb) / h, half = Math.abs(h) / 2 + (e.secExt ?? 0.9), cx = a - h / 2, cy = (ya + yb) / 2, ux = half / Math.sqrt(1 + m * m);
    const sc = new THREE.Color(DC.sec).lerp(new THREE.Color(DC.tan), near);
    U.sec.userData.set(V(cx - ux, cy - m * ux, 0.005), V(cx + ux, cy + m * ux, 0.005), 0.6 + 0.8 * near + 0.2 * bp, secA, sc);
    // tangent at P (gold), fades in by event key or as the points merge
    const tanA = Math.max(keyU(e.tan, t), e.autoTan === false ? 0 : smooth((0.06 - Math.abs(h)) / 0.05)) * fa, tl = (e.tanExt ?? 1.3) / Math.sqrt(1 + DF(a) * DF(a));
    U.tan.userData.set(V(a - tl, ya - DF(a) * tl, 0.006), V(a + tl, ya + DF(a) * tl, 0.006), 1.0 + 0.4 * bp, tanA);
    // Δx / Δy legs
    const lg = keyU(e.legs, t) * fa * clamp(Math.abs(h) / 0.08);
    U.dx.userData.set(V(b, yb, 0.004), V(a, yb, 0.004), 0.7, lg); U.dy.userData.set(V(a, yb, 0.004), V(a, ya, 0.004), 0.7, lg);
    // interior extremum: horizontal tangent at the local max x = 1
    const ex = keyU(e.ext, t) * fa;
    U.ext.userData.set(V(XMAX - 0.7, F(XMAX), 0.007), V(XMAX + 0.7, F(XMAX), 0.007), 1.2 + 0.3 * bp, ex);
    U.X.position.set(XMAX, F(XMAX), 0.012); U.X.visible = ex > 0.003; U.X.userData.core.material.opacity = ex; U.X.userData.h.material.opacity = 0.8 * ex; U.X.scale.setScalar(pulse / s * 1.4);
    // merge flash when Q reaches P
    const mt = e.mergeAt; const fl = mt !== undefined && t >= mt - 0.1 ? smooth((t - mt + 0.1) / 0.1) * Math.exp(-Math.max(0, t - mt) * 2.2) : 0;
    U.flash.position.set(a, ya, 0.02); U.flash.scale.setScalar((0.6 + 1.6 * fl) / s * 1.3); U.flash.material.opacity = 0.9 * fl * fa;
    // limit rings converging on P
    const rg = keyU(e.rings, t) * fa;
    U.rings.forEach((ring, i) => { const ph = ((t * 0.55 + i / U.rings.length) % 1), R0 = 1.2 * (1 - ph) + 0.06; ring.position.set(a, ya, 0.0); ring.scale.setScalar(R0); ring.material.opacity = rg * 0.6 * Math.sin(ph * Math.PI); ring.visible = rg > 0.003; });
    // labels (in the curve plane, facing the front); scaled so they read at the same size whatever s is
    const lab = keyU(e.labels ?? true, t) * fa, ls = 1.3 / s;
    const L = U.labs; const setL = (k, x, y, aL) => { L[k].position.set(x, y, 0.02); L[k].scale.setScalar(ls); L[k].material.opacity = aL; L[k].visible = aL > 0.003; };
    setL('P', a + 0.22, ya + 0.24, lab * pA); setL('Q', b - 0.22, yb + 0.24, lab * pA * (1 - near));
    setL('dx', (a + b) / 2, yb - 0.2, lab * lg); setL('dy', a + 0.28, (ya + yb) / 2, lab * lg);
    setL('ext', XMAX, F(XMAX) + 0.32, lab * ex);
    setL('sec', cx + ux * 0.7 + 0.1, cy + m * ux * 0.7 + 0.24, lab * secA * (1 - near) * (e.secLabel ? 1 : 0)); setL('tan', a + tl * 0.8, ya + DF(a) * tl * 0.8 + 0.26, lab * tanA * (e.tanLabel ? 1 : 0));
    void camera;
  }
  function update(name, t, o) {
    const { sw, bp = 0, envT = t } = o;
    for (const gr of [W.dvGridT]) gr.material.uniforms.beat.value = bp;
    for (const p of [W.dvPetS, W.dvPetG, W.dvPetX, W.dvPetC]) { p.material.uniforms.time.value = envT; p.material.uniforms.px.value = (o.H || 1080) / 1080; }
    if (name === 'dv_stairs') {
      const e = sw.evLast('stairline', t), St = STAIR;
      const u = e && t < e.t1 ? fadeU(e, t, 0.5, 0.5) : 0;
      const k0 = St.rise / St.run, xa = St.x0 - 0.5, xb = St.x0 + (St.n - 1) * St.run + 0.5;   // line through the nosings: slope rise/run
      W.dvStairLine.userData.set(V(xa, St.rise + k0 * (xa - St.x0) + 0.02, St.zHalf + 0.02), V(xb, St.rise + k0 * (xb - St.x0) + 0.02, St.zHalf + 0.02), 0.8, u, null);
      W.dvNosings.forEach((n, k) => { n.material.opacity = 0.7 + 0.3 * Math.sin(envT * 1.4 - k * 0.5); });
    }
    if (name === 'dv_hall') {
      const pe = sw.evLast('panels', t), ne = sw.evLast('nest', t);
      const pu = pe && t < pe.t1 ? fadeU(pe, t, 0.5, 0.4) : 0, join = pe && pe.join !== undefined ? smooth((t - pe.join) / 0.8) : 0;
      W.dvPanels.pf.visible = W.dvPanels.pg.visible = pu > 0.003;
      W.dvPanels.pf.position.x = -1.6 + 0.75 * join; W.dvPanels.pg.position.x = 1.6 - 0.75 * join;
      for (const pn of [W.dvPanels.pf, W.dvPanels.pg]) { pn.scale.setScalar(0.85 + 0.15 * pu); pn.children.forEach((ch) => { if (ch.material) ch.material.opacity = pu; else if (ch.userData.set) ch.userData.set(...ch.userData.pq, 0.6 + 0.6 * join + 0.2 * bp, pu); }); }
      const nu = ne && t < ne.t1 ? fadeU(ne, t, 0.5, 0.4) : 0, hiO = ne && ne.outer !== undefined ? Math.exp(-Math.max(0, t - ne.outer) * 1.5) * (t >= ne.outer ? 1 : 0) : 0, hiI = ne && ne.inner !== undefined ? Math.exp(-Math.max(0, t - ne.inner) * 1.5) * (t >= ne.inner ? 1 : 0) : 0;
      W.dvNest.nO.visible = W.dvNest.nI.visible = nu > 0.003;
      W.dvNest.nO.children.forEach((ch) => { if (ch.material) ch.material.opacity = nu; else if (ch.userData.set) ch.userData.set(...ch.userData.pq, 0.5 + 1.4 * hiO + 0.2 * bp, nu); });
      W.dvNest.nI.children.forEach((ch) => { if (ch.material) ch.material.opacity = nu; else if (ch.userData.set) ch.userData.set(...ch.userData.pq, 0.5 + 1.4 * hiI + 0.2 * bp, nu * smooth((t - (ne ? ne.t0 + 0.4 : 0)) / 0.5)); });
    }
    if (name === 'dv_stage') {
      W.dvCols.forEach((b) => { b.material.uniforms.time.value = envT; b.material.uniforms.amt.value = 0.35 + 0.25 * bp; });
      W.dvStageRings.forEach((rg, i) => { rg.material.opacity = 0.3 + 0.2 * Math.sin(envT * 0.8 + i) + 0.15 * bp; });
      const te = sw.evLast('tbeam', t);
      const u = te && t < te.t1 ? fadeU(te, t, te.fin ?? 0.8, 0.5) : 0;
      if (te && u > 0) { const c0 = V(...te.at), d = V(1, DF(A0), 0).normalize(); const L = (te.L ?? 14) * smooth((t - te.t0) / (te.grow ?? 1.0)); W.dvTBeam.userData.set(c0.clone().addScaledVector(d, -L / 2), c0.clone().addScaledVector(d, L / 2), 1.2 + 0.4 * bp, u); }
      else W.dvTBeam.visible = false;
    }
    if (name === 'dv_class') {
      const be = sw.evAt('board', t)[0], B = W.dvBoard, key = be ? `${be.t0}|${Math.round(t * 30)}` : 'blank';
      if (key !== B.key) {
        B.key = key; const c = B.ctx, Wc = B.cv.width, Hc = B.cv.height;
        const gr = c.createRadialGradient(Wc * 0.5, Hc * 0.45, Hc * 0.2, Wc * 0.5, Hc * 0.5, Wc * 0.7); gr.addColorStop(0, '#1a3029'); gr.addColorStop(1, '#0e1c18');   // owner: darker board so the chalk reads
        c.globalAlpha = 1; c.filter = 'none'; c.fillStyle = gr; c.fillRect(0, 0, Wc, Hc);
        c.fillStyle = 'rgba(255,255,255,0.025)'; for (let i = 0; i < 9; i++) c.fillRect(Wc * (0.08 + 0.1 * i), Hc * (0.15 + 0.07 * (i % 3)), Wc * 0.12, Hc * 0.05);   // eraser smudges
        if (be && be.card) { c.save(); c.globalAlpha = Math.min(1, (t - be.t0) / 0.4); drawCardOn(c, Wc, Hc, t, { t0: be.t0, t1: be.t1, ...be.card }); c.restore(); }
        B.tex.needsUpdate = true;
      }
    }
    if (name === 'dv_stage' && W.dvRidgeP) W.dvRidgeP.material.opacity = 0.45 + 0.25 * Math.sin(envT * 2.0) + 0.2 * bp;
    const pulseE = sw.evLast('floorpulse', t); if (W.dvGridT) W.dvGridT.material.uniforms.pulse.value = pulseE && t < pulseE.t0 + 3 ? (t - pulseE.t0) * 5 : -1;
    updateHero(t, { ...o, setName: name });
  }
  // after the members are posed: hand thread and floor point marks follow the bodies
  function post(name, t, o) {
    const { sw, idols, bp = 0 } = o;
    const te = sw.evAt('thread', t)[0];
    if (te && idols && !o.hide) {
      const A = sw.pos(te.a, idols), B = sw.pos(te.b, idols), u = fadeU(te, t, 0.5, 0.4);
      const d = A.distanceTo(B);
      thread.userData.set(A, B, 0.6 + 0.6 * bp + (d < 0.08 ? 0.8 : 0), u * clamp((d - 0.03) / 0.08) * (te.amt ?? 0.8));
      const ct = te.touch; const k = ct !== undefined && t >= ct - 0.12 ? smooth((t - ct + 0.12) / 0.12) * Math.exp(-Math.max(0, t - ct) * 2.5) : 0;   // short attack: no one-frame flash
      spark.position.copy(A).add(B).multiplyScalar(0.5); spark.material.opacity = 0.9 * k * u; spark.scale.setScalar(0.25 + 0.5 * k);
    } else { thread.visible = false; spark.material.opacity = 0; }
    const me = sw.evAt('marks', t)[0];
    for (const [who, mk] of Object.entries(marks)) {
      const on = me && idols && idols[who] && !o.hide && (!me.who || me.who.includes(who));
      if (!on) { mk.m.material.opacity = 0; mk.d.material.opacity = 0; mk.m.visible = mk.d.visible = false; continue; }
      const u = fadeU(me, t, 0.6, 0.5), rp = idols[who].root.position;
      mk.m.visible = mk.d.visible = true; mk.m.position.set(rp.x, rp.y + 0.012, rp.z); mk.d.position.set(rp.x, rp.y + 0.03, rp.z);
      mk.m.material.opacity = 0.75 * u * (1 + 0.2 * bp); mk.d.material.opacity = 0.35 * u; mk.m.scale.setScalar(1 + 0.05 * Math.sin(t * 2.2));
    }
  }
  return { update, post, ground: (set, x, z) => (set === 'dv_stairs' ? stairHeight(x, z) : 0) };   // the ridge uses its own ground key
}
