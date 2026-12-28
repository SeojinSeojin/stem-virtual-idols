// BEYOND THE MAZE: a moonlit marble labyrinth built from songs/<id>/maze.json (mazemath.js). One persistent world: every
// shot is filmed somewhere inside it, so the geography is always the same. Storyboard events ("swev") drive doors, state
// medallions, floor arrows, routes, footprints, value texts, ghost crystals and light links. Pure functions of time.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { canvasTex } from './props.js';
import { textTex } from './songworld.js';
import { rng } from './nn.js';
import { Maze, OPENING, num } from './mazemath.js';
import { makeCrystal, studioEnv, valueLabel } from './interact.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const FONT = "Pretendard, 'Noto Sans CJK KR', 'DejaVu Sans', sans-serif";
export const MC = { gold: '#ffc864', silver: '#cfdcff', violet: '#a98bff', cyan: '#7fdcff', red: '#ff5266', green: '#8ff0b4', white: '#ffffff', rose: '#ff7fb2' };
// gaussian falloff that really reaches zero at the border (additive quads on dark marble show any residue as a square)
let glowTex; const makeGlow = () => textTex('mzglow', 256, 256, (g) => { const d = g.createImageData(256, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const q = Math.hypot(x - 127.5, y - 127.5) / 126, a = q >= 1 ? 0 : Math.exp(-q * q * 4.2) * (1 - q * q) ** 1.5, i = (y * 256 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = 255 * a + 0.5; } g.putImageData(d, 0, 0); });
const glowMat = (c, k = 1.6, o = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false, transparent: o < 1, opacity: o, depthWrite: o >= 1 });
const spr = (c, s, o) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); m.scale.setScalar(s); return m; };
const env = (e, t, i = 0.3, o = 0.3) => Math.min(smooth((t - e.t0) / (e.in ?? i)), smooth((e.t1 - t) / (e.out ?? o)));

function marble(base, vein, seed, w = 1024, h = 1024, panel = true) {
  return canvasTex(w, h, (g) => {
    const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, q = 60 + r() * 190, gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, r() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(70,80,130,0.10)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - q, y - q, 2 * q, 2 * q); }
    for (let i = 0; i < 26; i++) { let x = r() * w, y = r() * h, a = 0.5 + r() * 0.7; g.strokeStyle = vein; g.globalAlpha = 0.12 + r() * 0.35; g.lineWidth = 0.8 + r() * 2.6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 26; k++) { a += (r() - 0.5) * 0.7; x += Math.cos(a) * 26; y += Math.sin(a) * 26; g.lineTo(x, y); } g.stroke(); }
    g.globalAlpha = 1;
    if (panel) { // carved panel and darkening toward the floor and cornice
      for (const [o, c, l] of [[70, 'rgba(30,34,70,0.55)', 7], [77, 'rgba(255,255,255,0.45)', 3], [98, 'rgba(30,34,70,0.35)', 3]]) { g.strokeStyle = c; g.lineWidth = l; g.strokeRect(o, o + 40, w - 2 * o, h - 2 * o - 110); }
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(12,12,44,0.35)'); gr.addColorStop(0.16, 'rgba(12,12,44,0)'); gr.addColorStop(0.55, 'rgba(12,12,44,0.05)'); gr.addColorStop(1, 'rgba(8,8,34,0.72)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
  });
}
function label(text, color, h, px = 120) {
  const g = document.createElement('canvas').getContext('2d'); g.font = `800 ${px}px ${FONT}`; const W = Math.ceil(g.measureText(text).width + 90), H = Math.ceil(px * 1.55);
  const tex = textTex(`mz|${text}|${color}|${px}`, W, H, (c) => { c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${px}px ${FONT}`; c.lineJoin = 'round'; c.shadowColor = 'rgba(8,4,28,0.95)'; c.shadowBlur = 24; c.strokeStyle = 'rgba(16,10,40,0.92)'; c.lineWidth = 15; c.strokeText(text, W / 2, H / 2); c.shadowBlur = 0; c.fillStyle = color; c.fillText(text, W / 2, H / 2); });
  tex.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(h * W / H, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
}
function arrowGeo(len, w = 0.17) { const s = new THREE.Shape(), a = -len / 2, b = len / 2 - 0.34; s.moveTo(-w / 2, a); s.lineTo(w / 2, a); s.lineTo(w / 2, b); s.lineTo(0.25, b); s.lineTo(0, len / 2); s.lineTo(-0.25, b); s.lineTo(-w / 2, b); s.closePath(); return new THREE.ShapeGeometry(s); }
function boxG(w, h, d, x, y, z, uv = null) { const b = new THREE.BoxGeometry(w, h, d); if (uv) { const u = b.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * uv[0], u.getY(i) * uv[1]); } b.translate(x, y, z); return b; }
function strip(pts, w) { // flat ribbon on the floor along a polyline, uv.x = arc length
  const pos = [], uv = [], idx = []; let d = 0;
  pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w / 2, nz = (b[0] - a[0]) / l * w / 2; if (i) d += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); pos.push(p[0] + nx, 0, p[1] + nz, p[0] - nx, 0, p[1] - nz); uv.push(d, 0, d, 1); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.userData = { len: d }; return g;
}
function dense(pts, step = 0.12) { const o = [pts[0]]; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 1; k <= n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return o; }

export function buildMaze(W) {
  glowTex = makeGlow();
  const mz = new Maze(W.sb.maze), M = mz.m, g = (W.sets.maze = new THREE.Group()), r = rng(991), E = studioEnv(W.renderer), H = M.wallH, c = M.cell;
  W.envMap.maze = 'black'; W.bloomMap.maze = 1.05; W.maze = mz;
  const std = (o) => new THREE.MeshStandardMaterial({ envMap: E, envMapIntensity: 0.25, ...o });
  const mat = { wall: std({ color: '#8f93bd', map: marble('#aab2dc', '#5a5f96', 11), roughness: 0.42 }), base: std({ map: marble('#2a2a4c', '#8d86c8', 12, 512, 512, false), roughness: 0.25, metalness: 0.2, envMapIntensity: 0.4 }), trim: std({ color: '#d9a94e', metalness: 0.92, roughness: 0.28, envMapIntensity: 0.9 }), dark: std({ color: '#1c1838', roughness: 0.35, metalness: 0.3, envMapIntensity: 0.5 }), wood: std({ map: marble('#3a2758', '#8a63c4', 13, 512, 1024), roughness: 0.4, metalness: 0.15 }) };

  // ---------- floor: dark polished marble with a soft planar reflection ----------
  const X0 = (-0.5 - M.origin[0]) * c, Z0 = (-0.5 - M.origin[1]) * c, SX = M.cols * c, SZ = M.rows * c;
  const ao = canvasTex(1024, 1024, (q) => { q.fillStyle = '#fff'; q.fillRect(0, 0, 1024, 1024); q.filter = 'blur(13px)'; q.strokeStyle = 'rgba(0,0,0,0.95)'; q.lineWidth = 26; for (const w of mz.walls()) { const X = (w.x - X0) / SX * 1024, Y = (w.z - Z0) / SZ * 1024, l = c / 2 / SX * 1024; q.beginPath(); if (w.along === 'x') { q.moveTo(X - l, Y); q.lineTo(X + l, Y); } else { q.moveTo(X, Y - l); q.lineTo(X, Y + l); } q.stroke(); } });
  const tile = marble('#4a4b7c', '#c9c4ff', 21, 1024, 1024, false); tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.anisotropy = 8;
  const fl = new Reflector(new THREE.PlaneGeometry(SX, SZ), { textureWidth: 1536, textureHeight: 1536, clipBias: 0.002, multisample: 4, shader: {
    name: 'MazeFloor', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tile: { value: null }, ao: { value: null }, fogC: { value: new THREE.Color() }, fogD: { value: 0 }, lit: { value: 1 }, warm: { value: new THREE.Vector4() } },
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 vR; varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vR = textureMatrix*vec4(position,1.0); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform vec3 color, fogC; uniform sampler2D tDiffuse, tile, ao; uniform float fogD, lit; uniform vec4 warm; varying vec4 vR; varying vec3 vW; varying vec2 vUv;
      void main(){ vec2 p = vW.xz/0.8; vec2 q = vec2(p.x+p.y, p.x-p.y)*0.5; vec2 id = floor(q), f = fract(q); float chk = mod(id.x+id.y, 2.0);
        vec2 e = min(f, 1.0-f); float fw = fwidth(q.x)+fwidth(q.y); float grout = smoothstep(0.003, 0.006+fw, min(e.x, e.y));
        vec3 m = texture2D(tile, q*0.31 + id*0.17).rgb; vec3 b = mix(m*m*vec3(0.32,0.32,0.55), m*vec3(0.62,0.66,0.9), chk*0.55); b = mix(mix(b, vec3(0.26,0.19,0.09), 0.6), b, grout)*lit;
        vec3 v = normalize(cameraPosition - vW); float fr = 0.10 + 0.55*pow(1.0-clamp(v.y,0.0,1.0), 3.0);
        vec2 u = vR.xy/vR.w; vec3 s = vec3(0.0); for (int i=-2;i<=2;i++) for (int j=-1;j<=1;j++) s += min(texture2D(tDiffuse, u+vec2(float(i)*0.0016, float(j)*0.0028)).rgb, vec3(0.75)); s /= 15.0;
        float a = texture2D(ao, vUv).r; vec3 col = b*(0.25+0.75*a) + s*fr*(0.55+0.45*a);
        col += vec3(1.0,0.62,0.22)*warm.w*exp(-dot(vW.xz-warm.xy, vW.xz-warm.xy)/(warm.z*warm.z))*(0.3+b);
        float d = length(cameraPosition-vW); col = mix(fogC, col, exp(-fogD*fogD*d*d)); gl_FragColor = vec4(col,1.0); }` } });
  fl.material.uniforms.tile.value = tile; fl.material.uniforms.ao.value = ao; fl.rotation.x = -PI / 2; fl.position.set(X0 + SX / 2, 0, Z0 + SZ / 2); g.add(fl);
  const gard = new THREE.Mesh(new THREE.CircleGeometry(160, 64), std({ color: '#0d1030', roughness: 1, envMapIntensity: 0 })); gard.rotation.x = -PI / 2; gard.position.y = -0.03; g.add(gard);

  // ---------- walls (one merged mesh group per segment so a shot can cut one away) ----------
  const T = M.wallT, walls = [];
  const seg = (x, z, along, len, h = H, y0 = 0, both = true) => { // body, plinth, cornice, gold line
    const a = (w, hh, d) => (along === 'x' ? [w, hh, d] : [d, hh, w]), p = { wall: [], base: [], trim: [] };
    p.wall.push(boxG(...a(len, h, T), x, y0 + h / 2, z, [Math.max(0.35, len / 3.2), h / H]));
    if (both) { p.base.push(boxG(...a(len + 0.02, 0.24, T + 0.1), x, 0.12, z), boxG(...a(len + 0.06, 0.13, T + 0.16), x, y0 + h + 0.065, z)); p.trim.push(boxG(...a(len + 0.02, 0.022, T + 0.115), x, 0.25, z), boxG(...a(len + 0.06, 0.03, T + 0.175), x, y0 + h - 0.015, z)); }
    return p;
  };
  const addSeg = (parts, id, box) => { const G = new THREE.Group(); for (const k of ['wall', 'base', 'trim']) { const L = parts.flatMap((p) => p[k]); if (L.length) G.add(new THREE.Mesh(mergeGeometries(L), mat[k])); } g.add(G); walls.push({ id, G, box }); return G; };
  for (const w of mz.walls()) addSeg([seg(w.x, w.z, w.along, c + 0.0)], w.id, w.along === 'x' ? [w.x - c / 2, w.x + c / 2, w.z - T / 2, w.z + T / 2, 0, H] : [w.x - T / 2, w.x + T / 2, w.z - c / 2, w.z + c / 2, 0, H]);
  // pilasters with lantern caps where walls meet
  { const seen = new Map(); for (const w of mz.walls()) for (const s of [-1, 1]) { const x = w.along === 'x' ? w.x + s * c / 2 : w.x, z = w.along === 'z' ? w.z + s * c / 2 : w.z; seen.set(`${x.toFixed(1)},${z.toFixed(1)}`, [x, z]); }
    const fix = (L) => mergeGeometries(L.map((q) => (q.index ? q.toNonIndexed() : q)));
    for (const [x, z] of seen.values()) { const P = [], Tt = [], C = []; P.push(boxG(0.46, H + 0.22, 0.46, x, H / 2 + 0.11, z, [0.2, 1])); C.push(boxG(0.56, 0.3, 0.56, x, 0.15, z), boxG(0.58, 0.12, 0.58, x, H + 0.26, z)); Tt.push(boxG(0.5, 0.03, 0.5, x, H - 0.25, z), boxG(0.595, 0.02, 0.595, x, H + 0.215, z), boxG(0.575, 0.025, 0.575, x, 0.31, z)); const o = new THREE.OctahedronGeometry(0.13); o.scale(1, 1.5, 1); o.translate(x, H + 0.54, z); C.push(o); const G = new THREE.Group(); G.add(new THREE.Mesh(fix(P), mat.wall), new THREE.Mesh(fix(C), mat.base), new THREE.Mesh(fix(Tt), mat.trim)); g.add(G); walls.push({ id: `p${x.toFixed(1)},${z.toFixed(1)}`, G, pil: true, box: [x - 0.24, x + 0.24, z - 0.24, z + 0.24, 0, H + 0.4] }); } }

  // ---------- doorways ----------
  const doors = {};
  for (const d of M.doors) {
    const [a, b] = d.edge.map((q) => mz.xz(q)), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, along = a[0] === b[0] ? 'x' : 'z', side = (c - OPENING) / 2, off = OPENING / 2 + side / 2, top = 2.42;
    const at = (u) => (along === 'x' ? [x + u, z] : [x, z + u]);
    const parts = [-1, 1].map((s) => seg(...at(s * off), along, side)); parts.push(seg(x, z, along, OPENING, H - top, top, false));
    { const cor = seg(x, z, along, OPENING, 0.001, H - 0.001, false); cor.wall = []; const A = (w, h, dd) => (along === 'x' ? [w, h, dd] : [dd, h, w]); cor.base = [boxG(...A(OPENING + 0.06, 0.13, T + 0.16), x, H + 0.065, z)]; cor.trim = [boxG(...A(OPENING, 0.03, T + 0.175), x, H - 0.015, z), boxG(...A(OPENING + 0.1, 0.04, T + 0.07), x, top, z), ...[-1, 1].map((s) => { const q = at(s * (OPENING / 2 + 0.02)); return boxG(...A(0.05, top, 0.03), q[0] + (along === 'x' ? 0 : T / 2 + 0.02), top / 2, q[1] + (along === 'x' ? T / 2 + 0.02 : 0)); }), ...[-1, 1].map((s) => { const q = at(s * (OPENING / 2 + 0.02)); return boxG(...A(0.05, top, 0.03), q[0] - (along === 'x' ? 0 : T / 2 + 0.02), top / 2, q[1] - (along === 'x' ? T / 2 + 0.02 : 0)); })]; cor.base.push(...[-1, 1].map((s) => { const q = at(s * (OPENING / 2 + 0.01)); return boxG(...A(0.03, top, T + 0.01), q[0], top / 2, q[1]); })); parts.push(cor); }
    addSeg(parts, d.id, along === 'x' ? [x - c / 2, x + c / 2, z - T / 2, z + T / 2, 0, H] : [x - T / 2, x + T / 2, z - c / 2, z + c / 2, 0, H]);
    const G = new THREE.Group(); G.position.set(x, 0, z); G.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]); g.add(G); const leaves = []; // local +z = through the door
    if (d.kind !== 'arch') for (const s of [-1, 1]) {
      const L = new THREE.Group(), w = OPENING / 2 - 0.02, h = top - 0.05; L.position.set(s * OPENING / 2, 0, 0);
      if (d.kind === 'door') { L.add(new THREE.Mesh(boxG(w, h, 0.07, -s * w / 2, h / 2, 0), mat.wood), new THREE.Mesh(mergeGeometries([boxG(w, 0.05, 0.09, -s * w / 2, 0.05, 0), boxG(w, 0.05, 0.09, -s * w / 2, h - 0.03, 0), boxG(0.04, h, 0.09, -s * (w - 0.02), h / 2, 0), boxG(0.03, 0.3, 0.16, -s * (w - 0.12), 1.05, 0)]), mat.trim)); }
      else { const B = [boxG(w, 0.06, 0.06, -s * w / 2, 0.08, 0), boxG(w, 0.06, 0.06, -s * w / 2, 1.2, 0), boxG(w, 0.06, 0.06, -s * w / 2, h - 0.04, 0), boxG(0.05, h, 0.06, -s * 0.03, h / 2, 0), boxG(0.05, h, 0.06, -s * (w - 0.02), h / 2, 0)]; for (let k = 1; k < 6; k++) { const q = new THREE.CylinderGeometry(0.013, 0.013, h, 8); q.translate(-s * k * w / 6, h / 2, 0); B.push(q); }
        for (const y of [0.64, 1.75]) for (const [R, th] of [[0.24, 0.014], [0.13, 0.012]]) { const q = new THREE.TorusGeometry(R, th, 8, 32); q.translate(-s * w / 2, y, 0); B.push(q); } L.add(new THREE.Mesh(mergeGeometries(B.map((q) => (q.index ? q.toNonIndexed() : q))), mat.trim)); const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), glowMat(d.kind === 'golden' ? MC.gold : MC.violet, 1.7)); gem.position.set(-s * w / 2, 1.75, 0); L.add(gem); L.userData.gem = gem; }
      G.add(L); leaves.push([L, s]);
    }
    const shine = new THREE.Mesh(new THREE.PlaneGeometry(OPENING, top), new THREE.MeshBasicMaterial({ color: '#ffcf80', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, map: glowTex })); shine.scale.set(1.7, 1.5, 1); shine.position.set(0, top / 2, 0.35); G.add(shine);
    doors[d.id] = { d, G, leaves, shine, x, z };
  }
  // payment receptacle: a marble pedestal with a gold bowl, right of the gate
  const ped = new THREE.Group(); { const gz = doors.gate; ped.position.set(gz.x - 0.98, 0, gz.z + 0.72); ped.add(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.19, 0.92, 8), mat.wall), new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 0.1, 8), mat.base)); ped.children[0].position.y = 0.46; ped.children[1].position.y = 0.05;
    const bowl = new THREE.Mesh(new THREE.LatheGeometry([[0.02, 0.92], [0.12, 0.93], [0.17, 0.99], [0.18, 1.02], [0.165, 1.02], [0.11, 0.965], [0.0, 0.955]].map((q) => new THREE.Vector2(...q)), 40), new THREE.MeshStandardMaterial({ color: '#e0b058', metalness: 0.95, roughness: 0.22, envMap: E, side: THREE.DoubleSide })); ped.add(bowl); ped.userData.glow = spr(MC.violet, 0.42, 0.1); ped.userData.glow.position.y = 1.03; ped.add(ped.userData.glow); g.add(ped); }

  // ---------- wall lanterns, light pools, ivy ----------
  const lampCol = {}; for (const k of M.corridors) for (const q of k.cells) lampCol[`${q}`] = { A: '#ffbf66', C: '#9b7bff', B0: '#8fb4ff', S1go: '#9fb8ff', S1side: '#8a7cff', S2go: '#ffd08a', S2side: '#8a7cff', entrance: '#bcd0ff' }[k.id];
  lampCol['4,6'] = '#d8dcff'; lampCol['4,4'] = '#a8c0ff'; lampCol['6,4'] = '#c9c4ff'; lampCol['2,5'] = '#ff5a78'; for (let x = 5; x < 8; x++) for (let y = 0; y < 2; y++) lampCol[`${x},${y}`] = '#ffc566';
  const DIR = { E: [1, 0], W: [-1, 0], S: [0, 1], N: [0, -1] }, poolG = new THREE.PlaneGeometry(2.7, 2.9), lampBody = [];
  const wallSet = new Map(mz.walls().map((w) => [w.id, w])), leafs = [], flowers = [];
  for (const w of mz.walls()) for (const s of [1, -1]) { // each face that looks into a corridor cell
    const [dx, dz] = DIR[w.dir], cell = s === 1 ? w.a : [w.a[0] + dx, w.a[1] + dz], n = [-dx * s, -dz * s], col = lampCol[`${cell}`], W0 = walls.find((q) => q.id === w.id).G;
    const px = w.x + n[0] * (T / 2 + 0.012), pz = w.z + n[1] * (T / 2 + 0.012);
    if (col) { const m = new THREE.Mesh(poolG, new THREE.MeshBasicMaterial({ map: glowTex, color: col, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); m.position.set(px, 1.75, pz); m.rotation.y = Math.atan2(n[0], n[1]); W0.add(m); const o = spr(col, 0.42, 0.42); o.position.set(px + n[0] * 0.13, 2.08, pz + n[1] * 0.13); W0.add(o); const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), glowMat(col, 1.9)); core.scale.y = 1.7; core.position.copy(o.position); W0.add(core); const br = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.009, 8, 24), mat.trim); br.position.copy(o.position); br.rotation.x = PI / 2; W0.add(br); }
    if (r() < (col ? 0.5 : 0.22)) { const tx = w.along === 'x' ? 1 : 0, tz = 1 - tx, u0 = (r() - 0.5) * 2, k0 = 130 + r() * 170; for (let k = 0; k < k0; k++) { const u = clamp(u0 + (r() + r() - 1) * 1.1, -1.5, 1.5), y = H + 0.16 - Math.pow(r(), 1.8) * (0.4 + 1.3 * Math.exp(-((u - u0) ** 2) * 2.2)); (k % 11 === 0 ? flowers : leafs).push([w.x + tx * u + n[0] * (T / 2 + 0.03 + r() * 0.05), y, w.z + tz * u + n[1] * (T / 2 + 0.03 + r() * 0.05), r() * 6.3, 0.024 + r() * 0.028, Math.atan2(n[0], n[1]), W0]); } }
  }
  void lampBody; void wallSet;
  { const leaf = new THREE.Shape(); leaf.moveTo(0, -0.6); leaf.quadraticCurveTo(0.62, -0.1, 0, 0.75); leaf.quadraticCurveTo(-0.62, -0.1, 0, -0.6); const q = new THREE.Object3D();
    const inst = (A, geo, m, f) => { for (const G0 of new Set(A.map((l) => l[6]))) { const L = A.filter((l) => l[6] === G0), I = new THREE.InstancedMesh(geo, m, L.length); L.forEach((l, i) => { q.position.set(l[0], l[1], l[2]); q.rotation.set((r() - 0.5) * 1.1, l[5] + (r() - 0.5) * 1.2, l[3]); q.scale.setScalar(l[4] * f); q.updateMatrix(); I.setMatrixAt(i, q.matrix); I.setColorAt(i, new THREE.Color().setHSL(f > 1 ? 0.72 : 0.44 + r() * 0.07, f > 1 ? 0.35 : 0.36, f > 1 ? 0.78 + r() * 0.12 : 0.2 + r() * 0.17)); }); I.computeBoundingSphere(); G0.add(I); } };
    inst(leafs, new THREE.ShapeGeometry(leaf, 4), new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide }), 1);
    const fg = mergeGeometries([0, 1, 2, 3, 4].map((k) => { const p = new THREE.ShapeGeometry(leaf, 3); p.translate(0, 0.6, 0); p.rotateX(-0.35); p.rotateZ(k * PI * 0.4); p.scale(0.6, 0.6, 0.6); return p; })); inst(flowers, fg, new THREE.MeshStandardMaterial({ roughness: 0.5, side: THREE.DoubleSide, emissive: '#6a62b8', emissiveIntensity: 0.35 }), 1.35); }

  // ---------- light inlays along every corridor of the state graph (pulse travels outward) ----------
  const lineMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { base: { value: 0.35 }, pc: { value: new THREE.Vector2() }, pr: { value: -9 }, pa: { value: 0 }, col: { value: new THREE.Color('#93b4ff') }, col2: { value: new THREE.Color('#ffd58a') } },
    vertexShader: 'varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'varying vec3 vW; varying vec2 vUv; uniform float base, pr, pa; uniform vec2 pc; uniform vec3 col, col2; void main(){ float e = max(0.0, 1.0-abs(vUv.y-0.5)*2.0); float d = distance(vW.xz, pc); float w = pa*exp(-pow((d-pr)/1.6,2.0)) + pa*0.45*step(d,pr); gl_FragColor = vec4((col*base + col2*w*2.2)*smoothstep(0.0,0.5,e), 1.0); }' });
  const rim = []; for (const k of M.corridors) { const p = k.cells.map((q) => mz.xz(q)); for (const s of [-1, 1]) for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], ux = Math.sign(b[0] - a[0]), uz = Math.sign(b[1] - a[1]), o = 1.18; rim.push(strip([[a[0] - uz * o * s + ux * 1.18, a[1] + ux * o * s + uz * 1.18], [b[0] - uz * o * s - ux * 1.18, b[1] + ux * o * s - uz * 1.18]], 0.05)); } }
  const lines = new THREE.Mesh(mergeGeometries(rim), lineMat); lines.position.y = 0.012; g.add(lines);

  // ---------- state medallions ----------
  const medal = {}; for (const s of Object.keys(M.states)) { const G = new THREE.Group(), [x, z] = mz.stateXZ(s); G.position.set(x, 0.014, z); const ms = [];
    for (const [a, b, n] of [[0.98, 1.02, 96], [0.84, 0.855, 96], [0.60, 0.62, 6]]) { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, n), new THREE.MeshBasicMaterial({ color: MC.silver, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); m.rotation.x = -PI / 2; G.add(m); ms.push(m); }
    const d = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.7), new THREE.MeshBasicMaterial({ map: glowTex, color: MC.silver, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); d.rotation.x = -PI / 2; G.add(d); g.add(G); medal[s] = { ms, d, G }; }

  // ---------- dead end: a sealed rune on the end wall ----------
  { const [x, z] = mz.stateXZ('DC'), zz = z - c / 2 + T / 2 + 0.02, m = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, map: canvasTex(512, 512, (q) => { q.clearRect(0, 0, 512, 512); q.strokeStyle = '#ff6d80'; q.shadowColor = '#ff3355'; q.shadowBlur = 24; q.lineWidth = 7; for (const R of [215, 188, 92]) { q.beginPath(); q.arc(256, 256, R, 0, 7); q.stroke(); } for (let k = 0; k < 8; k++) { const a = k * PI / 4; q.beginPath(); q.moveTo(256 + Math.cos(a) * 92, 256 + Math.sin(a) * 92); q.lineTo(256 + Math.cos(a + 0.39) * 188, 256 + Math.sin(a + 0.39) * 188); q.lineTo(256 + Math.cos(a + 0.785) * 92, 256 + Math.sin(a + 0.785) * 92); q.stroke(); } }) })); m.position.set(x, 1.72, zz); g.add(m); W.rune = m; }

  // ---------- sanctuary: golden chamber ----------
  const sc = new THREE.Group(); { const A = mz.xz([5, 0]), B = mz.xz([7, 1]), cx = (A[0] + B[0]) / 2, cz = (A[1] + B[1]) / 2; sc.position.set(cx, 0, cz); g.add(sc); const col = [], gold = [];
    for (const x of [-4.1, -1.55, 1.55, 4.1]) for (const z of [-2.6]) { const p = new THREE.CylinderGeometry(0.2, 0.24, 4.6, 24); p.translate(x, 2.3, z); col.push(p); for (const [y, R] of [[0.2, 0.32], [4.5, 0.34], [2.3, 0.235]]) { const q = new THREE.CylinderGeometry(R, R, y === 2.3 ? 0.05 : 0.14, 24); q.translate(x, y, z); gold.push(q); } }
    for (const R of [2.7, 2.35]) { const q = new THREE.TorusGeometry(R, R > 2.5 ? 0.09 : 0.03, 12, 64, PI); q.translate(0, 1.95, -2.62); gold.push(q); }
    const un = (L) => mergeGeometries(L.map((q) => (q.index ? q.toNonIndexed() : q))); sc.add(new THREE.Mesh(un(col), std({ color: '#f1e6d8', roughness: 0.3, envMapIntensity: 0.5 })), new THREE.Mesh(un(gold), mat.trim));
    const rose = new THREE.Mesh(new THREE.CircleGeometry(2.3, 64), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, map: canvasTex(1024, 1024, (q) => { const gr = q.createRadialGradient(512, 512, 20, 512, 512, 512); gr.addColorStop(0, '#fff1c8'); gr.addColorStop(0.3, '#ffc569'); gr.addColorStop(0.75, '#b8641e'); gr.addColorStop(1, '#3a1a2c'); q.fillStyle = gr; q.fillRect(0, 0, 1024, 1024); q.strokeStyle = '#3a1c1a'; q.lineWidth = 12; for (const R of [150, 300, 440]) { q.beginPath(); q.arc(512, 512, R, 0, 7); q.stroke(); } q.lineWidth = 9; for (let k = 0; k < 16; k++) { const a = k * PI / 8; q.beginPath(); q.moveTo(512 + Math.cos(a) * 150, 512 + Math.sin(a) * 150); q.lineTo(512 + Math.cos(a) * 512, 512 + Math.sin(a) * 512); q.stroke(); q.beginPath(); q.arc(512 + Math.cos(a + 0.196) * 370, 512 + Math.sin(a + 0.196) * 370, 52, 0, 7); q.stroke(); } }) })); rose.position.set(0, 3.0, -2.98); rose.material.color.setScalar(0.62); sc.add(rose);
    const back = spr('#ffb65a', 8, 0.32); back.position.set(0, 2.9, -2.4); sc.add(back); sc.userData.gems = []; for (let k = 0; k < 14; k++) { const m = makeCrystal({ scale: 0.8 + r() * 0.9, env: E, label: false }); const a = k / 14 * PI * 2; m.userData.a = a; m.userData.y = 2.6 + r() * 1.2; m.userData.R = 2.6 + r() * 1.4; sc.add(m); sc.userData.gems.push(m); }
    const l = new THREE.PointLight('#ffe0b8', 3, 9, 1.7); l.position.set(0, 2.7, -0.4); sc.add(l); sc.userData.light = l; }

  // ---------- terrace above the walls ----------
  const TR = M.terrace, ta = mz.xz(TR.from), tb = mz.xz(TR.to), tc = [(ta[0] + tb[0]) / 2, (ta[1] + tb[1]) / 2], TY = TR.height, RT = 3.0;
  { const G = new THREE.Group(); G.position.set(tc[0], 0, tc[1]); g.add(G); const body = new THREE.Mesh(new THREE.CylinderGeometry(RT, RT + 0.1, TY, 48), mat.wall); body.position.y = TY / 2 - 0.01; G.add(body);
    const top = new THREE.Mesh(new THREE.CircleGeometry(RT, 64), std({ roughness: 0.22, metalness: 0.15, envMapIntensity: 0.35, map: canvasTex(1024, 1024, (q) => { q.drawImage(marble('#6b70a4', '#e4dcff', 31, 1024, 1024, false).image, 0, 0); q.strokeStyle = '#e0b25a'; for (const [R, l] of [[490, 12], [455, 4], [300, 5], [120, 4]]) { q.lineWidth = l; q.beginPath(); q.arc(512, 512, R, 0, 7); q.stroke(); } q.lineWidth = 5; for (let k = 0; k < 16; k++) { const a = k * PI / 8, b = a + PI / 16; q.beginPath(); q.moveTo(512 + Math.cos(a) * 455, 512 + Math.sin(a) * 455); q.lineTo(512 + Math.cos(b) * 300, 512 + Math.sin(b) * 300); q.lineTo(512 + Math.cos(a + PI / 8) * 455, 512 + Math.sin(a + PI / 8) * 455); q.stroke(); } }) })); top.rotation.x = -PI / 2; top.position.y = TY; G.add(top);
    const B = [], O = []; for (let k = 0; k < 40; k++) { const a = k * PI / 20, q = new THREE.CylinderGeometry(0.035, 0.05, 0.5, 10); q.translate(Math.cos(a) * (RT - 0.12), TY + 0.25, Math.sin(a) * (RT - 0.12)); B.push(q); } const ra = new THREE.TorusGeometry(RT - 0.12, 0.05, 10, 96); ra.rotateX(PI / 2); ra.translate(0, TY + 0.54, 0); O.push(ra); const rb = new THREE.TorusGeometry(RT + 0.02, 0.05, 10, 96); rb.rotateX(PI / 2); rb.translate(0, TY - 0.03, 0); O.push(rb);
    G.add(new THREE.Mesh(mergeGeometries(B), mat.wall), new THREE.Mesh(mergeGeometries(O), mat.trim)); }

  // ---------- moon, palace, cypress garden ----------
  const sky = new THREE.Group(); g.add(sky); { const mt = canvasTex(512, 512, (q) => { q.clearRect(0, 0, 512, 512); const gr = q.createRadialGradient(220, 210, 30, 256, 256, 250); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#e6ecff'); gr.addColorStop(1, '#b7c4f2'); q.fillStyle = gr; q.beginPath(); q.arc(256, 256, 244, 0, 7); q.fill(); const k = rng(5); for (let i = 0; i < 26; i++) { q.fillStyle = `rgba(120,136,196,${0.08 + k() * 0.14})`; q.beginPath(); q.arc(70 + k() * 370, 70 + k() * 370, 10 + k() * 52, 0, 7); q.fill(); } });
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: mt, fog: false, toneMapped: false, transparent: true, color: new THREE.Color(1.05, 1.08, 1.2) })), p = V(95, 82, 165); m.position.copy(p); m.scale.setScalar(44); const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#9db4ff', fog: false, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); h.position.copy(p).multiplyScalar(1.01); h.scale.setScalar(170); sky.add(h, m);
    const win = canvasTex(256, 512, (q) => { q.fillStyle = '#1d1c44'; q.fillRect(0, 0, 256, 512); const k = rng(8); for (let y = 0; y < 9; y++) for (let x = 0; x < 6; x++) if (k() < 0.42) { q.fillStyle = k() < 0.8 ? '#ffcf8a' : '#b9c8ff'; q.beginPath(); q.roundRect(18 + x * 41, 22 + y * 55, 12, 27, [6, 6, 0, 0]); q.fill(); } });
    const pm = new THREE.MeshStandardMaterial({ map: win, emissiveMap: win, emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.9 }), rm = new THREE.MeshStandardMaterial({ color: '#2b2a62', roughness: 0.7, emissive: '#15143a', emissiveIntensity: 0.8 });
    for (let k = 0; k < 34; k++) { const a = k / 34 * PI * 2 + r() * 0.1, R = 44 + r() * 26, h2 = 7 + r() * r() * 24, w2 = 2 + r() * 2.4, x = tc[0] + 8 + Math.cos(a) * R, z = tc[1] + 7 + Math.sin(a) * R; const b = new THREE.Mesh(new THREE.CylinderGeometry(w2, w2 * 1.08, h2, 12), pm); b.position.set(x, h2 / 2, z); const cone = new THREE.Mesh(new THREE.ConeGeometry(w2 * 1.25, h2 * 0.5 + 2, 12), rm); cone.position.set(x, h2 + (h2 * 0.5 + 2) / 2, z); g.add(b, cone); }
    const cy = new THREE.ConeGeometry(0.8, 5.2, 9); cy.translate(0, 2.6, 0); const I = new THREE.InstancedMesh(cy, new THREE.MeshStandardMaterial({ color: '#12283c', roughness: 1 }), 90), q = new THREE.Object3D(); for (let k = 0; k < 90; k++) { const s = k % 4, u = r(), pad = 2.4 + r() * 7; q.position.set(s < 2 ? X0 + u * SX : s === 2 ? X0 - pad : X0 + SX + pad, 0, s === 0 ? Z0 - pad : s === 1 ? Z0 + SZ + pad : Z0 + u * SZ); q.scale.setScalar(0.7 + r() * 0.7); q.rotation.y = r() * 6; q.updateMatrix(); I.setMatrixAt(k, q.matrix); } g.add(I); }
  const mist = []; for (let k = 0; k < 26; k++) { const s = spr('#7f8fdc', 4 + r() * 3, 0.016); s.position.set(X0 + r() * SX, 0.12, Z0 + r() * SZ); s.scale.y *= 0.3; s.userData.x = s.position.x; s.userData.p = r() * 6; g.add(s); mist.push(s); }

  // ---------- event objects ----------
  let _sole;
  const dyn = new THREE.Group(); g.add(dyn); const EV = [];
  const flat = (m, y = 0.02) => { m.rotation.order = 'YXZ'; m.rotation.x = -PI / 2; m.position.y = y; return m; };
  const val = (v) => { if (typeof v !== 'string') return num(v); const q = v.split('.'); if (q[0] === 'V') return num(mz.V[q[1]]); if (q[0] === 'Q') return num(mz.Q[q[1]][q[2]]); return v; }; // "Q.S0.A" -> exact value
  const ribbon = (e, w, color) => { const geo = strip(dense(e.pts), w), m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { u: { value: 0 }, a: { value: 0 }, t: { value: 0 }, col: { value: new THREE.Color(color) } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'varying vec2 vUv; uniform float u,a,t; uniform vec3 col; void main(){ float e = max(0.0, 1.0-abs(vUv.y-0.5)*2.0); float on = 1.0-smoothstep(u-0.4,u,vUv.x); float head = exp(-pow((vUv.x-u)*1.8,2.0)); float f = 0.75+0.25*sin(vUv.x*5.0-t*7.0); gl_FragColor = vec4(col*(on*f*pow(e,1.5)*1.3 + head*e*1.6)*a, 1.0); }' }); const q = new THREE.Mesh(geo, m); q.position.y = 0.022; q.userData.len = geo.userData.len; return q; };
  for (const e of W.ev) {
    let o = null, up = null; const col = MC[e.color] || e.color || MC.gold;
    if (e.type === 'arrow') { o = flat(new THREE.Mesh(arrowGeo(e.len || 1.3, e.w), glowMat(col, 1.5, 0.99)), 0.03); o.position.set(e.at[0], 0.03, e.at[1]); o.rotation.y = e.yaw + PI; up = (t, a) => { o.material.opacity = a * (e.dim ?? 1) * (0.86 + 0.14 * Math.sin(t * 6)); const s = (t - e.t0) < 0.4 ? 0.7 + 0.3 * smooth((t - e.t0) / 0.3) : 1; o.scale.set(s, s, s); }; }
    else if (e.type === 'text') { o = label((e.pre || '') + val(e.text), col, e.size || 0.5); if (e.flat) { flat(o); o.rotation.y = e.yaw || 0; } o.position.set(e.at[0], e.flat ? 0.036 : e.at[1], e.flat ? e.at[1] : e.at[2]); up = (t, a, cam) => { if (e.atP && cam.aspect < 1) o.position.set(...e.atP); o.material.opacity = a; if (!e.flat) o.quaternion.copy(cam.quaternion); o.scale.setScalar(0.85 + 0.15 * a); }; if (!e.flat) o.renderOrder = 5; }
    else if (e.type === 'path') { o = ribbon(e, e.w || 0.34, col); up = (t, a) => { const u = o.material.uniforms; u.u.value = (o.userData.len + 0.8) * smooth((t - e.t0) / (e.grow ?? 1)); u.a.value = a * (e.a ?? 1); u.t.value = t; }; }
    else if (e.type === 'steps') { o = new THREE.Group(); const P = dense(e.pts, 0.05); let k = 0; for (let i = 6; i < P.length - 2; i += 11) { const a = P[i - 1], b = P[i + 1], y = Math.atan2(b[0] - a[0], b[1] - a[1]), s = (k++ & 1) ? 1 : -1, m = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.36), new THREE.MeshBasicMaterial({ map: sole(), color: new THREE.Color(col).multiplyScalar(1.3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); flat(m, 0.025); m.position.set(P[i][0] + Math.cos(y) * 0.11 * s, 0.025, P[i][1] - Math.sin(y) * 0.11 * s); m.rotation.y = y + PI; m.userData.i = i / P.length; o.add(m); } up = (t, a) => o.children.forEach((m) => { m.material.opacity = a * (e.a ?? 0.75) * (0.75 + 0.25 * Math.sin(t * 4 - m.userData.i * 9)); }); }
    else if (e.type === 'ghost') { o = makeCrystal({ value: e.label, scale: e.scale || 1, ghost: e.op ?? 0.5, env: E }); if (o.userData.label) o.userData.label.scale.multiplyScalar(e.lab || 1); o.position.set(...e.at); up = (t, a) => { o.userData.mat.opacity = (e.op ?? 0.5) * a; o.userData.halo.material.opacity = 0.35 * (e.op ?? 0.5) * a; o.rotation.y = t * 0.7; if (o.userData.label) o.userData.label.material.opacity = a; o.position.y = e.at[1] + 0.015 * Math.sin(t * 2 + e.at[0] * 3); }; }
    else if (e.type === 'link') { const A = V(...e.from), B = V(...e.to), m = A.clone().lerp(B, 0.5); m.y += e.arc ?? 0.6; const cu = new THREE.QuadraticBezierCurve3(A, m, B); o = new THREE.Group(); const tb2 = new THREE.Mesh(new THREE.TubeGeometry(cu, 48, 0.012, 8), glowMat(col, 1.5, 0.6)); o.add(tb2); const dots = [0, 1, 2].map(() => { const s = spr(col, 0.34, 0.9); o.add(s); return s; }); up = (t, a) => { tb2.material.opacity = 0.55 * a; dots.forEach((s, i) => { s.position.copy(cu.getPoint(((t - e.t0) * 0.8 + i / 3) % 1)); s.material.opacity = 0.8 * a; }); }; }
    if (o) { o.visible = false; dyn.add(o); EV.push({ e, o, up }); }
  }
  function sole() { return (_sole ||= canvasTex(128, 256, (q) => { q.clearRect(0, 0, 128, 256); q.fillStyle = '#fff'; q.shadowColor = '#fff'; q.shadowBlur = 10; q.beginPath(); q.ellipse(64, 84, 40, 66, 0, 0, 7); q.fill(); q.beginPath(); q.ellipse(64, 208, 30, 34, 0, 0, 7); q.fill(); })); }

  const openAmt = (id, t) => { let v = 0; for (const e of W.ev) if (e.type === 'door' && e.id === id && t >= e.t0) { const to = e.open ?? 1; v = e.t1 ? v + (to - v) * smooth((t - e.t0) / (e.t1 - e.t0)) : to; } return v; };
  return {
    maze: mz, tc, TY,
    ground: (set, x, z) => (Math.hypot(x - tc[0], z - tc[1]) < RT + 0.3 ? TY : 0),
    update(active, t, o) {
      if (active !== 'maze') return; const sc3 = W.scene.fog; fl.material.uniforms.fogC.value.copy(sc3.color); fl.material.uniforms.fogD.value = sc3.density;
      const gold = openAmt('golden', t), warm = Math.max(0.35, gold); fl.material.uniforms.warm.value.set(sc.position.x, sc.position.z + 1, 4.6, 0.55 * warm);
      for (const [id, D] of Object.entries(doors)) { const k = openAmt(id, t); for (const [L, s] of D.leaves) { L.rotation.y = -s * k * 1.72 * -1; } const base = D.d.kind === 'golden' ? 0.25 + 0.4 * k : 0; D.shine.material.opacity = base * (D.d.kind === 'golden' ? smooth((o.camera.position.z - D.z - 2.2) / 1.5) : 1); D.shine.material.color.set(D.d.kind === 'golden' || id === 'doorA' ? '#ffc97a' : '#9d86ff'); }
      for (const [s, m] of Object.entries(medal)) { let a = 0, col = MC.silver; for (const e of W.ev) if (e.type === 'state' && e.s === s && t >= e.t0 && t < e.t1) { a = env(e, t, 0.25, 0.25); col = MC[e.color] || MC.cyan; } m.ms.forEach((q, i) => { q.material.color.set(a > 0.02 ? col : MC.silver); q.material.opacity = 0.28 + 0.72 * a; q.scale.setScalar(1 + (i === 0 ? 0.06 * Math.sin(t * 5) * a : 0)); }); m.d.material.color.set(col); m.d.material.opacity = 0.5 * a; m.ms[2].rotation.z = t * 0.3; }
      let pr = -9, pa = 0, pc = [0, 0]; for (const e of W.ev) if (e.type === 'pulse' && t >= e.t0 && t < e.t1) { pr = (t - e.t0) * (e.v || 12); pa = 1 - smooth((t - e.t0 - (e.t1 - e.t0) * 0.6) / ((e.t1 - e.t0) * 0.4)); pc = e.at; } lineMat.uniforms.pr.value = pr; lineMat.uniforms.pa.value = pa; lineMat.uniforms.pc.value.set(...pc); lineMat.uniforms.base.value = 0.34 + 0.12 * o.bp;
      let rn = 0.5; for (const e of W.ev) if (e.type === 'rune' && t >= e.t0 && t < e.t1) rn = 0.5 + 0.9 * env(e, t, 0.15, 0.6); W.rune.material.color.setScalar(rn);
      sc.userData.gems.forEach((m) => { const a = m.userData.a + t * 0.12; m.position.set(Math.cos(a) * m.userData.R, m.userData.y + 0.08 * Math.sin(t + a * 3), Math.sin(a) * m.userData.R * 0.5 - 0.8); m.rotation.y = t + a; }); sc.userData.light.intensity = 3 * (0.75 + 0.25 * warm);
      ped.userData.glow.material.opacity = 0.09 + 0.03 * Math.sin(t * 3); for (const m of mist) m.position.x = m.userData.x + Math.sin(t * 0.15 + m.userData.p) * 0.8;
      for (const { e, o: q, up } of EV) { q.visible = t >= e.t0 && t < e.t1; if (q.visible) up(t, env(e, t), o.camera); }
    },
    // after the camera is final: cut away walls that stand between the lens and the subject (shot.cut lists or auto)
    post(t, o) {
      const s = o.shot || {}, C = o.camera.position, list = new Set(s.cut || []);
      const P = (s.see || []).map((q) => (Array.isArray(q) ? V(...q) : q.endsWith(':feet') ? o.idols[q.slice(0, -5)].root.position.clone().add(V(0, 0.15, 0)) : o.idols[q] ? o.idols[q].root.position.clone().add(V(0, 1.2, 0)) : null)).filter(Boolean);
      for (const w of walls) w.G.visible = !list.has(w.id) && !(s.autoCut && (inside(C, w.box, 0.16) || P.some((p) => cross(C, p, w.box, 0.05))));
      this.qa = this.qa || { inWall: [], blocked: [] }; const vis = walls.filter((w) => w.G.visible);
      if (vis.some((w) => inside(C, w.box, 0.12))) this.qa.inWall.push(+t.toFixed(2)); if (P.some((p) => vis.some((w) => cross(C, p, w.box, 0) && !doors[w.id]))) this.qa.blocked.push(+t.toFixed(2));
      void valueLabel;
    },
  };
}
const inside = (p, b, m) => p.x > b[0] - m && p.x < b[1] + m && p.z > b[2] - m && p.z < b[3] + m && p.y < b[5] + 0.2;
function cross(a, b, B, m) { let lo = 0, hi = 0.98; for (const [k, i, j] of [['x', 0, 1], ['z', 2, 3], ['y', 4, 5]]) { const d = b[k] - a[k], p = B[i] - m, q = B[j] + m; if (Math.abs(d) < 1e-9) { if (a[k] < p || a[k] > q) return false; continue; } let u = (p - a[k]) / d, v = (q - a[k]) / d; if (u > v) [u, v] = [v, u]; lo = Math.max(lo, u); hi = Math.min(hi, v); if (lo > hi) return false; } return true; }
