// SHORTCUT (Catalyst): BOMI (the scientist) and HAEON (the catalyst) are inside a flask of clear solution.
//   catsol   the solution: pearl floor, water light, rising bubbles, glass beads that turn from A (rose) to B (blue)
//   catgate  a ridge of crystals that parts when the catalyst opens a new pathway
//   catfive  five large bubbles, one for each thing that stays the same
//   cattop   the surface: they have come up onto still, mirror-like water under a morning sky
// `flow` events in the storyboard set the reaction speed. The same number drives the bead reaction, the current and the bubbles,
// so "faster" is always visible as faster. The bead reaction itself reads catalystmath.js.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { studioEnv } from './interact.js';
import { sceneryKit, rng } from './scenery.js';
import { particleEvents, particlesAt } from './catalystmath.js';

export const CC = { a: '#F28FA8', b: '#5B8DEF', cat: '#2FA79B', ink: '#2A3556', pearl: '#F6F4FB', lilac: '#C9BCEB' };
const PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const FONT = "Pretendard, 'Noto Sans CJK KR', 'DejaVu Sans', sans-serif";

export function buildCatalyst(W) {
  const K = sceneryKit(W, studioEnv(W.renderer)), sb = W.sb, ups = {}, suns = {}, o = new THREE.Object3D(), col = new THREE.Color();
  // ---------- reaction speed ----------
  // flow: [{ t0, rate, ramp }]; rate 1 = without catalyst, MODEL.gain = with it. phase(t) = integral of the rate.
  const flows = (sb.swev || []).filter((e) => e.type === 'flow');
  const rateAt = (t) => { let r = 1; for (const f of flows) if (t >= f.t0) r += (f.rate - r) * smooth((t - f.t0) / (f.ramp || 0.35)); return r; };
  const PH = [0]; for (let i = 1; i <= 4300; i++) PH.push(PH[i - 1] + rateAt(i / 100) / 100); const phase = (t) => { const x = clamp(t * 100, 0, 4299), i = Math.floor(x); return PH[i] + (PH[i + 1] - PH[i]) * (x - i); };
  const set = (name, sun, bloom = 1.3) => { const g = (W.sets[name] = new THREE.Group()); W.bloomMap[name] = bloom; W.envMap[name] = 'bare'; suns[name] = sun; return g; };
  const WATER = [[0, '#ffffff'], [0.16, '#f2fbff'], [0.3, '#c9e5fc'], [0.42, '#a9cdf6'], [0.5, '#b4c4f3'], [0.56, '#c3c3f1'], [1, '#d3c9f0']], HAZE = '#b4c4f3';
  const wsun = (x = 0, half = 7.5) => ({ dir: [-0.35, 1, 0.5], at: [x, 0, 0], half, lit: [0.86, 0.9, 1.0], shade: [0.6, 0.66, 0.88], water: 0.34, haze: HAZE });
  const pearl = (far) => K.std(CC.pearl, { roughness: 0.5, envMapIntensity: 0.35 }, { far });

  // current: thin lines of light that stretch with the speed; always behind the performers, whichever way the camera looks
  const current = (g, x, wide, R, op = 0.9, zf = -1) => {
    const NL = 54, span = wide * 2 + 3, wrap = (v) => ((v % span) + span) % span - span / 2, L = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: K.disc, color: '#ffffff', transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), NL); L.frustumCulled = false; L.renderOrder = 2; g.add(L); const LD = Array.from({ length: NL }, () => [R(), 0.25 + R() * 4.4, zf - R() * 5.5, 0.7 + R() * 0.7, 0.014 + 0.02 * R()]);
    return (ph, fast, q) => { L.visible = fast > 0.02; if (!L.visible) return; const back = q.camera && q.camera.position.z < -1.5; LD.forEach(([u, y, z, v, h], i) => { o.position.set(x + wrap(u * span + ph * 2.4 * v), y, back ? 1.5 - z : z); o.rotation.set(0, 0, 0); o.scale.set(2.6 * v * fast, h * 2.6, 1); o.updateMatrix(); L.setMatrixAt(i, o.matrix); }); L.instanceMatrix.needsUpdate = true; L.material.opacity = op * fast; };
  };
  // one body of water: dome, floor, far glass wall with its scale, light shafts, bubbles, beads and current lines
  const water = (g, { x = 0, wide = 7, seed = 1, beads = 74, clear = 1.7 }) => {
    K.dome(g, WATER, x); const f = K.flat(g, 120, 120, pearl([26, x]), x, -0.002, 0); void f; const R = rng(seed);
    // the wall of the flask, far away: a soft white scale, so the place reads as "inside a flask"
    const scale = K.paint(2048, 1024, (c, w, h) => { c.strokeStyle = c.fillStyle = '#ffffff'; c.lineCap = 'round'; c.font = `700 58px ${FONT}`; c.textBaseline = 'middle'; for (let k = 0; k < 2; k++) for (let i = 0; i < 26; i++) { const y = h - 90 - i * 34, big = i % 5 === 0, x0 = 300 + k * 1024; c.lineWidth = big ? 11 : 6; c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + (big ? 190 : 100), y); c.stroke(); if (big && i) c.fillText(`${i * 10} mL`, x0 + 225, y); } });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 20, 96, 1, true, PI * 0.62, PI * 0.76), new THREE.MeshBasicMaterial({ map: scale, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, fog: false, toneMapped: false })); wall.position.set(x, 9.2, 0); wall.renderOrder = -10; scale.wrapS = THREE.RepeatWrapping; scale.repeat.x = -1; g.add(wall);
    const rays = Array.from({ length: 7 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6 + R() * 2.6, 15), new THREE.MeshBasicMaterial({ map: K.shaft, color: '#ffffff', transparent: true, opacity: 0.3, depthWrite: false, fog: false, side: THREE.DoubleSide, toneMapped: false })); m.position.set(x + (i - 3) * wide * 0.42 + R(), 6.2, -5 - R() * 5); m.rotation.z = 0.24 + 0.1 * R(); m.renderOrder = -8; g.add(m); return m; });
    // bubbles
    const NB = 120, B = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 28, 20), K.film(), NB); B.frustumCulled = false; B.renderOrder = 3; g.add(B);
    const spot = () => { let a, z; do { a = (R() - 0.5) * 2 * wide; z = 1.6 - R() * 9.5; } while (Math.abs(a) < clear && z > -1.5); return [x + a, z]; };
    const BD = Array.from({ length: NB }, () => { const [a, z] = spot(); return [a, z, 0.018 + 0.13 * R() ** 4 + (R() < 0.06 ? 0.14 : 0), R() * 7, 0.22 + 0.25 * R(), R() * 6.28]; });
    // beads: the reacting molecules
    const M = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 32, 22), K.std('#ffffff', { roughness: 0.12, envMapIntensity: 0.85 }, { rim: 0.75, wrap: 0.6 }), beads); M.frustumCulled = false; M.castShadow = false; M.receiveShadow = true; g.add(M); const ev = particleEvents(beads, false, 14, seed + 10), A = new THREE.Color(CC.a), C = new THREE.Color(CC.b);
    const MD = Array.from({ length: beads }, () => { let [a, z] = spot(); z = Math.min(z, 0.2); return [a, 0.35 + R() * 4.3, z - 0.6, 0.075 + 0.1 * R(), R() * 6.28, 0.6 + R() * 0.8]; });
    const streaks = current(g, x, wide, R);
    const span = wide * 2 + 3, wrap = (v) => ((v % span) + span) % span - span / 2;
    return (t, q) => { const rate = q.rate ?? rateAt(t), ph = q.phase ?? phase(t), e = q.lab, fast = clamp((rate - 1) / 3), P = e === undefined ? null : particlesAt(ev, beads, e);
      const behind = q.camera && q.camera.position.z < -1.5; rays.forEach((r, i) => { r.visible = !behind; /* seen from the far side they would veil the performers */ r.material.opacity = 0.2 + 0.1 * Math.sin(t * 0.8 + i * 1.9); });
      BD.forEach(([a, z, s, y0, v, w], i) => { const y = (y0 + ph * v) % 7; o.position.set(a + 0.09 * Math.sin(ph * 0.9 + w), y, z); o.rotation.set(0, 0, 0); const k = s * smooth(y / 0.25) * smooth((7 - y) / 0.6); o.scale.set(k * (1 - 0.12 * fast), k * (1 + 0.35 * fast), k); o.updateMatrix(); B.setMatrixAt(i, o.matrix); }); B.instanceMatrix.needsUpdate = true;
      MD.forEach(([a, y, z, s, w, v], i) => { const X = wrap(a - x + (ph - t) * 0.5 * v * 1.4), pop = P && P[i].since < 5 ? Math.max(0, 1 - P[i].since / 0.05) : 0, isB = P ? P[i].species === 'B' : i % 2 === 1, u = P ? smooth(P[i].since / 0.02) : 1, near = Math.abs(X) < clear && z > -1.8 ? 1.3 : 0;
        o.position.set(x + X, y + 0.13 * Math.sin(ph * 0.55 * v + w) + near, z - near); o.rotation.set(0, 0, 0); const k = s * (1 + 0.7 * pop) * smooth((span / 2 - Math.abs(X)) / 0.8); o.scale.set(k * (1 + 0.3 * fast), k * (1 - 0.06 * fast), k); o.updateMatrix(); M.setMatrixAt(i, o.matrix); M.setColorAt(i, col.copy(isB ? A : C).lerp(isB ? C : A, P ? u : 1)); }); M.instanceMatrix.needsUpdate = true; if (M.instanceColor) M.instanceColor.needsUpdate = true;
streaks(ph, fast, q); };
  };
  const QZ = [K.std('#e4e2fb', { roughness: 0.2, envMapIntensity: 0.5, flatShading: true }, { rim: 0.35, wrap: 0.7 }), K.std('#bcc6f5', { roughness: 0.2, envMapIntensity: 0.5, flatShading: true }, { rim: 0.35, wrap: 0.7 }), K.std('#f1cfe4', { roughness: 0.2, envMapIntensity: 0.5, flatShading: true }, { rim: 0.35, wrap: 0.7 })];
  const crystal = (g, x, z, h, r, tx, tz, k) => { const q = K.add(g, K.crystalGeo, QZ[k % 3], x, -0.05, z, k * 0.7); q.scale.set(r, h, r); q.rotation.set(tx, k * 0.7, tz); return q; };
  const cluster = (g, x, z, s, seed) => { const r = rng(seed); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + r(), q = i ? 0.16 * s : 0; crystal(g, x + Math.cos(a) * q, z + Math.sin(a) * q, s * (i ? 0.35 + 0.4 * r() : 0.95), s * (0.07 + 0.05 * r()), i ? Math.sin(a) * 0.4 : 0, i ? -Math.cos(a) * 0.4 : 0.05, i + seed); } };

  // ================= the solution =================
  { const g = set('catsol', wsun()), d = new THREE.Group(), up = water(g, { seed: 3 }); for (const [x, z, s, k] of [[-3.6, -2.7, 1.15, 1], [-4.6, -1.9, 0.75, 2], [3.7, -2.9, 1.3, 3], [4.7, -2.0, 0.8, 4], [-6.4, -4.6, 1.9, 5], [6.6, -4.8, 2.1, 6], [-1.9, -5.4, 0.9, 7], [2.3, -5.8, 1.0, 8]]) cluster(d, x, z, s, k); K.bake(d, g);
    ups.catsol = (t, q) => { const e = (sb.swev || []).filter((s) => s.type === 'lab' && t >= s.t0).pop(), th = e ? (e.th0 || 0) + ((q.phase ?? phase(t)) - (q.phase0 ?? phase(e.t0))) * e.k : 0; up(t, { ...q, lab: th }); }; }

  // ================= the crystal ridge =================
  { const g = set('catgate', wsun(0, 9)), up = water(g, { seed: 8, clear: 2.0 }), halves = [-1, 1].map((s) => { const L = new THREE.Group(), d = new THREE.Group(), r = rng(40 + s); g.add(L); for (let i = 0; i < 46; i++) { const u = (i % 23) / 22, row = Math.floor(i / 23), x = s * (0.16 + u * 7.4), h = (1.7 + 1.5 * Math.sin(u * PI * 0.9 + 0.5) + 0.75 * r()) * (row ? 0.62 : 1); crystal(d, x, (row ? 0.42 : -0.1) + (r() - 0.5) * 0.3, h, 0.19 + 0.13 * r(), (r() - 0.5) * 0.14 + (row ? 0.12 : 0), -s * (0.03 + 0.16 * r()), i + (s > 0 ? 1 : 0)); } K.bake(d, L); return [L, s]; });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 6.4), new THREE.MeshBasicMaterial({ map: K.disc, color: '#ffffff', transparent: true, depthWrite: false, toneMapped: false })); glow.position.set(0, 1.9, -1.1); glow.renderOrder = 1; g.add(glow);
    const path = K.flat(g, 1.9, 11, new THREE.MeshBasicMaterial({ map: K.disc, color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), 0, 0.008, -1.4); path.renderOrder = 1;
    ups.catgate = (t, q) => { up(t, q); const e = (sb.swev || []).find((s) => s.type === 'gate'), k = e ? smooth((t - e.t0) / (e.t1 - e.t0)) : 0; for (const [L, s] of halves) { L.position.x = s * 1.12 * k; L.rotation.z = -s * 0.05 * k; } glow.material.opacity = 0.75 * k * (1 - smooth((t - (e ? e.t1 : 0) - 0.2) / 0.5) * 0.75); glow.visible = !(q.camera && q.camera.position.z < -1.5); path.material.opacity = 0.8 * k; }; }

  // ================= five things that stay the same =================
  const SP = 3.2;
  { const g = set('catfive', wsun(SP * 2, 11)), up = water(g, { x: SP * 2, wide: 13, seed: 5, beads: 90, clear: 0 }), d = new THREE.Group(), film = K.film({ a: 0.95 }), balls = [];
    for (let i = -1; i < 6; i++) { cluster(d, SP * i + 1.62, -2.6, 1.1 + 0.25 * (i & 1), i + 30); cluster(d, SP * i + 1.35, -3.6, 1.7, i + 50); } K.bake(d, g);
    const SHIFT = [0.56, 0.56, 0.6, 0.56, -0.6]; for (let i = 0; i < 5; i++) { const q = new THREE.Group(), tint = ['#ffd9e4', '#d9e5ff', '#e4dcff', '#d8f1f0', '#ffe3ee'][i]; q.position.set(SP * i + SHIFT[i] * 1.25, 1.95, -1.75); g.add(q); const core = new THREE.Mesh(new THREE.CircleGeometry(0.98, 64), new THREE.MeshBasicMaterial({ map: K.paint(512, 512, (c, w) => { const r = c.createRadialGradient(w * 0.4, w * 0.36, 20, w / 2, w / 2, w / 2); r.addColorStop(0, '#ffffff'); r.addColorStop(0.6, tint); r.addColorStop(1, tint + '00'); c.fillStyle = r; c.fillRect(0, 0, w, w); c.fillStyle = CC.ink; c.font = `800 250px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), w / 2, w / 2 + 12); }), transparent: true, depthWrite: false, toneMapped: false })); core.renderOrder = 2; q.add(core); const s = new THREE.Mesh(new THREE.SphereGeometry(1.02, 64, 44), film); s.renderOrder = 4; q.add(s); balls.push([q, core, i]); }
    ups.catfive = (t, q) => { up(t, q); for (const [b, core, i] of balls) { b.position.y = 1.95 + 0.05 * Math.sin(t * 1.3 + i * 1.7); core.quaternion.copy(q.camera.quaternion); core.visible = !(sb.catTags || []).some((p) => t >= p.t0 - 0.2 && t < p.t1) && !(sb.panels || []).some((p) => t >= p.t0 && t < p.t1); } }; }

  // ================= the surface =================
  { const g = set('cattop', { dir: [-0.5, 0.85, 0.6], at: [0, 0, 0], half: 7, lit: [1, 1, 1], shade: [0.8, 0.78, 0.92], haze: '#fbeaf2' }, 1.4);
    K.dome(g, [[0, '#a9c0f2'], [0.2, '#c3cdf6'], [0.34, '#dccff3'], [0.43, '#f7d9ea'], [0.485, '#ffeef0'], [0.5, '#fff8f4'], [1, '#fff8f4']]); K.clouds(g, { hi: '#ffffff', lo: '#d9c4ea', seed: 9, n: 18, y0: 5, y1: 38, op: 0.95, size: 38 });
    const uT = { value: 0 }, burst = { value: -1 }, sea = new Reflector(new THREE.PlaneGeometry(420, 420), { textureWidth: Math.min(2048, Math.round(W.renderer.domElement.width)), textureHeight: Math.min(2048, Math.round(W.renderer.domElement.height)), clipBias: 0.002, multisample: 4, shader: { name: 'StillWater', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uT, burst },
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 vU; varying vec3 vP; void main(){ vU = textureMatrix * vec4(position, 1.0); vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uT; uniform float burst; varying vec4 vU; varying vec3 vP; void main(){ vec2 p = vP.xz; float d = length(p), near = exp(-d * 0.16); float w = 0.0; vec2 g = vec2(0.0);
        for (int i = 0; i < 4; i++) { float a = float(i) * 1.9 + 0.4, f = 1.6 + float(i) * 1.1; vec2 k = vec2(cos(a), sin(a)); g += k * cos(dot(p, k) * f + uT * (0.9 + 0.3 * float(i))) / f; }
        float ring = 0.0; for (int j = 0; j < 3; j++) { float R0 = fract(uT * 0.22 + float(j) / 3.0) * 5.5; ring += exp(-pow((d - R0) * 7.0, 2.0)) * (1.0 - R0 / 5.5) * 0.6; } if (burst >= 0.0) ring += 1.8 * exp(-pow((d - burst * 6.0) * 3.0, 2.0)) * exp(-burst * 1.4);
        vec4 u = vU; u.xy += (g * 0.010 + normalize(p + 1e-4) * ring * 0.02) * u.w * exp(-d * 0.045); /* calm far away: never samples past the horizon */ vec3 c = texture2DProj(tDiffuse, u).rgb; vec3 deep = vec3(0.66, 0.74, 0.93); float fr = clamp(0.55 + 0.45 * smoothstep(2.0, 26.0, length(vP - cameraPosition)), 0.0, 1.0);
        c = mix(deep, c, fr) + ring * 0.22; c = mix(c, vec3(1.0, 0.905, 0.87), smoothstep(34.0, 80.0, d)); gl_FragColor = vec4(c, 1.0); #include <colorspace_fragment>
      }` .replace(' #include', '\n#include') } }); sea.rotation.x = -PI / 2; sea.position.y = -0.012; g.add(sea);
    const d = new THREE.Group(); for (const [x, z, s, k] of [[-15, -30, 7, 1], [-20, -34, 10, 2], [17, -32, 8.5, 3], [23, -38, 11, 4], [-32, -44, 9, 5], [36, -46, 10, 6]]) cluster(d, x, z, s, k); K.bake(d, g);
    const R = rng(71), NB = 110, B = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 28, 20), K.film({ a: 0.9 }), NB); B.frustumCulled = false; B.renderOrder = 3; g.add(B); const BD = Array.from({ length: NB }, () => { const a = (R() - 0.5) * 13, z = 0.8 - R() * 9; return [a, Math.abs(a) < 1.8 ? Math.min(z, -1.8) : z, 0.02 + 0.15 * R() ** 3, R() * 6, 0.25 + 0.3 * R(), R() * 6.28]; });
    const rise = current(g, 0, 7, rng(77), 1, -1.4); ups.cattop = (t, q) => { rise(phase(t), clamp((rateAt(t) - 1) / 3), q); uT.value = t; const e = (sb.swev || []).filter((s) => s.type === 'burst' && t >= s.t0).pop(); burst.value = e && t - e.t0 < 2.5 ? t - e.t0 : -1; const ph = phase(t); BD.forEach(([a, z, s, y0, v, w], i) => { const y = (y0 + ph * v) % 6; o.position.set(a + 0.12 * Math.sin(ph * 0.7 + w), y, z); o.rotation.set(0, 0, 0); o.scale.setScalar(s * smooth(y / 0.2) * smooth((6 - y) / 0.6)); o.updateMatrix(); B.setMatrixAt(i, o.matrix); }); B.instanceMatrix.needsUpdate = true; }; }

  // ---------- who is who: the catalyst glitters, the scientist wears goggles ----------
  const NM = 26, motes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: K.paint(128, 128, (c, w) => { const s = w / 2, r = c.createRadialGradient(s, s, 0, s, s, s); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(160,240,228,.8)'); r.addColorStop(1, 'rgba(90,210,196,0)'); c.fillStyle = r; c.fillRect(0, 0, w, w); c.fillStyle = '#ffffff'; for (const a of [0, PI / 2]) { c.save(); c.translate(s, s); c.rotate(a); c.beginPath(); c.ellipse(0, 0, s * 0.95, 4, 0, 0, 7); c.fill(); c.restore(); } }), transparent: true, depthWrite: false, toneMapped: false }), NM); motes.frustumCulled = false; motes.renderOrder = 5; W.scene.add(motes);
  const goggles = (idol) => { const q = new THREE.Group(), rim = new THREE.MeshStandardMaterial({ color: '#4a5f9c', roughness: 0.3, envMap: studioEnv(W.renderer), envMapIntensity: 0.6 }), lens = new THREE.MeshPhysicalMaterial({ color: '#9fd4ff', transparent: true, opacity: 0.8, roughness: 0.05, envMap: studioEnv(W.renderer), envMapIntensity: 1.3 }), band = new THREE.MeshStandardMaterial({ color: '#5b6b9a', roughness: 0.6 });
    for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0085, 12, 40), rim), l = new THREE.Mesh(new THREE.SphereGeometry(0.036, 28, 14, 0, PI * 2, 0, PI / 2), lens); r.position.set(s * 0.043, 0, 0); r.rotation.y = s * 0.28; l.scale.z = 1; l.rotation.set(PI / 2, 0, 0); const lg = new THREE.Group(); lg.position.copy(r.position); lg.rotation.y = s * 0.28; l.scale.y = 0.4; lg.add(l); q.add(r, lg); }
    const br = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.012, 4, 10), rim); br.rotation.z = PI / 2; q.add(br); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.075, 4, 10), band); b.position.set(s * 0.108, 0, -0.05); b.rotation.set(PI / 2, 0, s * 0.55); q.add(b); } const cfg = (sb.goggles || {}), h = idol.b('head'); const n = new THREE.Group(); n.position.set(...(cfg.at || [0, 0.17, -0.112])); n.rotation.set(cfg.tilt ?? 0.55, PI, 0); n.scale.setScalar(cfg.scale || 1); n.add(q); h.add(n); return n; };
  const worn = new Map();

  const api = {
    update(active, t, q) { api.view(active, t, q); },
    // draw state for one picture; a split screen calls it once per panel with its own flow { rate, phase, phase0 }
    view(active, t, q) {
      if (suns[active]) K.sun(suns[active]); K.update(t, q.idols); if (ups[active]) ups[active](t, q);
      const b = q.idols && q.idols.bomi; if (b && !worn.has(b)) worn.set(b, (sb.goggles && sb.goggles.outfits.includes(b.outfit)) ? goggles(b) : null);
    },
    post(t, q) { // glints around the catalyst; brighter while he acts (swev "act")
      const h = q.idols && q.idols.haeon; motes.visible = !!h && !q.hide && (!q.who || q.who.includes('haeon')) && !!q.setName && !!W.sets[q.setName]; if (!motes.visible) return; const p = h.b('chest').getWorldPosition(new THREE.Vector3()), a = (sb.swev || []).find((s) => s.type === 'act' && t >= s.t0 && t < s.t1), k = 0.75 + (a ? 0.8 * smooth((t - a.t0) / 0.2) * smooth((a.t1 - t) / 0.3) : 0);
      for (let i = 0; i < NM; i++) { const u = i * 2.399 + t * (0.35 + 0.1 * (i % 3)) * (a ? 1.6 : 1), r = 0.42 + 0.16 * ((i * 0.618) % 1) + (a ? 0.12 : 0), y = ((i * 0.377 + t * 0.09) % 1) * 1.5 - 0.95, z = Math.sin(u) * r; o.position.set(p.x + Math.cos(u) * r, p.y + y, p.z + (z > 0.12 ? -z : z)); o.quaternion.copy(q.camera.quaternion); o.scale.setScalar((0.03 + 0.05 * Math.max(0, Math.sin(t * 3.1 + i * 1.7)) ** 3) * k); o.updateMatrix(); motes.setMatrixAt(i, o.matrix); } motes.instanceMatrix.needsUpdate = true; o.quaternion.identity(); },
    motes, rateAt, phase,
  };
  return api;
}
