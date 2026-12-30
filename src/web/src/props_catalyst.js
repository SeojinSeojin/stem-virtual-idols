// SHORTCUT (Catalyst): bright retro-futuristic sets. Four worlds plus the passage, each centred on the origin:
//   catlab  two transparent chambers, control desk with buttons, catalyst port     catrace  high (old) and low (new) track
//   catgate the wall with the sliding round door, lever pedestal                    catcorr  five stations, 3.2 m apart
//   catpop  arches and the pathway installation for the final chorus
// Everything is a function of time. Motion that explains chemistry reads catalystmath.js; machines read the same contact
// records as the hands (ownership.js deviceState / leverKnob), so a button moves exactly when it is pressed.
import * as THREE from 'three';
import { canvasTex } from './props.js';
import { studioEnv } from './interact.js';
import { textTex, glowTex } from './songworld.js';
import { deviceState, leverKnob } from './ownership.js';
import { energyAt, composition, equilibrium, particleEvents, particlesAt, MODEL } from './catalystmath.js';

export const CC = { tang: '#E76F51', teal: '#2A9D8F', cream: '#F4E9D8', honey: '#E9C46A', petrol: '#294B5B', white: '#FFFAF0' };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const FONT = "Pretendard, 'Noto Sans CJK KR', 'DejaVu Sans', sans-serif";
const NP = 26; // particles per chamber

export function buildCatalyst(W) {
  const E = studioEnv(W.renderer), sb = W.sb, cons = sb.contacts || [], ups = {}, signs = [];
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.04, envMap: E, envMapIntensity: 0.42, ...o });
  const M = { cream: std(CC.cream), white: std(CC.white), tang: std(CC.tang), teal: std(CC.teal), honey: std(CC.honey), petrol: std(CC.petrol), brass: std('#d9a94e', { metalness: 0.85, roughness: 0.25, envMapIntensity: 0.9 }),
    floor: std('#ffffff', { roughness: 0.24, envMapIntensity: 0.5 }), chrome: std('#e8ecec', { metalness: 0.9, roughness: 0.18, envMapIntensity: 1 }) };
  const lit = (c, k = 1.15) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
  const glass = (c = '#e4fbf6', o = 0.16) => new THREE.MeshPhysicalMaterial({ color: c, transparent: true, opacity: o, roughness: 0.03, envMap: E, envMapIntensity: 1.2, depthWrite: false, side: THREE.DoubleSide });
  const add = (g, geo, m, x = 0, y = 0, z = 0, ry = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.y = ry; g.add(q); return q; };
  const box = (g, w, h, d, m, x, y, z, ry) => add(g, new THREE.BoxGeometry(w, h, d), m, x, y, z, ry);
  const cyl = (g, r, h, m, x, y, z, r2 = r, n = 40) => add(g, new THREE.CylinderGeometry(r2, r, h, n), m, x, y, z);
  const arch = (g, R, tube, m, x, y, z, leg = 0) => { const a = add(g, new THREE.TorusGeometry(R, tube, 16, 72, PI), m, x, y + leg, z); if (leg) for (const s of [-1, 1]) cyl(g, tube, leg, m, x + s * R, y + leg / 2, z, tube, 16); return a; };
  const sign = (g, text, h, x, y, z, { fg = CC.petrol, bg = null, ry = 0, px = 150 } = {}) => {
    const c = document.createElement('canvas').getContext('2d'); c.font = `800 ${px}px ${FONT}`; const w = Math.ceil(c.measureText(text).width + px * 0.8), H = Math.ceil(px * 1.5);
    const tex = textTex(`cat|${text}|${fg}|${bg}|${px}`, w, H, (q) => { if (bg) { q.fillStyle = bg; q.beginPath(); q.roundRect(4, 4, w - 8, H - 8, H * 0.32); q.fill(); } q.fillStyle = fg; q.font = `800 ${px}px ${FONT}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(text, w / 2, H / 2 + px * 0.04); });
    tex.anisotropy = 8; const q = add(g, new THREE.PlaneGeometry(h * w / H, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, side: THREE.FrontSide }), x, y, z, ry); signs.push(q); return q;
  };
  const tiles = (a, b, line) => { const t = canvasTex(512, 512, (g) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * 256, j * 256, 256, 256); } g.strokeStyle = line; g.lineWidth = 3; for (const q of [0, 256, 512]) { g.beginPath(); g.moveTo(q, 0); g.lineTo(q, 512); g.moveTo(0, q); g.lineTo(512, q); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  const stage = (name, { floorA = '#f3e6d2', floorB = '#ecdcc3', wall = '#f1dfc4', dado = CC.petrol, R = 9, back = -3.7 } = {}) => {
    const g = (W.sets[name] = new THREE.Group()); W.bloomMap[name] = 1.35; W.envMap[name] = 'bare';
    const tx = tiles(floorA, floorB, '#d9c6a6').clone(); tx.repeat.set(26, 26); tx.needsUpdate = true;
    const f = add(g, new THREE.PlaneGeometry(52, 52), std('#ffffff', { map: tx, roughness: 0.28, envMapIntensity: 0.35 })); f.rotation.x = -PI / 2; f.position.y = -0.002;
    // a horseshoe wall behind and beside the performers; open toward +z, where the camera is
    const c = back + R, wm = std(wall, { side: THREE.DoubleSide, roughness: 0.8, envMapIntensity: 0.25 }), dm = std(dado, { side: THREE.DoubleSide, roughness: 0.55 }), hm = std(CC.honey, { side: THREE.DoubleSide });
    add(g, new THREE.CylinderGeometry(R, R, 7, 96, 1, true), wm, 0, 3.5, c); add(g, new THREE.CylinderGeometry(R - 0.04, R - 0.04, 0.85, 96, 1, true), dm, 0, 0.425, c); add(g, new THREE.CylinderGeometry(R - 0.06, R - 0.06, 0.07, 96, 1, true), hm, 0, 0.89, c);
    const top = add(g, new THREE.CircleGeometry(R, 64), std('#fff6e6', { side: THREE.DoubleSide, roughness: 0.9 }), 0, 7, c); top.rotation.x = PI / 2; g.userData = { R, c };
    return g;
  };
  // machine parts
  const presses = []; // { g, mesh, contact ids are matched by position }
  const button = (g, x, y, z, color, set) => { cyl(g, 0.115, 0.03, M.brass, x, y - 0.05, z, 0.105); const m = cyl(g, 0.085, 0.07, std(color, { roughness: 0.3 }), x, y - 0.035, z, 0.08); m.userData.lamp = add(g, new THREE.TorusGeometry(0.1, 0.008, 8, 40), lit(color, 1.3), x, y - 0.034, z); m.userData.lamp.rotation.x = PI / 2; presses.push({ set, m, x, y, z }); };
  const chamber = (g, x, z, r, h, color, ev, name, y0 = 0.32) => {
    cyl(g, r + 0.12, y0, M.petrol, x, y0 / 2, z, r + 0.06); cyl(g, r + 0.07, 0.07, M.brass, x, y0, z); cyl(g, r + 0.1, 0.16, M.petrol, x, y0 + h + 0.08, z); cyl(g, r + 0.07, 0.05, std(color), x, y0 + h - 0.02, z);
    add(g, new THREE.CylinderGeometry(r, r, h, 56, 1, true), glass(), x, y0 + h / 2, z);
    const I = new THREE.InstancedMesh(new THREE.SphereGeometry(r * 0.105, 20, 14), std('#ffffff', { roughness: 0.25 }), NP); g.add(I);
    const events = particleEvents(NP, false, 14, ev), q = new THREE.Object3D(), c = new THREE.Color(), A = new THREE.Color(CC.tang), B = new THREE.Color(CC.teal);
    return (t, theta) => { // theta = uncatalysed-equivalent model time; every particle moves at the same speed in both chambers (same temperature)
      const P = particlesAt(events, NP, theta);
      for (let i = 0; i < NP; i++) { const a = i * 2.399, k = 0.55 + (i % 5) * 0.09, rr = r * 0.8 * Math.sqrt(((i * 0.618) % 1) * 0.8 + 0.1);
        q.position.set(x + Math.cos(a + t * k * (i % 2 ? 1 : -1)) * rr, y0 + 0.14 + (h - 0.28) * (0.5 + 0.5 * Math.sin(t * k * 0.9 + i * 1.7)), z + Math.sin(a + t * k * (i % 2 ? 1 : -1)) * rr);
        const u = smooth(P[i].since / 0.02), to = P[i].species === 'B'; q.scale.setScalar(1 + 0.5 * Math.max(0, 1 - P[i].since / 0.04) * (P[i].since < 9 ? 1 : 0)); q.updateMatrix(); I.setMatrixAt(i, q.matrix); I.setColorAt(i, c.copy(to ? A : B).lerp(to ? B : A, u)); }
      I.instanceMatrix.needsUpdate = true; if (I.instanceColor) I.instanceColor.needsUpdate = true;
    };
  };
  const flasks = (g, x, y, z, n, seed = 0) => { box(g, n * 0.34 + 0.1, 0.05, 0.3, M.petrol, x, y, z); for (let i = 0; i < n; i++) { const u = x + (i - (n - 1) / 2) * 0.34, m = [M.tang, M.teal, M.honey][(i + seed) % 3]; const p = (i + seed) % 2; if (p) { cyl(g, 0.09, 0.2, m, u, y + 0.125, z, 0.02); cyl(g, 0.022, 0.1, glass('#fff', 0.5), u, y + 0.27, z); } else { add(g, new THREE.SphereGeometry(0.085, 24, 16), m, u, y + 0.11, z); cyl(g, 0.022, 0.12, glass('#fff', 0.5), u, y + 0.23, z); } } };
  const desk = (g, w, z, y = 0.92) => { const s = new THREE.Shape(), r = 0.16, a = w / 2, b = 0.23; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, 0); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, 0); s.quadraticCurveTo(-a, -b, -a + r, -b);
    const ex = (h, m, y0, k = 1) => { const q = add(g, new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 16 }), m, 0, y0, z); q.rotation.x = -PI / 2; q.scale.set(k, k, 1); return q; }; ex(y - 0.12, M.cream, 0.04, 0.95); ex(0.05, M.tang, y - 0.18, 0.97); ex(0.06, M.petrol, y - 0.06); };
  // the port: a brass cradle that is open toward the performers, so a hand can bring the capsule in and take it out
  const port = (g, at) => { const [x, y, z] = at, yb = y - 0.075; cyl(g, 0.075, yb - 0.92 > 0.05 ? yb - 0.92 : 0.05, M.petrol, x, (yb + 0.92) / 2, z, 0.05); cyl(g, 0.052, 0.03, M.brass, x, yb, z);
    const ring = add(g, new THREE.TorusGeometry(0.09, 0.012, 10, 48), lit(CC.teal, 1.2), x, yb - 0.012, z); ring.rotation.x = PI / 2; return ring; };

  // ================= A. catalyst lab =================
  const lab = stage('catlab');
  desk(lab, 3.0, 0.62); const labPort = (sb.catalyst || {}).port || [0, 1.13, 0.46]; const ringA = port(lab, labPort);
  button(lab, -1.05, 0.99, 0.56, CC.tang, 'catlab'); button(lab, 1.05, 0.99, 0.56, CC.teal, 'catlab');
  const chU = chamber(lab, -2.15, -2.0, 0.62, 2.3, CC.tang, 11), chC = chamber(lab, 2.15, -2.0, 0.62, 2.3, CC.teal, 23);
  sign(lab, 'Without', 0.3, -2.15, 3.02, -1.5, { bg: CC.tang, fg: '#fff' }); sign(lab, 'With catalyst', 0.3, 2.15, 3.02, -1.5, { bg: CC.teal, fg: '#fff' });
  arch(lab, 1.15, 0.09, M.tang, 0, 0, -3.3, 1.5); arch(lab, 0.95, 0.06, M.honey, 0, 0, -3.25, 1.5); { const w = add(lab, new THREE.CircleGeometry(0.62, 48), lit('#fff1cf', 1.05), 0, 1.75, -3.35); void w; add(lab, new THREE.TorusGeometry(0.66, 0.06, 12, 56), M.petrol, 0, 1.75, -3.33); for (const a of [0, PI / 2]) { const b = box(lab, 1.24, 0.035, 0.03, M.petrol, 0, 1.75, -3.32); b.rotation.z = a; } }
  flasks(lab, -4.3, 1.5, -1.6, 4); flasks(lab, -4.3, 2.1, -1.6, 4, 1); flasks(lab, 4.3, 1.5, -1.6, 4, 2); flasks(lab, 4.3, 2.1, -1.6, 4, 1);
  for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([V(s * 2.15, 2.75, -2.0), V(s * 2.15, 3.5, -2.2), V(s * 1.4, 3.75, -2.9), V(s * 0.6, 3.75, -3.2), V(0, 3.4, -3.3)]); add(lab, new THREE.TubeGeometry(c, 60, 0.07, 14), s < 0 ? M.tang : M.teal); }
  ups.catlab = (t, o) => { const e = (sb.swev || []).find((q) => q.type === 'lab' && t >= q.t0 && t < q.t1) || { t0: 0, k: 0.12 }, base = (e.th0 || 0) + (t - e.t0) * e.k, c0 = e.cat ?? 1e9;
    chU(t, base); chC(t, base + Math.max(0, t - c0) * e.k * (MODEL.gain - 1)); ringA.material.color.set(CC.teal).multiplyScalar(t > c0 ? 1.5 + 0.7 * o.bp : 0.7); };

  // ================= B. reaction race =================
  const race = stage('catrace', { floorA: '#f0e2ca', floorB: '#f6ecdb', wall: '#bfe0d8', dado: CC.tang, R: 11, back: -5.2 });
  const TX = 3.7, ty = (x, cat) => 1.1 + (energyAt(x, cat) + 20) * 0.0245, tk = (cat, z) => { const p = []; for (let i = 0; i <= 90; i++) p.push(V(-TX + 2 * TX * i / 90, ty(i / 90, cat), z)); return new THREE.CatmullRomCurve3(p); };
  const tracks = [[false, -3.1, M.tang], [true, -2.55, M.teal]].map(([cat, z, m]) => { const c = tk(cat, z), g = race; for (const d of [-0.13, 0.13]) { const c2 = tk(cat, z + d); add(g, new THREE.TubeGeometry(c2, 160, 0.032, 10), m); } for (let i = 1; i < 30; i++) { const p = c.getPointAt(i / 30); box(g, 0.05, 0.03, 0.34, M.cream, p.x, p.y - 0.02, z); } for (let i = 0; i <= 8; i++) { const p = c.getPointAt(i / 8); cyl(g, 0.035, p.y, M.petrol, p.x, p.y / 2, z, 0.035, 14); }
    const pod = new THREE.Group(); race.add(pod); add(pod, new THREE.SphereGeometry(0.21, 32, 20), glass(cat ? '#c9fff3' : '#ffe0d5', 0.42)); const core = add(pod, new THREE.SphereGeometry(0.12, 24, 16), lit(cat ? CC.teal : CC.tang, 1.25)); box(pod, 0.36, 0.06, 0.26, M.brass, 0, -0.19, 0); return { cat, c, pod, core }; });
  for (const [s, l, c] of [[-1, 'A', CC.honey], [1, 'B', CC.honey]]) { cyl(race, 0.62, 0.14, M.petrol, s * TX, s < 0 ? 1.44 : 0.95, -2.82); cyl(race, 0.5, s < 0 ? 1.4 : 0.9, M.cream, s * TX, s < 0 ? 0.7 : 0.45, -2.82, 0.46); sign(race, l, 0.8, s * (TX + 0.1), s < 0 ? 2.35 : 1.95, -3.35, { bg: c }); }
  sign(race, 'Old route', 0.34, 0, 3.98, -3.0, { bg: CC.tang, fg: '#fff' }); sign(race, 'New route', 0.34, 0, 2.92 - 0.35, -2.2, { bg: CC.teal, fg: '#fff' });
  for (const x of [-0.62, 0.62]) { cyl(race, 0.2, 0.86, x < 0 ? M.tang : M.teal, x, 0.45, 0.46, 0.15); cyl(race, 0.17, 0.06, M.petrol, x, 0.9, 0.46); button(race, x, 0.99, 0.46, x < 0 ? CC.tang : CC.teal, 'catrace'); }
  ups.catrace = (t) => { const e = (sb.swev || []).filter((q) => q.type === 'race' && t >= q.t0).pop();
    for (const k of tracks) { const p = e ? composition((t - e.t0) * e.k, k.cat).B / equilibrium(k.cat).B : 0, u = clamp(p * 1.0, 0, 1), q = k.c.getPointAt(u); k.pod.position.set(q.x, q.y + 0.24, q.z); const f = k.c.getTangentAt(u); k.pod.rotation.z = Math.atan2(f.y, f.x); } };

  // ================= the passage =================
  const gate = (W.sets.catgate = new THREE.Group()); W.bloomMap.catgate = 1.35; W.envMap.catgate = 'bare';
  { const tx = tiles('#f3e6d2', '#ecdcc3', '#d9c6a6').clone(); tx.repeat.set(26, 26); tx.needsUpdate = true; const f = add(gate, new THREE.PlaneGeometry(52, 52), std('#ffffff', { map: tx, roughness: 0.28, envMapIntensity: 0.35 })); f.rotation.x = -PI / 2; f.position.y = -0.002;
    const R = 11; add(gate, new THREE.CylinderGeometry(R, R, 8, 96, 1, true), std('#f3dcb4', { side: THREE.DoubleSide, roughness: 0.8, envMapIntensity: 0.25 }), 0, 4, 0); add(gate, new THREE.CylinderGeometry(R - 0.05, R - 0.05, 0.9, 96, 1, true), std(CC.teal, { side: THREE.DoubleSide }), 0, 0.45, 0); }
  const DW = 1.12, DH = 1.45, wallShape = new THREE.Shape([[-10, 0], [-DW, 0]].map((p) => new THREE.Vector2(...p))); wallShape.lineTo(-DW, DH); wallShape.absarc(0, DH, DW, PI, 0, true); wallShape.lineTo(DW, 0); wallShape.lineTo(10, 0); wallShape.lineTo(10, 2.95); wallShape.lineTo(-10, 2.95); wallShape.closePath();
  add(gate, new THREE.ExtrudeGeometry(wallShape, { depth: 0.3, bevelEnabled: false, curveSegments: 48 }), std('#f1dfc4', { roughness: 0.75, envMapIntensity: 0.25 }), 0, 0, -0.15); box(gate, 20, 0.1, 0.4, M.honey, 0, 2.98, 0);
  for (const z of [0.18, -0.18]) { arch(gate, DW + 0.07, 0.075, M.tang, 0, 0, z, DH); arch(gate, DW + 0.24, 0.05, M.honey, 0, 0, z, DH); }
  const leafS = new THREE.Shape(); leafS.moveTo(0, 0); leafS.lineTo(DW, 0); leafS.lineTo(DW, DH); leafS.absarc(0, DH, DW, 0, PI / 2, false); leafS.closePath();
  const leaves = [-1, 1].map((s) => { const L = new THREE.Group(); gate.add(L); const q = add(L, new THREE.ExtrudeGeometry(leafS, { depth: 0.07, bevelEnabled: false, curveSegments: 32 }), M.petrol, 0, 0, -0.035); q.scale.x = s; if (s < 0) q.material = std(CC.petrol, { side: THREE.DoubleSide }); for (const z of [0.045, -0.045]) { const w = add(L, new THREE.TorusGeometry(0.26, 0.03, 10, 40), M.brass, s * 0.52, 1.5, z); void w; box(L, 0.05, 0.5, 0.05, M.brass, s * 0.12, 1.05, z); } add(L, new THREE.CircleGeometry(0.25, 40), lit('#ffe6b0', 1.0), s * 0.52, 1.5, 0.043); return [L, s]; });
  // beyond the door (−z): the low new route runs straight on; the old route climbs over the wall
  const strip = box(gate, 1.5, 0.012, 7.6, std(CC.teal, { roughness: 0.35 }), 0, 0.0, -4.2), dash = []; void strip; for (let i = 0; i < 9; i++) dash.push(box(gate, 0.16, 0.014, 0.46, lit(CC.white, 1.05), 0, 0.002, -0.8 - i * 0.85));
  { const p = []; for (let i = 0; i <= 80; i++) p.push(V(-2.35, 0.55 + energyAt(i / 80, false) * 0.04, 5 - 10 * i / 80)); for (const d of [-0.35, 0.35]) add(gate, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => V(q.x + d, Math.max(0.05, q.y), q.z))), 120, 0.05, 10), M.tang); for (let i = 4; i < 77; i += 3) box(gate, 0.7, 0.04, 0.08, M.cream, -2.35, Math.max(0.05, p[i].y), p[i].z); }
  for (const s of [1, -1]) sign(gate, 'Old route', 0.32, -2.35, 3.28, s * 0.55, { bg: CC.tang, fg: '#fff', ry: s > 0 ? 0 : PI }); sign(gate, 'New route', 0.3, 0, 2.2, 0.24, { bg: CC.teal, fg: '#fff' }); sign(gate, 'New route', 0.3, 0, 2.2, -0.24, { bg: CC.teal, fg: '#fff', ry: PI });
  const LV = cons.find((c) => c.kind === 'lever'), lever = new THREE.Group(); gate.add(lever);
  if (LV) { const [x, y, z] = LV.pivot; cyl(gate, 0.2, y, M.teal, x, y / 2, z, 0.14); cyl(gate, 0.17, 0.07, M.petrol, x, y, z); lever.position.set(x, y, z); cyl(lever, 0.017, LV.len - 0.02, M.chrome, 0, LV.len / 2, 0, 0.014, 16); add(lever, new THREE.SphereGeometry(0.034, 24, 16), M.tang, 0, LV.len, 0); }
  ups.catgate = (t) => { if (LV) lever.rotation.x = leverKnob(LV, t)[3]; const e = (sb.swev || []).find((q) => q.type === 'gate'), k = e ? smooth((t - e.t0) / (e.t1 - e.t0)) : 0; for (const [L, s] of leaves) L.position.x = s * k * (DW - 0.04); dash.forEach((d, i) => { d.material.color.set(CC.white).multiplyScalar(k > 0.5 ? 0.85 + 0.5 * Math.max(0, Math.sin(t * 9 - i * 0.9)) : 0.6); }); };

  // ================= C. five things corridor =================
  const cor = (W.sets.catcorr = new THREE.Group()), SP = 3.2; W.bloomMap.catcorr = 1.35; W.envMap.catcorr = 'bare'; const stationUp = [];
  { const tx = tiles('#f6ecdb', '#efdfc5', '#dcc9a8').clone(); tx.repeat.set(30, 26); tx.needsUpdate = true; const f = add(cor, new THREE.PlaneGeometry(60, 52), std('#ffffff', { map: tx, roughness: 0.26, envMapIntensity: 0.35 }), SP * 2, 0, 0); f.rotation.x = -PI / 2; f.position.y = -0.002; box(cor, 40, 6, 0.2, std('#f7ecd9', { roughness: 0.8, envMapIntensity: 0.25 }), SP * 2, 3, -2.5); box(cor, 40, 6, 0.2, std('#f7ecd9', { roughness: 0.8, envMapIntensity: 0.2 }), SP * 2, 3, 6.5); }
  ['#E76F51', '#2A9D8F', '#E9C46A', '#294B5B', '#E76F51'].forEach((c, i) => { const x = SP * i, m = std(c), alt = [M.honey, M.cream, M.teal, M.honey, M.teal][i];
    arch(cor, 1.32, 0.13, m, x, 0, -1.7, 1.5); arch(cor, 1.06, 0.07, alt, x, 0, -1.75, 1.5); const s = new THREE.Shape(); s.moveTo(-1.25, 0); s.lineTo(1.25, 0); s.lineTo(1.25, 1.5); s.absarc(0, 1.5, 1.25, 0, PI, false); s.closePath(); add(cor, new THREE.ShapeGeometry(s, 48), std(c, { roughness: 0.7, envMapIntensity: 0.2 }), x, 0, -2.36); box(cor, SP, 0.5, 0.06, M.petrol, x, 0.25, -2.38);
    sign(cor, String(i + 1), 0.95, x + (i === 4 ? -0.72 : 0.76), 2.28, -1.52, { fg: c, bg: CC.white, px: 220 }); }); // the numeral sits beside the head, never behind it
  { // station machines, right of the performer's mark (screen left): what stays the same
    const step = (x, m1, m2) => { cyl(cor, 0.24, 1.0, m1, x - 0.95, 0.5, -1.1, 0.24); cyl(cor, 0.24, 0.72, m2, x - 0.42, 0.36, -1.1, 0.24); }; step(0, M.honey, M.teal);
    const X = SP; cyl(cor, 0.05, 1.5, M.brass, X - 0.82, 0.75, -1.15); box(cor, 0.95, 0.04, 0.05, M.brass, X - 0.82, 1.5, -1.15); for (const d of [-0.42, 0.42]) { cyl(cor, 0.17, 0.04, M.honey, X - 0.82 + d, 1.14, -1.15); cyl(cor, 0.006, 0.36, M.brass, X - 0.82 + d, 1.32, -1.15); add(cor, new THREE.SphereGeometry(0.1, 24, 16), d < 0 ? M.tang : M.honey, X - 0.82 + d, 1.26, -1.15); }
    for (const d of [-1.05, -0.5]) { const q = SP * 2 + d; add(cor, new THREE.CylinderGeometry(0.21, 0.21, 1.3, 40, 1, true), glass('#ffffff', 0.35), q, 0.85, -1.15); cyl(cor, 0.24, 0.2, M.petrol, q, 0.1, -1.15); cyl(cor, 0.19, 1.3 * MODEL.kf / (MODEL.kf + MODEL.kr), M.teal, q, 0.2 + 0.65 * MODEL.kf / (MODEL.kf + MODEL.kr), -1.15); }
    const Y = SP * 3 - 0.78; cyl(cor, 0.42, 0.1, M.cream, Y, 1.25, -1.2).rotation.x = PI / 2; add(cor, new THREE.TorusGeometry(0.43, 0.045, 12, 56), M.brass, Y, 1.25, -1.14); const nd = box(cor, 0.035, 0.34, 0.03, M.tang, Y, 1.25, -1.1); nd.geometry.translate(0, 0.15, 0); nd.rotation.z = 0.5; cyl(cor, 0.06, 0.85, M.brass, Y, 0.42, -1.2);
  }
  const P5 = (sb.catalyst || {}).port5 || [SP * 4, 1.13, 0.46]; { const g5 = new THREE.Group(); g5.position.set(P5[0], 0, 0); cor.add(g5); cyl(g5, 0.26, 0.86, M.cream, 0, 0.43, P5[2], 0.2); cyl(g5, 0.24, 0.06, M.petrol, 0, 0.9, P5[2]); const r5 = port(cor, P5); stationUp.push((t, bp) => r5.material.color.set(CC.teal).multiplyScalar(1.0 + 0.7 * bp)); }
  ups.catcorr = (t, o) => stationUp.forEach((f) => f(t, o.bp));

  // ================= D. catalyst pop stage =================
  const pop = stage('catpop', { floorA: '#f7e3c8', floorB: '#f3d9b8', wall: '#f6cfa6', dado: CC.teal, R: 10, back: -6.2 });
  const arches = [[4.3, 0.3, M.tang, -4.9], [3.6, 0.24, M.honey, -4.5], [2.95, 0.2, M.teal, -4.1], [2.4, 0.13, M.white, -3.8]].map(([R, r, m, z]) => { const g = new THREE.Group(); pop.add(g); arch(g, R, r, m, 0, 0, z, 0.9); return g; });
  const bulbs = []; for (let i = 0; i <= 22; i++) { const a = PI * i / 22; bulbs.push(add(pop, new THREE.SphereGeometry(0.07, 16, 12), lit('#fff0c4', 1.2), Math.cos(a) * 3.6, 0.9 + Math.sin(a) * 3.6, -4.22)); }
  const disc = cyl(pop, 2.75, 0.012, std(CC.cream, { roughness: 0.2 }), 0, -0.004, 0, 2.75, 96), rings = [2.78, 2.05, 1.3].map((R, i) => { const q = add(pop, new THREE.RingGeometry(R - 0.05, R + 0.05, 96), lit([CC.tang, CC.teal, CC.honey][i], 1), 0, 0.006 + i * 0.001, 0); q.rotation.x = -PI / 2; return q; }); void disc;
  const curve = (cat) => { const p = []; for (let i = 0; i <= 100; i++) p.push(V(-2.3 + 4.6 * i / 100, 2.0 + energyAt(i / 100, cat) * 0.0215, -3.45 + (cat ? 0.12 : 0))); return new THREE.CatmullRomCurve3(p); };
  const cU = curve(false), cC = curve(true), gU = new THREE.TubeGeometry(cU, 200, 0.055, 12), gC = new THREE.TubeGeometry(cC, 200, 0.075, 12); add(pop, gU, M.tang); const newRoute = add(pop, gC, lit(CC.teal, 1.25));
  const runners = [cU, cC].flatMap((c, j) => Array.from({ length: j ? 4 : 1 }, (_, i) => ({ c, cat: !!j, off: i / 4, m: add(pop, new THREE.SphereGeometry(0.12, 24, 16), lit(j ? '#fff6d8' : CC.honey, 1.35)) })));
  const beams = [-2.1, -1.4, 1.4, 2.1].map((x, i) => { const q = cyl(pop, 0.55, 5, new THREE.MeshBasicMaterial({ color: i % 2 ? CC.teal : CC.tang, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), x, 3.4, -2.9, 0.04, 32); return q; });
  const evAt = (type, t) => (sb.swev || []).find((q) => q.type === type && t >= q.t0 && t < q.t1);
  ups.catpop = (t, o) => { const d = evAt('popDown', t), u = evAt('popUp', t), op = evAt('popOpen', t), k = d ? smooth((t - d.t0) / 0.55) : 1, op1 = op ? smooth((t - op.t0) / 0.5) : 0;
    gC.setDrawRange(0, Math.floor(200 * k) * 12 * 6); newRoute.visible = k > 0.01; for (const r of runners) { r.m.visible = k > 0.98 || !r.cat; const T0 = u ? u.t0 : 0, s = r.cat ? 0.16 * MODEL.gain : 0.16; r.m.position.copy(r.c.getPointAt(((t - T0) * s + r.off) % 1)); }
    arches.forEach((a, i) => { const e = 1 + op1 * 0.07 * (4 - i) + 0.012 * o.bp; a.scale.set(e, 1 + op1 * 0.03 * (4 - i), 1); }); bulbs.forEach((b, i) => { const n = 0.75 + 0.8 * Math.max(0, Math.sin(t * 5.2 - i * 0.55)) ** 3; b.material.color.set('#fff0c4').multiplyScalar(n); });
    rings.forEach((r, i) => r.material.color.set([CC.tang, CC.teal, CC.honey][i]).multiplyScalar(0.85 + 0.5 * o.bp)); beams.forEach((b, i) => { b.rotation.z = (i < 2 ? 1 : -1) * (0.16 + 0.13 * Math.sin(t * 1.3 + i)); b.material.opacity = 0.05 + 0.08 * o.bp; }); };

  return {
    update(active, t, o) {
      for (const p of presses) { if (p.set !== active) continue; const c = cons.find((k) => k.kind === 'press' && k.set === active && Math.hypot(k.at[0] - p.x, k.at[2] - p.z) < 0.02 && t >= k.t0 && t < k.t1 + 0.4), s = c ? deviceState(c, t) : 0; p.m.position.y = p.y - 0.035 - (c ? c.depth : 0) * s; p.m.userData.lamp.material.color.setScalar(1).multiply(p.m.material.color).multiplyScalar(1 + 1.6 * (c && t > c.tm ? 1 : 0)); }
      const busy = (sb.panels || []).some((q) => t >= q.t0 && t < q.t1); for (const s of signs) s.visible = !busy; // a teaching panel is the only text on screen
      if (ups[active]) ups[active](t, o);
    },
  };
}
void glowTex;
