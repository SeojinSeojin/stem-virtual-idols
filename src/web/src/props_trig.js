// UP & DOWN (삼각함수): the geometry world (docs/SINCOS_DIRECTION.md). Members face +z, sets recede to −z.
// Colour code (same as hud_trig.js): 높이/opposite/sin rose, 밑변/adjacent/cos sky blue, 빗변 white, tan + angle gold.
// Sets (anchor at the origin):
//   tr_crystal : night-blue crystal geometry stage (hook / definitions): reflective floor with a glowing triangle
//                lattice, receding luminous triangle frames, slow crystal shards, thin vertical light lines
//   tr_hall    : the special-angle memory hall (rap): pearl-white floor, a soft lilac cyclorama, three upright
//                right-triangle portals with the SAME hypotenuse at 30°, 45°, 60° (their heights grow and their
//                bases shrink: sin ↑ cos ↓ is built into the room), floating glass tetrahedra
//   tr_stage   : the UP & DOWN stage (final hook): reflective floor, a giant quarter-circle arc (radius = the
//                hero triangle's hypotenuse), rising rose light columns (left) and falling blue columns (right),
//                a floor ring that closes on "= 1"
// Shared objects (any set): the HERO TRIANGLE (event `tri`: position, hypotenuse length, θ or a θ sweep, draw-in,
// labels; `trihi`: light one side), 3-D math tiles (`words` of kind 'math'), light beams (`beams`), ring (`ring`).
// Everything is a pure function of time t.
import * as THREE from 'three';
import { box, std, glow, V, TAU } from './props.js';
import { glowTex, textTex } from './songworld.js';
import { rng } from './nn.js';
import { lay, TC, R as MR, Fr, Sq, St, G as MG } from './hud_trig.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const FONT = "Pretendard, 'Noto Sans CJK KR', 'DejaVu Sans', sans-serif";
const MFONT = "'Noto Serif', 'DejaVu Serif', Pretendard, serif";
const DEG = Math.PI / 180;
const COLS = { opp: TC.sin, adj: TC.cos, hyp: TC.hyp, ang: TC.ang, tan: TC.tan };
function halo(color, s, op = 0.6) { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); h.scale.setScalar(s); return h; }
const lineMat = (color, k = 1.6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false, transparent: true });

// glowing rod between two points (unit cylinder rescaled each frame)
function rod(color, r = 0.02) {
  const g = new THREE.Group(); const mat = lineMat(color, 1.6);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 12, 1), mat); g.add(m);
  const hl = new THREE.Mesh(new THREE.CylinderGeometry(r * 3.2, r * 3.2, 1, 12, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); g.add(hl);
  g.userData.base = new THREE.Color(color); g.userData.mat = mat; g.userData.hl = hl;
  g.userData.set = (a, b, k = 1, glowK = 1) => {
    const d = b.clone().sub(a), L = d.length() * clamp(k);
    g.visible = L > 1e-3; if (!g.visible) return;
    g.position.copy(a).addScaledVector(d.normalize(), L / 2); g.quaternion.setFromUnitVectors(V(0, 1, 0), d);
    m.scale.set(1, L, 1); hl.scale.set(1, L, 1);
    mat.color.copy(g.userData.base).multiplyScalar(1.2 + 1.6 * glowK); hl.material.opacity = 0.1 + 0.25 * glowK;
  };
  return g;
}
// flat text label (Korean big + small English line), additive glow
function label2(ko, en, color, h = 0.22) {
  const px = 120, W = 760, H = en ? 250 : 170;
  const tex = textTex(`trl|${ko}|${en}|${color}`, W, H, (c) => {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${px}px ${FONT}`; c.shadowColor = color; c.shadowBlur = 26; c.fillStyle = color; c.fillText(ko, W / 2, 85);
    c.shadowBlur = 0; c.fillStyle = 'rgba(255,255,255,0.92)'; c.fillText(ko, W / 2, 85);
    if (en) { c.font = `600 58px ${FONT}`; c.shadowColor = color; c.shadowBlur = 12; c.fillStyle = color; c.fillText(en, W / 2, 200); }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(h * W / 170, h * H / 170), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
  return m;
}
function thetaLabel(text, color, h = 0.24) {
  const W = 400, H = 200;
  const tex = textTex(`trt|${text}|${color}`, W, H, (c) => { c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `italic 800 130px ${MFONT}`; c.shadowColor = color; c.shadowBlur = 24; c.fillStyle = color; c.fillText(text, W / 2, H / 2); c.shadowBlur = 0; c.fillStyle = 'rgba(255,250,235,0.9)'; c.fillText(text, W / 2, H / 2); });
  return new THREE.Mesh(new THREE.PlaneGeometry(h * 2, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
}

// ---------------- 3-D math tiles (songworld words of kind 'math') ----------------
// w.expr: '√1' '√2' '√3' '√1/2' '√2/2' '√3/2' '√3/3' '1' '30°' 'sin' 'cos' 'tan' 'sinθ' ... ; w.color: rose|blue|gold|white
const EXPR = {
  '√1': Sq('1'), '√2': Sq('2'), '√3': Sq('3'), '√1/2': Fr(Sq('1'), '2'), '√2/2': Fr(Sq('2'), '2'), '√3/2': Fr(Sq('3'), '2'), '√3/3': Fr(Sq('3'), '3'), '1': '1',
  sin: St('sin', { w: 800 }), cos: St('cos', { w: 800 }), tan: St('tan', { w: 800 }),
  'sinθ': MR(St('sin', { w: 800 }), MG(0.15), St('θ', { it: true })), 'cosθ': MR(St('cos', { w: 800 }), MG(0.15), St('θ', { it: true })), 'tanθ': MR(St('tan', { w: 800 }), MG(0.15), St('θ', { it: true })),
  '30°': '30°', '45°': '45°', '60°': '60°', '÷2': '÷ 2', '= 1': '= 1', 'up': 'UP', 'down': 'DOWN',
};
export const TILECOL = { rose: TC.sin, blue: TC.cos, gold: TC.tan, white: TC.hyp };
function mathTile(expr, colorName, glass = true) {
  const col = TILECOL[colorName] || colorName || '#ffffff';
  const node = EXPR[expr] ?? expr, size = 150;
  const g0 = document.createElement('canvas').getContext('2d'); const L = lay(g0, node, size, { color: col, a: 1, w: 800 });
  const W = Math.ceil(Math.max(L.w + 120, glass ? 260 : 120)), H = Math.ceil(L.a + L.d + 110);
  const tex = textTex(`trm|${expr}|${col}|${glass}`, W, H, (c) => {
    if (glass) { c.fillStyle = 'rgba(14,12,40,0.9)';   // near-opaque ink glass: readable on the pearl-white hall too
      c.beginPath(); c.roundRect(6, 6, W - 12, H - 12, 40); c.fill(); c.strokeStyle = col; c.lineWidth = 7; c.shadowColor = col; c.shadowBlur = 22; c.stroke(); c.shadowBlur = 0; }
    const L2 = lay(c, node, size, { color: col, a: 1, w: 800, glow: 0.6 }); L2.draw((W - L2.w) / 2, H / 2 + (L2.a - L2.d) / 2);
    const L3 = lay(c, node, size, { color: 'rgba(255,255,255,0.35)', a: 1, w: 800 }); L3.draw((W - L3.w) / 2, H / 2 + (L3.a - L3.d) / 2);
  });
  return [tex, W / H];
}

// ---------------- the hero triangle ----------------
// local frame: A (θ vertex) at the origin, base along +x, height along +y; L = hypotenuse length.
function heroTriangle() {
  const g = new THREE.Group();
  const sides = { adj: rod(COLS.adj, 0.022), opp: rod(COLS.opp, 0.022), hyp: rod(COLS.hyp, 0.022) };
  Object.values(sides).forEach((s) => g.add(s));
  const arcPts = 48, arcGeo = new THREE.BufferGeometry(); arcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(arcPts * 3), 3));
  const arc = new THREE.Line(arcGeo, new THREE.LineBasicMaterial({ color: new THREE.Color(COLS.ang).multiplyScalar(1.8), toneMapped: false, transparent: true })); g.add(arc);
  const sqGeo = new THREE.BufferGeometry(); sqGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  const sq = new THREE.Line(sqGeo, new THREE.LineBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(1.3), toneMapped: false, transparent: true })); g.add(sq);
  // quarter circle traced by the hypotenuse tip (unit-hypotenuse view)
  const qGeo = new THREE.BufferGeometry(); qGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(97 * 3), 3));
  const quarter = new THREE.Line(qGeo, new THREE.LineBasicMaterial({ color: new THREE.Color('#e8e4ff').multiplyScalar(1.2), toneMapped: false, transparent: true, opacity: 0.6 })); g.add(quarter);
  const tip = halo('#ffffff', 0.25, 0.0); g.add(tip);
  const fill = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#9fb4ff', transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); g.add(fill);
  fill.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  const labs = { opp: label2('높이', 'opposite', COLS.opp), adj: label2('밑변', 'adjacent', COLS.adj), hyp: label2('빗변', 'hypotenuse', COLS.hyp) };
  Object.values(labs).forEach((l) => g.add(l));
  const th = thetaLabel('θ', COLS.ang); g.add(th);
  const thDeg = {}; for (const d of [30, 45, 60]) { thDeg[d] = thetaLabel(`${d}°`, COLS.ang, 0.2); g.add(thDeg[d]); }
  // fn words (sin / cos / tan) that light up in the opening
  const fnw = { sin: label2('sin', null, TC.sin, 0.3), cos: label2('cos', null, TC.cos, 0.3), tan: label2('tan', null, TC.tan, 0.3) };
  Object.values(fnw).forEach((l) => g.add(l));
  g.userData = { sides, arc, sq, quarter, tip, fill, labs, th, thDeg, fnw };
  return g;
}

// ---------------- sets ----------------
function lattice(R0, color, amt = 1) { // glowing triangle lattice on the floor (additive)
  return new THREE.Mesh(new THREE.CircleGeometry(R0, 96), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { col: { value: new THREE.Color(color) }, col2: { value: new THREE.Color(TC.sin) }, amt: { value: amt }, beat: { value: 0 }, ring: { value: -1 }, time: { value: 0 } },
    vertexShader: 'varying vec2 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec2 vW; uniform vec3 col, col2; uniform float amt, beat, ring, time;
      void main(){
        vec2 p = vW * 0.9;
        // three line families at 0°, 60°, 120° make an equilateral-triangle lattice
        float a = p.y; float b = dot(p, vec2(0.8660, 0.5)); float c = dot(p, vec2(-0.8660, 0.5));
        float la = 1.0 - smoothstep(0.0, fwidth(a) * 1.4, abs(fract(a) - 0.5) - 0.48);
        float lb = 1.0 - smoothstep(0.0, fwidth(b) * 1.4, abs(fract(b) - 0.5) - 0.48);
        float lc = 1.0 - smoothstep(0.0, fwidth(c) * 1.4, abs(fract(c) - 0.5) - 0.48);
        float l = max(la, max(lb, lc));
        float d = length(vW);
        float fade = exp(-d * 0.11);
        float rr = ring >= 0.0 ? exp(-pow((d - ring) * 3.0, 2.0)) : 0.0;
        vec3 cc = col * l * (0.16 + 0.12 * beat) * fade + col2 * rr * 0.9 + col * exp(-d * 0.6) * 0.04;
        gl_FragColor = vec4(cc * amt, 1.0);
      }`,
  }));
}
function triFrame(w, h, color, r = 0.018) { // isosceles triangle outline (apex up) as glowing rods
  const g = new THREE.Group(); const A = V(-w / 2, 0, 0), B = V(w / 2, 0, 0), C = V(0, h, 0);
  for (const [p, q] of [[A, B], [B, C], [C, A]]) { const s = rod(color, r); s.userData.set(p, q, 1, 0.35); g.add(s); }
  return g;
}
function rightFrame(L, deg, r = 0.03) { // right-triangle portal: θ at bottom-left, hypotenuse L
  const g = new THREE.Group(), c = Math.cos(deg * DEG), s = Math.sin(deg * DEG);
  const A = V(0, 0, 0), B = V(L * c, 0, 0), C = V(L * c, L * s, 0);
  const sides = { adj: rod(COLS.adj, r), opp: rod(COLS.opp, r), hyp: rod(COLS.hyp, r) };
  sides.adj.userData.set(A, B, 1, 0.4); sides.opp.userData.set(B, C, 1, 0.4); sides.hyp.userData.set(A, C, 1, 0.4);
  Object.values(sides).forEach((x) => g.add(x));
  const pts = []; for (let k = 0; k <= 24; k++) { const a = deg * DEG * k / 24; pts.push(V(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.01)); }
  g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: new THREE.Color(COLS.ang).multiplyScalar(1.8), toneMapped: false })));
  const q = 0.16; g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(L * c - q, 0, 0.01), V(L * c - q, q, 0.01), V(L * c, q, 0.01)]), new THREE.LineBasicMaterial({ color: '#ffffff', toneMapped: false })));
  const lab = thetaLabel(`${deg}°`, COLS.ang, 0.34); lab.position.set(0.72, 0.2, 0.02); g.add(lab);
  const pane = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([A, B, C]), new THREE.MeshBasicMaterial({ color: '#c9c4ff', transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide })); g.add(pane);
  g.userData = { sides, lab, pane, A, B, C };
  return g;
}
// vertical light columns whose bright segments travel up (dir +1) or down (dir −1)
function beam(color, h, dir, w = 0.06, seed = 0) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
    uniforms: { col: { value: new THREE.Color(color) }, time: { value: 0 }, amt: { value: 0.3 }, dir: { value: dir }, seed: { value: seed } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `varying vec2 vUv; uniform vec3 col; uniform float time, amt, dir, seed;
      void main(){ float x = abs(vUv.x - 0.5) * 2.0; float core = exp(-x * x * 8.0);
        float ph = fract(vUv.y * 2.2 - dir * time * 0.55 + seed); float seg = smoothstep(0.0, 0.12, ph) * (1.0 - smoothstep(0.35, 0.6, ph));
        float fade = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.85, 1.0, vUv.y));
        gl_FragColor = vec4(col * core * (0.25 + 1.6 * seg) * fade * amt, 1.0); }`,
  }));
}

const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
export function buildTrig(W) {
  const r = rng(4040), S = W.sets;
  Object.assign(W.envMap, { tr_crystal: 'black', tr_hall: 'white', tr_stage: 'black' });
  Object.assign(W.bloomMap, { tr_crystal: 0.95, tr_hall: 1.35, tr_stage: 0.95 });
  // No mirror floor in any trig set: a planar Reflector shows the underside of the skirts (Q1 coverage scan found the
  // shorts zone in the floor reflection). Dark glossy floors instead: environment sheen, no mirrored image.
  W.floorMap = {};
  const gloss = (R0, col) => { const m = new THREE.Mesh(new THREE.CircleGeometry(R0, 96), new THREE.MeshStandardMaterial({ color: col, roughness: 0.32, metalness: 0.55 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.0; return m; };

  // ================= tr_crystal =================
  {
    const g = (S.tr_crystal = new THREE.Group());
    g.add(gloss(40, '#0b1030')); const lat = lattice(26, '#7fa8ff', 1); lat.rotation.x = -Math.PI / 2; lat.position.y = 0.004; g.add(lat); W.trLatC = lat;
    // receding luminous triangle frames (apex up), alternating colours
    const cols = ['#9fb8ff', TC.sin, '#ffffff', TC.cos, '#c9a8ff', TC.sin];
    for (let i = 0; i < 4; i++) { // set back behind the hero triangle and dimmed so the lesson triangle reads first
      const f = triFrame(10 + i * 3.4, 7.2 + i * 2.6, cols[i], 0.026 + i * 0.008); f.position.set(0, 0.0, -8.5 - i * 4.2);
      f.children.forEach((rd) => { rd.userData.mat.color.multiplyScalar(0.45); rd.userData.hl.material.opacity *= 0.5; }); g.add(f);
    }
    // crystal shards (glass octahedra/tetrahedra with glowing edges), never in the dance area
    const shards = [];
    for (let i = 0; i < 26; i++) {
      const geo = r() < 0.5 ? new THREE.OctahedronGeometry(0.18 + r() * 0.45) : new THREE.TetrahedronGeometry(0.2 + r() * 0.5);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#8fa8ff', roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.32, emissive: '#2a3a8a', emissiveIntensity: 0.5 }));
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: new THREE.Color(r() < 0.5 ? TC.cos : TC.sin).multiplyScalar(1.4), toneMapped: false, transparent: true, opacity: 0.85 }));
      m.add(e);
      let x, z; do { x = (r() - 0.5) * 22; z = -2 - r() * 16; } while (Math.abs(x) < 3.2 && z > -5);
      m.position.set(x, 0.8 + r() * 5.5, z); m.userData.sp = [(r() - 0.5) * 0.6, (r() - 0.5) * 0.4, r() * 6]; g.add(m); shards.push(m);
    }
    W.anim.push((t) => shards.forEach((m) => { const [a, b, p] = m.userData.sp; m.rotation.set(t * a + p, t * b + p * 0.7, 0); m.position.y += Math.sin(t * 0.5 + p) * 0.0008; }));
    // thin vertical light lines far behind
    for (let i = 0; i < 16; i++) { const b = beam(i % 2 ? TC.cos : '#b9a8ff', 14, i % 3 ? 1 : -1, 0.05, r()); b.position.set(-16 + i * 2.1 + (r() - 0.5), 7, -18 - r() * 4); b.material.uniforms.amt.value = 0.22; g.add(b); W.anim.push((t) => { b.material.uniforms.time.value = t; }); }
    g.add(at(halo('#5a6cff', 26, 0.22), 0, 3, -22));
  }

  // ================= tr_hall =================
  {
    const g = (S.tr_hall = new THREE.Group());
    const fl = new THREE.Mesh(new THREE.CircleGeometry(30, 96), new THREE.MeshStandardMaterial({ color: '#ece8f7', roughness: 0.22, metalness: 0.05 }));
    fl.rotation.x = -Math.PI / 2; g.add(fl);
    const lat = lattice(18, '#9a8cff', 0.55); lat.rotation.x = -Math.PI / 2; lat.position.y = 0.004; lat.material.blending = THREE.NormalBlending; lat.material.transparent = true;
    lat.material.fragmentShader = lat.material.fragmentShader.replace('gl_FragColor = vec4(cc * amt, 1.0);', 'gl_FragColor = vec4(col * 0.85, clamp(length(cc) * amt * 2.2, 0.0, 0.55));');
    g.add(lat); W.trLatH = lat;
    // cyclorama: curved wall with a soft lilac-to-white gradient
    const cyc = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 14, 96, 1, true, Math.PI * 0.62, Math.PI * 0.76), new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: {}, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: 'varying vec2 vUv; void main(){ vec3 a = vec3(0.97,0.96,1.0), b = vec3(0.80,0.78,0.97), c = vec3(1.0,0.86,0.93); vec3 col = mix(a, b, smoothstep(0.05, 0.9, vUv.y)); col = mix(col, c, 0.25 * exp(-pow((vUv.x - 0.5) * 3.0, 2.0)) * (1.0 - vUv.y)); gl_FragColor = vec4(col, 1.0); }' }));
    cyc.position.set(0, 6.9, 0); g.add(cyc);
    // three portals: same hypotenuse, θ = 30°, 45°, 60° (height = L sin θ grows, base = L cos θ shrinks)
    const Lh = 2.9, portals = {};
    [[30, -3.3], [45, -0.55], [60, 2.15]].forEach(([deg, x0]) => { const p = rightFrame(Lh, deg, 0.032); p.position.set(x0, 0.02, -3.0); g.add(p); portals[deg] = p; });
    W.trPortals = portals;
    // floating glass tetrahedra (pale)
    const tets = [];
    for (let i = 0; i < 18; i++) {
      const geo = new THREE.TetrahedronGeometry(0.15 + r() * 0.35);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: r() < 0.5 ? '#ffd0e6' : '#cfe3ff', roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.55 }));
      let x, z; do { x = (r() - 0.5) * 18; z = -1 - r() * 10; } while (Math.abs(x) < 4.5 && z > -4.6);
      m.position.set(x, 0.6 + r() * 4.2, z); m.userData.sp = [(r() - 0.5) * 0.5, (r() - 0.5) * 0.5, r() * 6]; g.add(m); tets.push(m);
    }
    W.anim.push((t) => tets.forEach((m) => { const [a, b, p] = m.userData.sp; m.rotation.set(t * a + p, t * b, p); }));
    const lamp = new THREE.PointLight('#ffe6f2', 6, 14, 1.6); lamp.position.set(0, 4.5, 1.5); g.add(lamp);
  }

  // ================= tr_stage =================
  {
    const g = (S.tr_stage = new THREE.Group());
    g.add(gloss(40, '#120a2a')); const lat = lattice(28, '#8f9cff', 1); lat.rotation.x = -Math.PI / 2; lat.position.y = 0.004; g.add(lat); W.trLatS = lat;
    // giant quarter-circle arc behind (centre at the θ vertex of the big triangle)
    const ARC = { c: V(-4.4, 0.02, -5.5), R: 7.2 };
    const apts = []; for (let k = 0; k <= 96; k++) { const a = (Math.PI / 2) * k / 96; apts.push(V(ARC.c.x + Math.cos(a) * ARC.R, ARC.c.y + Math.sin(a) * ARC.R, ARC.c.z)); }
    const arcTube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(apts), 200, 0.035, 8, false), lineMat('#e6e2ff', 1.4)); g.add(arcTube);
    const arcHalo = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(apts), 200, 0.16, 8, false), new THREE.MeshBasicMaterial({ color: '#a99cff', transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); g.add(arcHalo);
    W.trArc = { ...ARC, tube: arcTube, halo: arcHalo };
    // rising rose columns (left) and falling blue columns (right)
    const up = [], dn = [];
    for (let i = 0; i < 9; i++) { const b = beam(TC.sin, 9 + r() * 4, 1, 0.09, r()); b.position.set(-3.2 - i * 0.85, 4.5, -2.5 - (i % 3) * 1.4 - r()); g.add(b); up.push(b); }
    for (let i = 0; i < 9; i++) { const b = beam(TC.cos, 9 + r() * 4, -1, 0.09, r()); b.position.set(3.2 + i * 0.85, 4.5, -2.5 - (i % 3) * 1.4 - r()); g.add(b); dn.push(b); }
    W.trBeams = { up, dn };
    // floor ring (the "= 1" ring) around the performers
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.04, 128), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(1.6), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.012, 1.25); g.add(ring);
    const ringHalo = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.14, 128), new THREE.MeshBasicMaterial({ color: '#c8bcff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }));
    ringHalo.rotation.x = -Math.PI / 2; ringHalo.position.copy(ring.position); g.add(ringHalo);
    W.trRing = { ring, ringHalo };
    // a few soft back glows + distant crystal stars
    g.add(at(halo('#ff7eb8', 18, 0.16), -9, 4, -16)); g.add(at(halo('#6fb4ff', 18, 0.16), 9, 4, -16));
    for (let i = 0; i < 40; i++) { const s = halo(r() < 0.5 ? '#ffd6ea' : '#d6e8ff', 0.2 + r() * 0.35, 0.7); s.position.set((r() - 0.5) * 40, 2 + r() * 14, -14 - r() * 14); g.add(s); }
  }

  // ================= hero triangle (shared, world space) =================
  const hero = heroTriangle(); hero.visible = false; W.scene.add(hero); W.trHero = hero;

  // ================= update =================
  const last = (sw, type, t) => sw.evLast(type, t);
  const evU = (e, t, a = 'draw') => (e && e[a] ? smooth((t - e[a][0]) / Math.max(0.01, e[a][1] - e[a][0])) : 1);
  function updateHero(t, o) {
    const { sw, camera, bp = 0 } = o;
    const act = sw.evAt('tri', t); const e = act.length ? act.reduce((x, y) => (y.t0 >= x.t0 ? y : x)) : null;   // latest-started wins
    hero.visible = !!e && (!e.set || e.set === o.setName) && !o.hide;
    if (!hero.visible) return;
    const U = hero.userData, L = e.L ?? 2.6;
    let deg = e.theta ?? 37;
    if (e.sweep) deg = e.sweep[2] + (e.sweep[3] - e.sweep[2]) * smooth((t - e.sweep[0]) / (e.sweep[1] - e.sweep[0]));
    if (e.steps) for (const [ts, d] of e.steps) if (t >= ts) deg = d;   // stepped angles (30 → 45 → 60)
    if (e.glide) { // smooth step changes: [[t, deg], ...] eased over 0.35 s
      let d0 = e.glide[0][1]; for (const [ts, d] of e.glide) { if (t >= ts) { const u = smooth((t - ts) / 0.35); deg = d0 + (d - d0) * u; d0 = d; } }
    }
    const th = deg * DEG, c = Math.cos(th), s = Math.sin(th);
    hero.position.set(...e.at); hero.rotation.set(0, e.yaw ?? 0, 0); hero.scale.setScalar(1);
    const A = V(0, 0, 0), B = V(L * c, 0, 0), C = V(L * c, L * s, 0);
    const dr = evU(e, t);   // draw-in: hyp → base → height
    const kH = smooth(dr * 3), kB = smooth(dr * 3 - 1), kO = smooth(dr * 3 - 2);
    // highlights: trihi events {side, t0, t1, amt}
    const hi = { adj: 0, opp: 0, hyp: 0 };
    for (const h of sw.evAt('trihi', t)) { const u = Math.min(smooth((t - h.t0) / 0.25), smooth((h.t1 - t) / 0.25)); hi[h.side] = Math.max(hi[h.side], u * (h.amt ?? 1)); }
    const base = e.base ?? 0.35;
    U.sides.hyp.userData.set(A, C, kH, base + hi.hyp * 1.6 + 0.15 * bp);
    U.sides.adj.userData.set(A, B, kB, base + hi.adj * 1.6 + 0.15 * bp);
    U.sides.opp.userData.set(B, C, kO, base + hi.opp * 1.6 + 0.15 * bp);
    for (const k of ['adj', 'opp', 'hyp']) { U.sides[k].scale.set(1 + 0.8 * hi[k], 1, 1 + 0.8 * hi[k]); }
    // angle arc + right-angle square
    const ar = Math.min(0.55, L * 0.2), ap = U.arc.geometry.attributes.position;
    for (let k = 0; k < ap.count; k++) { const a = th * k / (ap.count - 1); ap.setXYZ(k, Math.cos(a) * ar, Math.sin(a) * ar, 0.005); } ap.needsUpdate = true; U.arc.material.opacity = kB;
    const q = Math.min(0.2, L * 0.07), sp = U.sq.geometry.attributes.position; sp.setXYZ(0, L * c - q, 0, 0.005); sp.setXYZ(1, L * c - q, q, 0.005); sp.setXYZ(2, L * c, q, 0.005); sp.needsUpdate = true; U.sq.material.opacity = kO;
    const fp = U.fill.geometry.attributes.position; fp.setXYZ(0, 0, 0, -0.01); fp.setXYZ(1, L * c, 0, -0.01); fp.setXYZ(2, L * c, L * s, -0.01); fp.needsUpdate = true; U.fill.geometry.computeBoundingSphere(); U.fill.material.opacity = 0.08 * kO;
    // quarter circle (unit-hypotenuse view)
    const qa = e.quarter ? (e.quarter === true ? 1 : smooth((t - e.quarter[0]) / (e.quarter[1] - e.quarter[0]))) : 0;
    U.quarter.visible = qa > 0.001;
    if (U.quarter.visible) { const qp = U.quarter.geometry.attributes.position; for (let k = 0; k < qp.count; k++) { const a = (Math.PI / 2) * qa * k / (qp.count - 1); qp.setXYZ(k, Math.cos(a) * L, Math.sin(a) * L, -0.005); } qp.needsUpdate = true; U.quarter.geometry.computeBoundingSphere(); }
    U.tip.position.copy(C); U.tip.material.opacity = (e.tip ? 0.85 : 0) * kO; U.tip.scale.setScalar(0.25 + 0.15 * bp);
    // labels (in the triangle plane, readable from the front)
    const lb = e.labels === false ? 0 : smooth(dr * 1.2 - 0.2), ls = e.labelScale ?? 1;
    const lo = 0.16 * ls;
    U.labs.adj.position.set(L * c / 2, -0.2 * ls - lo, 0.02); U.labs.opp.position.set(L * c + 0.42 * ls + lo, L * s / 2, 0.02); U.labs.hyp.position.set(L * c / 2 - 0.36 * ls * s - lo, L * s / 2 + 0.36 * ls * c + lo * 0.5, 0.02);
    U.labs.hyp.rotation.z = Math.atan2(s, c);
    for (const k of ['adj', 'opp', 'hyp']) { U.labs[k].scale.setScalar(ls * (1 + 0.15 * hi[k])); U.labs[k].material.opacity = lb * (0.55 + 0.45 * Math.max(hi[k], e.dimLabels ? 0 : 0.6)); }
    const showDeg = e.degLabel ? Math.round(deg) : null;
    U.th.position.set(ar + 0.26, 0.14, 0.02); U.th.material.opacity = showDeg === null ? kB : 0;
    for (const [d, m] of Object.entries(U.thDeg)) { m.position.set(ar + 0.34, 0.14, 0.02); m.material.opacity = showDeg !== null && Math.abs(showDeg - +d) < 1 ? kB : 0; }
    // opening words sin / cos / tan beside their sides
    const fw = e.fnwords || {};
    const place = e.fnpos || { sin: [L * c + 1.05 * ls, L * s * 0.78, 0.03], cos: [L * c * 0.5, -0.62 * ls, 0.03], tan: [L * c * 0.28 - 0.5 * ls, L * s * 0.75, 0.03] };
    for (const k of ['sin', 'cos', 'tan']) { const a0 = fw[k]; const a = a0 === undefined ? 0 : smooth((t - a0) / 0.25) * (e.fnEnd ? 1 - smooth((t - e.fnEnd) / 0.4) : 1); U.fnw[k].position.set(...place[k]); U.fnw[k].material.opacity = a; U.fnw[k].scale.setScalar(ls * (0.85 + 0.25 * Math.exp(-Math.max(0, t - (a0 ?? 0)) * 3) * (a0 !== undefined && t >= a0 ? 1 : 0))); }
    void camera;
  }
  function update(name, t, o) {
    const { sw, bp = 0, envT = t } = o;
    for (const lat of [W.trLatC, W.trLatS, W.trLatH]) { lat.material.uniforms.beat.value = bp; lat.material.uniforms.time.value = envT; }
    if (name === 'tr_hall') {
      // portal side highlights (`portal` events: {deg, side, t0, t1}) and a soft pulse on the active portal
      for (const [deg, p] of Object.entries(W.trPortals)) {
        const act = { adj: 0, opp: 0, hyp: 0 }; let on = 0;
        for (const e of sw.evAt('portal', t)) if (+e.deg === +deg) { const u = Math.min(smooth((t - e.t0) / 0.25), smooth((e.t1 - t) / 0.3)); if (e.side) act[e.side] = Math.max(act[e.side], u); else on = Math.max(on, u); }
        const U = p.userData; const k = 0.4 + 0.5 * on;
        U.sides.adj.userData.set(U.A, U.B, 1, k + 1.4 * act.adj); U.sides.opp.userData.set(U.B, U.C, 1, k + 1.4 * act.opp); U.sides.hyp.userData.set(U.A, U.C, 1, k + 1.2 * act.hyp);
        U.pane.material.opacity = 0.08 + 0.18 * on; U.lab.scale.setScalar(1 + 0.25 * on);
      }
    }
    if (name === 'tr_stage') {
      const ue = sw.evAt('beams', t); let ua = 0.25, da = 0.25;
      for (const e of ue) { const u = Math.min(smooth((t - e.t0) / 0.3), smooth((e.t1 - t) / 0.4)); if (e.dir === 'up') ua = Math.max(ua, 0.25 + (e.amt ?? 1.4) * u); else da = Math.max(da, 0.25 + (e.amt ?? 1.4) * u); }
      W.trBeams.up.forEach((b) => { b.material.uniforms.time.value = envT * (ua > 0.6 ? 1.8 : 1); b.material.uniforms.amt.value = ua * (1 + 0.2 * bp); });
      W.trBeams.dn.forEach((b) => { b.material.uniforms.time.value = envT * (da > 0.6 ? 1.8 : 1); b.material.uniforms.amt.value = da * (1 + 0.2 * bp); });
      const re = sw.evLast('ring', t); const RG = W.trRing;
      if (re && t < re.t1) { const u = smooth((t - re.t0) / Math.max(0.01, (re.close ?? re.t1) - re.t0)), fl = re.close !== undefined && t >= re.close ? Math.exp(-(t - re.close) * 2.0) : 0; RG.ring.material.opacity = 0.85 * u; RG.ringHalo.material.opacity = 0.25 * u + 0.6 * fl; const rr = (re.r ?? 1.9); RG.ring.scale.setScalar(rr); RG.ringHalo.scale.setScalar(rr * (1 + 0.04 * fl)); RG.ring.position.set(re.at?.[0] ?? 0, 0.012, re.at?.[1] ?? 1.25); RG.ringHalo.position.copy(RG.ring.position); }
      else { RG.ring.material.opacity = 0; RG.ringHalo.material.opacity = 0; }
      W.trLatS.material.uniforms.ring.value = -1;
      const pulse = sw.evLast('floorring', t); if (pulse && t < pulse.t0 + 2.5) W.trLatS.material.uniforms.ring.value = (t - pulse.t0) * 7;
      W.trArc.tube.material.color.set('#e6e2ff').multiplyScalar(1.3 + 0.8 * bp);
    }
    if (name === 'tr_crystal') { const pulse = sw.evLast('floorring', t); W.trLatC.material.uniforms.ring.value = pulse && t < pulse.t0 + 2.5 ? (t - pulse.t0) * 7 : -1; }
    updateHero(t, { ...o, setName: name });
  }
  function makeWord(w) {
    if (w.kind !== 'math') return null;
    const [tex, aspect] = mathTile(w.expr ?? w.text, w.color, w.glass !== false);
    const h = w.size || 0.32;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(h * aspect, h), mat);
    const g = new THREE.Group(); g.add(m);
    const hl = halo(TILECOL[w.color] || '#ffffff', h * 2.4, w.set === 'tr_hall' ? 0.12 : 0.35); hl.position.z = -0.02; g.add(hl); g.userData.halo = hl;
    g.userData.mat = mat; g.userData.base = new THREE.Color(1, 1, 1);
    return g;
  }
  return { update, makeWord };
}
// exported for the storyboard mirror (src/storyboard/sincos.py keeps the same numbers)
export const TRIG_GEOM = { hallL: 2.9, portals: { 30: -3.3, 45: -0.55, 60: 2.15 }, portalZ: -3.0, arc: { c: [-4.4, 0.02, -5.5], R: 7.2 } };
void box; void std; void glow; void TAU;
