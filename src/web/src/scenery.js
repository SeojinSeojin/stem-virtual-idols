// Scenery kit for the "inside the solution" world of SHORTCUT (props_catalyst.js).
//   * set-only sun: kit materials get directional shade, real cast shadows and moving water light from one shadow-casting
//     light of zero intensity, so the performers' own (MToon) lighting does not change at all
//   * sky or water dome, clouds, bubbles with an iridescent rim, glass beads, crystals, light shafts
// Seeded random numbers and the time argument only: the same frame is always the same picture.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI;
export const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// water light: two drifting layers of warped cells, thin bright lines where they fold
const CAUSTIC = `float cst(vec2 p, float t){ mat2 m = mat2(-0.62, -0.78, 0.78, -0.62) * 0.9; float c = 1.0; vec2 q = p; for (int i = 0; i < 3; i++) { q = m * q; vec2 a = q + vec2(sin(t * 0.7 + float(i) * 2.1 + q.y * 1.7), cos(t * 0.6 + float(i) * 1.3 + q.x * 1.6)) * 0.55; vec2 f = fract(a) - 0.5; c = min(c, dot(f, f) * 2.6 + 0.02); q *= 1.13; } return pow(1.0 - clamp(sqrt(c), 0.0, 1.0), 1.0) * smoothstep(0.75, 0.05, c); }`;

export function sceneryKit(W, E) {
  const sun = new THREE.DirectionalLight('#ffffff', 0); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 6; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  W.scene.add(sun, sun.target); W.renderer.shadowMap.enabled = true; W.renderer.shadowMap.type = THREE.PCFSoftShadowMap; W.renderer.shadowMap.autoUpdate = false;
  const U = { sunD: { value: V(0.4, 0.8, 0.5).normalize() }, sunC: { value: new THREE.Color(1, 1, 1) }, shC: { value: new THREE.Color(0.8, 0.8, 0.9) }, cT: { value: 0 }, cA: { value: 0 }, hz: { value: new THREE.Color('#dfe6fb') } };
  let last = null;
  const useSun = (s) => { // { dir, at, half, lit, shade, water, haze }
    W.renderer.shadowMap.needsUpdate = true; if (last === s) return; last = s; const d = V(...s.dir).normalize(), c = V(...(s.at || [0, 0, 0])), h = s.half || 7;
    U.sunD.value.copy(d); U.sunC.value.setRGB(...s.lit); U.shC.value.setRGB(...s.shade); U.cA.value = s.water || 0; U.hz.value.set(s.haze || '#dfe6fb');
    sun.target.position.copy(c); sun.position.copy(c).addScaledVector(d, 24); const k = sun.shadow.camera; k.left = -h; k.right = h; k.top = h; k.bottom = -h; k.near = 1; k.far = 48; k.updateProjectionMatrix(); sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
  };
  // far = distance at which a surface has dissolved into the haze colour (floors have no visible edge)
  const shade = (m, { wrap = 0.35, far = 0, rim = 0 } = {}) => {
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <project_vertex>',
        '#include <project_vertex>\n{ vec4 q = vec4(transformed, 1.0); vec3 n = objectNormal;\n#ifdef USE_INSTANCING\n q = instanceMatrix * q; n = mat3(instanceMatrix) * n;\n#endif\n vWP = (modelMatrix * q).xyz; vWN = mat3(modelMatrix) * n; }');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform vec3 sunD, sunC, shC, hz; uniform float cT, cA; ${CAUSTIC}`)
        .replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
        .replace('#include <opaque_fragment>', `{ vec3 n = normalize(vWN) * (gl_FrontFacing ? 1.0 : -1.0); float k = smoothstep(${(-wrap).toFixed(2)}, 0.8, dot(n, sunD)) * getShadowMask();
          outgoingLight *= mix(shC, sunC, k); if (cA > 0.0) { vec2 p = vWP.xz - sunD.xz / sunD.y * vWP.y; float c = cst(p * 0.55, cT) + 0.6 * cst(p * 0.31 + 7.0, cT * 0.8); outgoingLight += vec3(0.95, 1.0, 1.0) * c * cA * k; }
          ${rim ? `float fr = pow(max(0.0, 1.0 - abs(dot(n, normalize(cameraPosition - vWP)))), 2.5); outgoingLight = mix(outgoingLight, vec3(1.0, 0.98, 1.0), fr * ${rim.toFixed(2)});` : ''}
          ${far ? `float dd = length(vWP.xz - vec2(${(typeof far === 'object' ? far[1] : 0).toFixed(2)}, 0.0)); outgoingLight = mix(outgoingLight, hz, smoothstep(${((far[0] || far) * 0.25).toFixed(2)}, ${(far[0] || far).toFixed(2)}, dd));` : ''} }\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => `scn|${wrap}|${far}|${rim}`; return m;
  };
  const std = (color, o = {}, s = {}) => { const m = shade(new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.02, envMap: E, envMapIntensity: 0.42, ...o }), s); m.userData.solid = !o.transparent; return m; };
  const lit = (c, k = 1.15, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false, ...o });
  const add = (g, geo, m, x = 0, y = 0, z = 0, ry = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.y = ry; if (m.userData.solid) q.castShadow = q.receiveShadow = true; g.add(q); return q; };
  const flat = (g, w, d, m, x, y, z) => { const q = add(g, new THREE.PlaneGeometry(w, d), m, x, y, z); q.rotation.x = -PI / 2; q.castShadow = false; return q; };

  const paint = (w, h, draw, { repeat, mips = true } = {}) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.generateMipmaps = mips; if (!mips) t.minFilter = THREE.LinearFilter; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t; };
  const mixc = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
  const disc = paint(256, 256, (g) => { const q = g.createRadialGradient(128, 128, 0, 128, 128, 128); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.35, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); });
  const shaft = paint(128, 512, (g, w, h) => { const a = g.createLinearGradient(0, 0, w, 0); a.addColorStop(0, 'rgba(255,255,255,0)'); a.addColorStop(0.5, 'rgba(255,255,255,1)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-in'; const b = g.createLinearGradient(0, 0, 0, h); b.addColorStop(0, 'rgba(0,0,0,1)'); b.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = b; g.fillRect(0, 0, w, h); });

  const ups = [];
  const dome = (g, stops, x = 0) => { const t = paint(4, 1024, (q, w, h) => { const gr = q.createLinearGradient(0, 0, 0, h); for (const [k, c] of stops) gr.addColorStop(k, c); q.fillStyle = gr; q.fillRect(0, 0, w, h); }, { mips: false }); // 0 = zenith, 0.5 = horizon
    const m = new THREE.Mesh(new THREE.SphereGeometry(130, 48, 64), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false })); m.renderOrder = -20; m.position.x = x; g.add(m); return m; };
  const cloudTex = (seed, hi, lo) => paint(1024, 512, (g, w, h) => { const R = rng(seed), P = [], n = 34; for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, e = 1 - Math.abs(u) ** 1.7, r = 34 + 78 * e * (0.55 + 0.45 * R()); P.push([w / 2 + u * w * 0.4, h * 0.74 - e * h * 0.36 * R() - r * 0.15, r]); }
    P.sort((a, b) => a[1] - b[1]); for (const [x, y, r] of P) { const q = g.createRadialGradient(x - r * 0.3, y - r * 0.45, r * 0.1, x, y, r); q.addColorStop(0, hi); q.addColorStop(0.5, mixc(hi, lo, 0.2)); q.addColorStop(0.85, mixc(hi, lo, 0.6)); q.addColorStop(1, mixc(hi, lo, 0.62) + '00'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 6.29); g.fill(); }
    g.globalCompositeOperation = 'destination-out'; const q = g.createLinearGradient(0, h * 0.58, 0, h * 0.86); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = q; g.fillRect(0, h * 0.58, w, h * 0.42); });
  const clouds = (g, { hi = '#ffffff', lo = '#b9cfe4', n = 14, R = 95, y0 = 9, y1 = 34, seed = 3, size = 34, op = 1 } = {}) => { const r = rng(seed), T = [1, 2, 3, 4].map((i) => cloudTex(seed * 10 + i, hi, lo));
    for (let i = 0; i < n; i++) { const a = (i + r() * 0.7) / n * PI * 2, y = y0 + (y1 - y0) * r() ** 1.6, s = size * (0.6 + 0.7 * r()); const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s / 2), new THREE.MeshBasicMaterial({ map: T[i % 4], transparent: true, opacity: op, fog: false, depthWrite: false, toneMapped: false })); m.renderOrder = -15; g.add(m);
      ups.push((t) => { const b = a + t * 0.0016; m.position.set(Math.sin(b) * R, y, -Math.cos(b) * R); m.rotation.y = -b; }); } };

  // soap-film bubble: clear in the middle, pearly pink-blue rim, one soft window highlight
  const film = (o = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { a: { value: o.a ?? 0.75 }, tint: { value: new THREE.Color(o.tint || '#ffffff') } },
    vertexShader: 'varying vec3 vN; varying vec3 vE; void main(){ vec4 p = vec4(position, 1.0); vec3 n = normal;\n#ifdef USE_INSTANCING\n p = instanceMatrix * p; n = mat3(instanceMatrix) * n;\n#endif\n vec4 e = modelViewMatrix * p; vN = normalize(normalMatrix * n); vE = normalize(-e.xyz); gl_Position = projectionMatrix * e; }',
    fragmentShader: `varying vec3 vN; varying vec3 vE; uniform float a; uniform vec3 tint; void main(){ vec3 n = normalize(vN); float f = pow(1.0 - clamp(dot(n, vE), 0.0, 1.0), 2.2); vec3 c = mix(vec3(0.80, 0.90, 1.0), vec3(1.0, 0.86, 0.96), 0.5 + 0.5 * sin(n.y * 3.2 + n.x * 2.0)); float h = smoothstep(0.93, 0.985, dot(n, normalize(vec3(-0.45, 0.62, 0.64)))) + 0.45 * smoothstep(0.975, 0.99, dot(n, normalize(vec3(0.5, -0.55, 0.67))));
      gl_FragColor = vec4(mix(c * tint, vec3(1.0), h), clamp(f * a + h * 0.9 + 0.05, 0.0, 1.0)); }` });
  // hexagonal crystal point, foot at the origin
  const crystalGeo = (() => { const q = new THREE.LatheGeometry([[0.001, 0], [0.8, 0], [1, 0.12], [0.86, 0.74], [0.001, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 6).toNonIndexed(); q.computeVertexNormals(); return q; })();

  const bake = (src, dst) => { src.updateMatrixWorld(true); const by = new Map(); src.traverse((o) => { if (!o.isMesh) return; const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); q.applyMatrix4(o.matrixWorld); const key = `${o.material.uuid}|${o.castShadow}|${o.renderOrder}`; if (!by.has(key)) by.set(key, [o, []]); by.get(key)[1].push(q); });
    for (const [o, L] of by.values()) { const m = new THREE.Mesh(mergeGeometries(L, false), o.material); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder; dst.add(m); } };

  const seen = new WeakSet();
  return { sun: useSun, std, lit, add, flat, paint, mixc, disc, shaft, dome, clouds, film, crystalGeo, bake,
    update(t, idols) { U.cT.value = t; for (const f of ups) f(t); for (const i of Object.values(idols || {})) if (!seen.has(i)) { seen.add(i); i.vrm.scene.traverse((o) => { if (o.isMesh) o.castShadow = true; }); } } };
}
