// Gradient Descent: "The Valley of Learning" (docs/GRADIENTDESCENT_DIRECTION.md). The environment IS the loss
// landscape. Palette: emerald, deep blue, champagne gold, warm coral, sunset orange. Sets (anchor at the origin):
//   gd_hollow : the shallow hollow (flat bottom = zero gradient), puddle reflecting a vast range, the ridge, the
//               great valley far away
//   gd_atlas  : viewing terrace over a large 3-D surface of the illustrative loss L(θ₁, θ₂) (gdmath.js) with gold
//               contour lines; the parameter ball steps downhill (event `ball`), gradient/step arrows (`arrow`)
//   gd_stairs : giant floating staircase at sunset (learning rate); ground = the steps
//   gd_high   : winding highlands (SGD), zigzag trail of the walk (event `trail`)
//   gd_slope  : the momentum slope: the 1-D profile f1 as terrain; the giant sphere rolls by the real momentum
//               iterates (event `roll`), velocity arrows accumulate
//   gd_lanes  : three parameter lanes (AdaGrad footprints sized by the real α/√G) + RMSProp fading marks
//   gd_conf   : the confluence at night (Adam): two light streams from the members' hands merge and fly ahead
//   gd_summit : elevated stage on a peak above the whole landscape (scaled L), the illuminated contours, the
//               gold descent path and the tiny shallow hollow far below
import * as THREE from 'three';
import { canvasTex, box, cyl, std, glow, V, TAU } from './props.js';
import { glowTex, textTex, SWCOL } from './songworld.js';
import { rng } from './nn.js';
import * as G from './gdmath.js';

const place = (o, p) => { o.position.copy(p); return o; };
// three r170 setFromPoints reuses the buffer: rebuild when the point count changes
const setLine = (line, pts) => { if ((line.geometry.attributes.position?.count ?? -1) !== pts.length) { line.geometry.dispose(); line.geometry = new THREE.BufferGeometry(); } line.geometry.setFromPoints(pts); line.geometry.attributes.position.needsUpdate = true; line.geometry.computeBoundingSphere(); };
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const sstep = (a, b, x) => smooth((x - a) / (b - a));
const FONT = "Pretendard, 'Noto Sans CJK KR', 'DejaVu Sans', sans-serif";
function halo(color, s, op = 0.6) { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); h.scale.setScalar(s); return h; }
function label(text, color, h = 0.4, px = 110) {
  const g = document.createElement('canvas').getContext('2d'); g.font = `800 ${px}px ${FONT}`; const W = Math.ceil(g.measureText(text).width + 60), H = Math.ceil(px * 1.5);
  const tex = textTex(`gdlab|${text}|${color}|${px}`, W, H, (c) => { c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${px}px ${FONT}`; c.shadowColor = color; c.shadowBlur = 24; c.fillStyle = color; c.fillText(text, W / 2, H / 2); c.shadowBlur = 0; c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillText(text, W / 2, H / 2); });
  return new THREE.Mesh(new THREE.PlaneGeometry(h * W / H, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
}

// terrain material: emerald (high) -> deep blue (low) with champagne-gold contour lines (amount `lines`),
// an optional illumination wave from `wc` (radius `wave`) and a warm sunset rim from the sun direction.
function terrainMat(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.0 });
  m.userData.u = { lines: { value: o.lines ?? 0.35 }, every: { value: o.every ?? 0.5 }, lit: { value: 0 }, wave: { value: -1 }, wc: { value: new THREE.Vector2() }, lineCol: { value: new THREE.Color(o.lineCol || '#ffd9a0') } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform float lines, every, lit, wave; uniform vec2 wc; uniform vec3 lineCol;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float hh = vWp.y / every; float fw = fwidth(hh); float ln = 1.0 - smoothstep(0.0, fw * 1.5 + 0.025, abs(fract(hh + 0.5) - 0.5));
        float d = length(vWp.xz - wc); float wv = wave < 0.0 ? 0.0 : smoothstep(wave, wave - 6.0, d) * (0.6 + 0.4 * smoothstep(wave - 1.0, wave, d));
        totalEmissiveRadiance += lineCol * ln * (lines + 1.6 * lit + 2.2 * wv);`);
  };
  return m;
}
function terrain(w, d, seg, hfn, colfn, mat) {
  const geo = new THREE.PlaneGeometry(w, d, seg, Math.round(seg * d / w)); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = hfn(x, z); p.setY(i, y); colfn(x, y, z, c); col.set([c.r, c.g, c.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}
const EMER = new THREE.Color('#2f9a63'), EMER2 = new THREE.Color('#5fbf7a'), DEEP = new THREE.Color('#123a6a'), DEEP2 = new THREE.Color('#0a2246'), GOLDC = new THREE.Color('#c9b060');
function landCol(lo, hi) { return (x, y, z, c) => { const u = Math.max(0, Math.min(1, (y - lo) / (hi - lo))); c.copy(DEEP2).lerp(DEEP, sstep(0, 0.35, u)).lerp(EMER, sstep(0.25, 0.7, u)).lerp(EMER2, sstep(0.7, 1, u)); const n = 0.92 + 0.08 * Math.sin(x * 3.1 + z * 2.3) * Math.cos(z * 1.7 - x * 0.9); c.multiplyScalar(n); }; }
// distant layered mountain ring (parallax silhouettes)
function mountains(r, R, h, col, seed, op = 1) {
  const tex = canvasTex(2048, 256, (c, w, hh) => { let s = seed; const rr = () => ((s = (s * 16807) % 2147483647) / 2147483647); c.clearRect(0, 0, w, hh); c.fillStyle = col; c.beginPath(); c.moveTo(0, hh);
    const k = [rr() * 6, rr() * 6, rr() * 6]; for (let x = 0; x <= w; x += 8) { const u = x / w * TAU; const y = hh * (0.35 + 0.25 * Math.sin(u * 3 + k[0]) * Math.sin(u * 5 + k[1]) + 0.12 * Math.sin(u * 13 + k[2]) + 0.05 * Math.sin(u * 37)); c.lineTo(x, y); } c.lineTo(w, hh); c.fill(); });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, h, 96, 1, true), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.BackSide, depthWrite: false, fog: true, opacity: op }));
  m.position.y = h / 2 - 2; return m;
}
function flowers(r, n, area, hfn, avoid, cols) {
  const geo = new THREE.SphereGeometry(0.045, 6, 4); const inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.12 }), n);
  const m = new THREE.Matrix4(), c = new THREE.Color(); let k = 0;
  while (k < n) { const x = (r() - 0.5) * area, z = (r() - 0.5) * area; if (avoid(x, z)) continue; const y = hfn(x, z) + 0.04; m.compose(V(x, y, z), new THREE.Quaternion(), V(1, 0.7 + r() * 0.6, 1).multiplyScalar(0.7 + r() * 0.8)); inst.setMatrixAt(k, m); inst.setColorAt(k, c.set(cols[Math.floor(r() * cols.length)])); k++; }
  inst.userData.grass = true; return inst;
}
function arrow3(color, len = 1, r = 0.06) {
  const g = new THREE.Group(); const mat = glow(color, 1.8);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 10), mat); sh.position.y = 0.5; g.add(sh);
  const hd = new THREE.Mesh(new THREE.ConeGeometry(r * 2.6, r * 6, 14), mat); g.add(hd);
  g.userData.set = (from, dir, L) => { const d = dir.clone().normalize(); g.position.copy(from); g.quaternion.setFromUnitVectors(V(0, 1, 0), d); sh.scale.y = Math.max(0.01, L - r * 6); sh.position.y = sh.scale.y / 2; hd.position.y = L - r * 3; };
  return g;
}
function cloudPuffs(r, n, y0, spread, col, size) { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const p = halo(col, size * (0.6 + r() * 0.8), 0.35); p.material.blending = THREE.NormalBlending; p.position.set((r() - 0.5) * spread, y0 + (r() - 0.5) * 3, (r() - 0.5) * spread - spread * 0.25); g.add(p); } return g; }

// ---------------- height functions (world, anchor at origin) ----------------
// Relief outside the performers' zones: steep valley walls / mountains ramp in a few metres away from where the
// members stand, so the dancing ground (and every camera target computed from it) is unchanged.
const zoneMask = (x, z, [x0, x1, z0, z1], r0, r1) => sstep(r0, r1, Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)));
const relief = (x, z, a) => a * (0.55 * Math.sin(0.13 * x + 0.6) * Math.cos(0.11 * z - 0.3) + 0.3 * Math.sin(0.29 * x - 0.21 * z + 1.1) + 0.15 * Math.cos(0.53 * x + 0.47 * z));
const HOLLOW_ZONE = [-3, 7.5, -2.5, 2.5];
const hollowH = (x, z) => {
  const r = Math.hypot(x, z * 1.1);
  const bowl = -0.32 * (1 - sstep(1.9, 3.4, r)); // flat floor (zero gradient); kept shallow: the members climb its wall
  const ridge = 2.2 * Math.exp(-(((x - 5.8) / 1.7) ** 2)) * (1 - sstep(6, 14, Math.abs(z)));
  const roll = (0.35 * Math.sin(0.35 * x + 1.0) * Math.cos(0.42 * z) + 0.25) * sstep(3.0, 6.5, r);
  const far = -14 * sstep(-12, -30, z);
  // beyond the ridge the land falls away into a deeper valley; mountains rise around the hollow (not in the vista)
  const m = zoneMask(x, z, HOLLOW_ZONE, 1.5, 10);
  const beyond = -5.5 * sstep(7.5, 17, x) * (1 - sstep(8, 18, Math.abs(z)));
  const peaks = m * (2.6 + relief(x, z, 5.5)) * (1 - sstep(-9, -20, z)) * (1 - 0.8 * sstep(7.5, 13, x) * (1 - sstep(8, 18, Math.abs(z))));
  return bowl + ridge + roll + far + beyond + peaks;
};
const ATL = { cx: 0, cz: -15, cy: -6.5, sx: 2.0, sy: 2.4 };
export const atlasXYZ = (t1, t2) => [ATL.cx + t1 * ATL.sx, ATL.cy + G.L2(t1, t2) * ATL.sy, ATL.cz - t2 * ATL.sx];
const STAIR = { x0: -1.2, run: 0.9, rise: 0.3, n: 16 };
const stairH = (x, z) => (x < STAIR.x0 ? 0 : -STAIR.rise * Math.min(STAIR.n, Math.floor((x - STAIR.x0) / STAIR.run) + 1));
const highH = (x, z) => 0.55 * Math.sin(0.16 * x + 0.4) * Math.cos(0.21 * z) - 0.035 * x + 0.25 * Math.sin(0.5 * z + 0.3 * x) * sstep(3, 8, Math.abs(z - 0.5))
  + zoneMask(x, z, [-3.5, 3.5, -1.5, 2.5], 1.5, 9) * (1.8 + relief(x, z, 6.5)) - 0.12 * Math.max(0, x - 4) * (1 - sstep(3, 10, Math.abs(z - 0.5))); // highlands: hills around, the trail descends ahead
export const SLOPE = { x0: -2.0, sx: 1.2, sy: 2.5 };
export const slopeX = (xp) => SLOPE.x0 + xp * SLOPE.sx;
const slopeH = (x) => { const xp = Math.max(0, Math.min(7, (x - SLOPE.x0) / SLOPE.sx)); return SLOPE.sy * (G.f1(xp) - G.f1(G.MOM.x0)); };
export const SUM = { cx: 0, cy: -58, cz: -150, s: 22, sy: 13 };
export const summitXYZ = (t1, t2) => [SUM.cx + t1 * SUM.s, SUM.cy + G.L2(t1, t2) * SUM.sy, SUM.cz - t2 * SUM.s];

export function buildGD(W) {
  const r = rng(777), S = W.sets;
  Object.assign(W.envMap, { gd_hollow: 'garden', gd_atlas: 'dawn', gd_stairs: 'dawn', gd_high: 'garden', gd_slope: 'garden', gd_lanes: 'garden', gd_conf: 'dawn', gd_summit: 'dawn' });
  Object.assign(W.bloomMap, { gd_hollow: 1.15, gd_atlas: 1.0, gd_stairs: 1.1, gd_high: 1.15, gd_slope: 1.1, gd_lanes: 1.05, gd_conf: 1.05, gd_summit: 0.95 });
  const sky = (g, seed, near = '#3a5f7a') => { g.add(mountains(r, 140, 26, '#1d2f4a', seed, 0.95)); g.add(mountains(r, 95, 16, near, seed + 9, 0.9)); };

  // ================= gd_hollow =================
  {
    const g = (S.gd_hollow = new THREE.Group());
    const mat = terrainMat({ lines: 0.05, every: 0.6 }); W.gdHollowMat = mat;
    g.add(terrain(110, 110, 220, hollowH, landCol(-12, 6), mat));
    const far = terrain(160, 90, 120, (x, z) => -14 + 5 * Math.sin(x * 0.05) * Math.cos(z * 0.07) - 7 * Math.exp(-((x + 8) ** 2 + (z + 20) ** 2) / 500), landCol(-26, -8), terrainMat({ lines: 0.9, every: 1.2 }));
    far.position.set(0, 0, -90); g.add(far); W.gdFar = far;
    sky(g, 13);
    g.add(flowers(r, 900, 40, hollowH, (x, z) => Math.hypot(x + 1.4, z - 0.7) < 0.9 || Math.hypot(x, z) < 1.2 || z < -18, ['#ff8f7a', '#ffd77a', '#ffffff', '#ffb0c8', '#f6a05a']));
    // the puddle: a magical reflection of a much larger mountain range (not the hollow around it)
    const pz = [-1.4, 0.7], py = hollowH(...pz) + 0.012;
    const pud = new THREE.Mesh(new THREE.CircleGeometry(0.62, 48), new THREE.ShaderMaterial({ toneMapped: false, transparent: true,
      uniforms: { time: { value: 0 }, rip: { value: -1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: `varying vec2 vUv; uniform float time, rip;
        float ridge(float x, float a, float b, float c){ return a + 0.08*sin(x*b + c) + 0.05*sin(x*b*2.3 + c*1.7) + 0.025*sin(x*b*5.1 + c*0.3); }
        void main(){ vec2 p = vUv - 0.5; float r = length(p); if (r > 0.5) discard;
          float rp = rip < 0.0 ? 0.0 : sin(r * 60.0 - rip * 9.0) * exp(-rip * 1.2) * 0.012 * smoothstep(rip * 0.35 + 0.1, rip * 0.35 - 0.05, r);
          vec2 q = vUv + vec2(0.0, rp) + vec2(sin(time*0.7 + vUv.y*20.0), 0.0) * 0.002; float y = 1.0 - q.y; float x = q.x;
          vec3 sky = mix(vec3(1.0,0.55,0.32), vec3(0.18,0.22,0.55), smoothstep(0.35, 0.95, y)); sky = mix(sky, vec3(1.0,0.82,0.55), exp(-pow((x-0.62)*6.0,2.0) - pow((y-0.38)*9.0,2.0)) * 0.9);
          vec3 c = sky; float m1 = ridge(x, 0.42, 9.0, 1.0); if (y < m1 + 0.12) c = mix(vec3(0.16,0.22,0.42), c, 0.25);
          float m2 = ridge(x, 0.30, 13.0, 3.0); if (y < m2) c = vec3(0.10,0.30,0.32); float v = 0.12 + 0.05*sin(x*7.0);
          if (y < v + 0.08) c = mix(vec3(0.05,0.12,0.32), vec3(0.3,0.75,1.0), smoothstep(v + 0.08, v - 0.05, y) * 0.6);
          float fr = smoothstep(0.38, 0.5, r); c = mix(c, vec3(0.08,0.12,0.16), fr * 0.7);
          gl_FragColor = vec4(c * 1.15, 1.0 - smoothstep(0.47, 0.5, r)); }` }));
    pud.rotation.x = -Math.PI / 2; pud.position.set(pz[0], py, pz[1]); g.add(pud);
    const pudRim = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.72, 48), std('#3a4a2a', { roughness: 0.9 })); pudRim.rotation.x = -Math.PI / 2; pudRim.position.set(pz[0], py - 0.004, pz[1]); g.add(pudRim);
    W.gdPuddle = { pud, pos: V(pz[0], py, pz[1]) };
    // far valley glow (seen from the ridge)
    const fv = halo('#4fd8ff', 40, 0.35); fv.position.set(-8, -16, -110); g.add(fv);
    const sun = halo('#ffb070', 60, 0.85); sun.position.set(40, 14, -170); g.add(sun);
    // fireflies
    const n = 160, fp = new Float32Array(n * 3); for (let i = 0; i < n; i++) fp.set([(r() - 0.5) * 14, 0.4 + r() * 2.2, (r() - 0.5) * 10], i * 3);
    const ff = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(fp, 3)), new THREE.PointsMaterial({ size: 0.05, color: '#ffe9a0', transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    g.add(ff); W.anim.push((t) => { ff.position.y = Math.sin(t * 0.4) * 0.15; ff.rotation.y = t * 0.02; });
  }

  // ================= gd_atlas =================
  {
    const g = (S.gd_atlas = new THREE.Group());
    const mat = terrainMat({ lines: 0.55, every: 0.42 }); W.gdAtlasMat = mat;
    const land = terrain(18, 18, 160, (x, z) => ATL.cy + G.L2(x / ATL.sx, -z / ATL.sx) * ATL.sy, landCol(ATL.cy, ATL.cy + 6), mat);
    land.position.set(ATL.cx, 0, ATL.cz); land.scale.set(1, 1, 1); g.add(land);
    const outer = terrain(160, 160, 120, (x, z) => { const d = Math.max(Math.abs(x - ATL.cx), Math.abs(z - ATL.cz)); return d < 9 ? -40 : ATL.cy + 4 + 3 * Math.sin(x * 0.07) * Math.cos(z * 0.06) + 0.08 * (d - 9) ** 1.3 * 0.2; }, landCol(-6, 6), terrainMat({ lines: 0.15, every: 0.8 }));
    g.add(outer);
    // axis labels
    const lt1 = label('θ₁', SWCOL.white, 0.6), lt2 = label('θ₂', SWCOL.white, 0.6), lL = label('loss', SWCOL.gold, 0.5);
    lt1.position.set(ATL.cx + 9.4, ATL.cy + 4.6, ATL.cz + 9); lt2.position.set(ATL.cx - 9.6, ATL.cy + 4.6, ATL.cz - 2); lL.position.set(ATL.cx - 9.4, ATL.cy + 7.6, ATL.cz + 8.6); g.add(lt1, lt2, lL);
    const axis = cyl(0.03, 0.03, 4, glow('#ffd77a', 1.2), ATL.cx - 9.4, ATL.cy + 5.4, ATL.cz + 8.6, 6); g.add(axis);
    // terrace
    const ter = cyl(3.4, 3.6, 0.5, std('#cfc6b4', { roughness: 0.7 }), 0, -0.25, 0.4, 48); g.add(ter);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.04, 6, 96), glow('#ffd77a', 1.3)); rim.rotation.x = Math.PI / 2; rim.position.set(0, 0.01, 0.4); g.add(rim);
    for (let i = 0; i < 14; i++) { const a = Math.PI * (1.08 + i * 0.065); g.add(cyl(0.05, 0.05, 0.9, std('#e8e0cc'), Math.cos(a) * 3.3, 0.45, 0.4 + Math.sin(a) * 3.3, 8)); }
    const rail = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.035, 6, 64, Math.PI * 0.86), std('#e8e0cc')); rail.rotation.x = Math.PI / 2; rail.rotation.z = Math.PI * 1.07; rail.position.set(0, 0.92, 0.4); g.add(rail);
    sky(g, 21);
    // ball, rings, arrows
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.32, 32, 16), new THREE.MeshStandardMaterial({ color: '#ffd77a', emissive: '#ffb840', emissiveIntensity: 1.4, roughness: 0.2, metalness: 0.4 }));
    const bh = halo('#ffd77a', 2.4, 0.7); ball.add(bh); g.add(ball);
    const rings = []; for (let i = 0; i < 40; i++) { const rg = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 6, 32), glow('#ffd77a', 1.6)); rg.rotation.x = Math.PI / 2; rg.visible = false; g.add(rg); rings.push(rg); }
    const trail = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: new THREE.Color('#ffd77a').multiplyScalar(1.6), toneMapped: false }));
    const tl = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: new THREE.Color('#ffd77a').multiplyScalar(1.8), toneMapped: false })); g.add(tl); void trail;
    const ga = arrow3('#ff5fa2', 1, 0.07), sa = arrow3('#ffd77a', 1, 0.07); g.add(ga, sa);
    W.gdAtlas = { ball, rings, tl, ga, sa, land };
  }

  // ================= gd_stairs =================
  {
    const g = (S.gd_stairs = new THREE.Group());
    const stone = std('#d9c3a3', { roughness: 0.75 }), edgeM = glow('#ffb070', 1.3);
    g.add(box(6, 0.6, 4, stone, STAIR.x0 - 3, -0.3, 0.4));
    for (let i = 0; i < STAIR.n; i++) { const x = STAIR.x0 + (i + 0.5) * STAIR.run, y = -STAIR.rise * (i + 1); g.add(box(STAIR.run, 0.5, 3.4, stone, x, y - 0.25, 0.4)); g.add(box(0.03, 0.03, 3.4, edgeM, x - STAIR.run / 2, y + 0.005, 0.4)); }
    g.add(cloudPuffs(r, 46, -9, 70, '#ffc8b0', 16)); g.add(cloudPuffs(r, 26, -16, 90, '#e8a0c0', 22));
    for (let i = 0; i < 9; i++) { const isl = new THREE.Mesh(new THREE.ConeGeometry(1.2 + r() * 2, 2.5 + r() * 3, 7), std('#5a6a4a', { roughness: 0.9 })); isl.rotation.x = Math.PI; isl.position.set((r() - 0.5) * 60, -4 - r() * 8, -14 - r() * 30); const top = cyl(1.2, 1.2, 0.3, std('#4fa070'), 0, 0, 0, 7); isl.add(top); top.position.y = -1.3; g.add(isl); }
    const sun = halo('#ff9a60', 80, 0.9); sun.position.set(-30, 6, -150); g.add(sun);
    g.add(mountains(r, 140, 30, '#3a2a4a', 31, 0.8));
  }

  // ================= gd_high (SGD) =================
  {
    const g = (S.gd_high = new THREE.Group());
    g.add(terrain(120, 120, 200, highH, landCol(-6, 6), terrainMat({ lines: 0.06, every: 0.5 })));
    g.add(flowers(r, 1100, 40, highH, (x, z) => Math.abs(z - 0.6) < 1.6 && x > -6 && x < 14, ['#ff8f7a', '#ffd77a', '#ffffff', '#f6a05a', '#ffb0c8']));
    sky(g, 41, '#46705a');
    const tl = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: new THREE.Color('#ffd77a').multiplyScalar(1.7), toneMapped: false })); g.add(tl);
    const dots = []; for (let i = 0; i < 40; i++) { const d = halo('#ffd77a', 0.35, 0); g.add(d); dots.push(d); }
    W.gdHigh = { tl, dots };
  }

  // ================= gd_slope (momentum) =================
  {
    const g = (S.gd_slope = new THREE.Group());
    g.add(terrain(90, 60, 240, (x, z) => slopeH(x) + (Math.abs(z) > 3.5 ? 0.2 * (Math.abs(z) - 3.5) ** 1.45 : 0) + sstep(4, 12, Math.abs(z)) * relief(x, z, 3), landCol(-6, 4), terrainMat({ lines: 0.07, every: 0.4 })));
    g.add(flowers(r, 700, 34, (x, z) => slopeH(x), (x, z) => Math.abs(z) < 1.4, ['#ff8f7a', '#ffd77a', '#ffffff']));
    sky(g, 51, '#3f6a5a');
    const sph = new THREE.Mesh(new THREE.SphereGeometry(0.6, 48, 24), new THREE.MeshStandardMaterial({ color: '#ffe0a0', emissive: '#ffb050', emissiveIntensity: 1.1, roughness: 0.25, metalness: 0.3 }));
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.03, 8, 48), glow('#ffffff', 1.6)); sph.add(band); const band2 = band.clone(); band2.rotation.y = Math.PI / 2; sph.add(band2);
    sph.add(halo('#ffc870', 3.4, 0.55)); g.add(sph);
    const varrows = []; for (let i = 0; i < 6; i++) { const a = arrow3('#ff8f7a', 1, 0.045); g.add(a); varrows.push(a); }
    const dipLab = label('shallow dip', SWCOL.white, 0.28, 90); dipLab.position.set(slopeX(1.7), slopeH(slopeX(1.7)) + 1.6, -1.2); g.add(dipLab);
    W.gdSlope = { sph, varrows };
  }

  // ================= gd_lanes (AdaGrad / RMSProp) =================
  {
    const g = (S.gd_lanes = new THREE.Group());
    // lanes run along a valley floor (flat, ground 0 for the members); steep walls and peaks rise on both sides
    const flat = (x, z) => { const dz = Math.abs(z - 0.5); return 0.3 * Math.sin(0.1 * x) * sstep(4, 10, dz) + 0.02 * Math.sin(z * 2.0) * sstep(3, 6, dz) + (dz > 3 ? 0.3 * (dz - 3) ** 1.45 : 0) + sstep(4, 12, dz) * relief(x, z, 4); };
    g.add(terrain(120, 120, 160, flat, landCol(-4, 6), terrainMat({ lines: 0.05, every: 0.6 })));
    sky(g, 61, '#4a6a5a');
    const LZ = [-0.35, 0.75, 1.85], cols = [SWCOL.coral, SWCOL.teal, SWCOL.gold], names = ['θ₁', 'θ₂', 'θ₃'];
    const lanes = LZ.map((z, i) => { const st = box(26, 0.01, 0.42, new THREE.MeshBasicMaterial({ color: new THREE.Color(cols[i]).multiplyScalar(0.35), toneMapped: false, transparent: true, opacity: 0.7 }), 8, 0.01, z); g.add(st); const lb = label(names[i], cols[i], 0.45, 110); lb.position.set(-5.6, 0.6, z); g.add(lb); return st; });
    const prints = LZ.map((z, i) => { const arr = []; for (let k = 0; k < 14; k++) { const p = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(cols[i]).multiplyScalar(1.6), toneMapped: false, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); p.rotation.x = -Math.PI / 2; p.position.y = 0.025; g.add(p); arr.push(p); } return arr; });
    // footprint placement from the REAL AdaGrad effective steps: spacing and size ∝ α/√G
    const R = G.ADAGRAD_RUN, maxS = Math.max(...R[0].lrEff);
    prints.forEach((arr, i) => { let x = -4.2; arr.forEach((p, k) => { const s = R[k].lrEff[i] / maxS; x += 0.25 + 1.0 * s; p.position.x = x; p.position.z = LZ[i]; p.scale.set(0.12 + 0.32 * s, 0.2 + 0.5 * s, 1); }); });
    const marks = []; for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(SWCOL.teal).multiplyScalar(1.8), toneMapped: false, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); m.rotation.x = -Math.PI / 2; m.position.y = 0.03; const h2 = halo(SWCOL.teal, 0.7, 0); m.add(h2); h2.position.z = 0.05; g.add(m); marks.push(m); }
    W.gdLanes = { prints, marks, LZ };
  }

  // ================= gd_conf (Adam) =================
  {
    const g = (S.gd_conf = new THREE.Group());
    g.add(terrain(140, 140, 120, (x, z) => 0.4 * Math.sin(x * 0.08) * Math.cos(z * 0.1) * sstep(4, 12, Math.hypot(x, z)) - 0.32 * Math.max(0, -z - 6) ** 1.1 * (1 - sstep(10, 30, Math.abs(x))) + zoneMask(x, z, [-2.5, 2.5, -1.5, 3.5], 2, 11) * (1.2 + relief(x, z, 4.5)) * sstep(-6, 2, z + Math.abs(x) * 0.6), landCol(-8, 4), terrainMat({ lines: 0.25, every: 0.5 })));
    g.add(mountains(r, 120, 24, '#0c1830', 71, 1));
    const n = 1400, sp = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = r() * TAU, e = 0.05 + r() * 1.4, R2 = 200; sp.set([Math.cos(a) * Math.cos(e) * R2, Math.sin(e) * R2 * 0.6, Math.sin(a) * Math.cos(e) * R2], i * 3); }
    g.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sp, 3)), new THREE.PointsMaterial({ size: 1.1, color: '#cfe0ff', transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, sizeAttenuation: true })));
    const N = 160, mk = (col) => { const pos = new Float32Array(N * 3); const pts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ size: 0.04, color: new THREE.Color(col).multiplyScalar(1.25), transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); pts.frustumCulled = false; g.add(pts); return pts; };
    const sA = mk(SWCOL.gold), sB = mk(SWCOL.teal), merged = mk('#ffffff');
    const core = halo('#ffffff', 0.3, 0); g.add(core); const core2 = halo('#ffe8b0', 0.75, 0); g.add(core2);
    const path = new THREE.CatmullRomCurve3([V(0, 1.3, 1.2), V(1.5, 1.0, -2), V(-1, 0.8, -8), V(2, 0.6, -16), V(0, 0.4, -30)]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(path, 120, 0.05, 6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { prog: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}', fragmentShader: 'varying vec2 vUv; uniform float prog; void main(){ float on = step(vUv.x, prog) * (0.4 + 0.6 * smoothstep(prog - 0.3, prog, vUv.x)); gl_FragColor = vec4(vec3(1.0, 0.92, 0.7) * on * 1.8, 1.0); }' }));
    g.add(tube);
    W.gdConf = { sA, sB, merged, core, core2, path, tube };
  }

  // ================= gd_summit =================
  {
    const g = (S.gd_summit = new THREE.Group());
    const mat = terrainMat({ lines: 0.25, every: 2.2 }); W.gdSummitMat = mat;
    const land = terrain(200, 200, 220, (x, z) => SUM.cy + G.L2(x / SUM.s, -z / SUM.s) * SUM.sy, landCol(SUM.cy, SUM.cy + 26 * SUM.sy / 9), mat);
    land.position.set(SUM.cx, 0, SUM.cz); g.add(land);
    const outer = terrain(700, 700, 140, (x, z) => { const dx = Math.abs(x - SUM.cx), dz = Math.abs(z - SUM.cz); const d = Math.max(dx, dz); return d < 99 ? -200 : SUM.cy + 26 * SUM.sy / 9 + 0.12 * (d - 99) + 14 * Math.sin(x * 0.02) * Math.cos(z * 0.025); }, landCol(-40, 30), terrainMat({ lines: 0.2, every: 3 }));
    g.add(outer);
    g.add(mountains(r, 420, 120, '#1a2a48', 81, 0.9));
    // the peak and the stage
    const peak = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 16, 60, 24), std('#3a4a5a', { roughness: 0.9 })); peak.position.y = -30.4; g.add(peak);
    const stTex = canvasTex(1024, 1024, (c, w, h) => { c.fillStyle = '#0e1a34'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,215,140,0.55)'; c.lineWidth = 3; for (let k = 1; k < 12; k++) { c.beginPath(); for (let i = 0; i <= 200; i++) { const a = i / 200 * TAU, rr = k * 40 * (1 + 0.06 * Math.sin(a * 3 + k) + 0.04 * Math.cos(a * 5 - k)); i ? c.lineTo(w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr) : c.moveTo(w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr); } c.stroke(); } });
    const stage = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.4, 0.5, 64), [std('#c9b48a', { metalness: 0.5, roughness: 0.35 }), new THREE.MeshStandardMaterial({ map: stTex, emissiveMap: stTex, emissive: '#ffffff', emissiveIntensity: 0.5, roughness: 0.3, metalness: 0.3 }), std('#222')]);
    stage.position.y = -0.25; g.add(stage);
    const edge = new THREE.Mesh(new THREE.TorusGeometry(5.25, 0.05, 6, 120), glow('#ffd77a', 1.6)); edge.rotation.x = Math.PI / 2; edge.position.y = 0.01; g.add(edge);
    for (let i = 0; i < 8; i++) { const a = Math.PI * (1.0 + i / 7); if (Math.sin(a) > 0.3) continue; const p = cyl(0.12, 0.16, 2.6, std('#e8dcc0', { metalness: 0.4, roughness: 0.4 }), Math.cos(a) * 5.0, 1.3, Math.sin(a) * 5.0, 12); g.add(p); const lt = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), glow('#ffd77a', 2.4)); lt.position.set(Math.cos(a) * 5.0, 2.7, Math.sin(a) * 5.0); g.add(lt, place(halo('#ffc870', 1.6, 0.6), lt.position.clone())); }
    // gold descent path on the landscape (the atlas GD run + the momentum escape for the hollow)
    const pts = G.ATLAS_PATH.map(([a, b]) => V(...summitXYZ(a, b)).add(V(0, 0.6, 0)));
    const pathLine = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.35, 6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { prog: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}', fragmentShader: 'varying vec2 vUv; uniform float prog; void main(){ float on = step(vUv.x, prog); gl_FragColor = vec4(vec3(1.0, 0.85, 0.5) * on * 2.0, 1.0); }' }));
    g.add(pathLine);
    const hl = V(...summitXYZ(...G.LOCAL_MIN_C)).add(V(0, 0.8, 0)); const hollowGlint = halo('#bfe8ff', 6, 0.0); hollowGlint.position.copy(hl); g.add(hollowGlint);
    const gm = V(...summitXYZ(...G.GLOBAL_MIN_C)).add(V(0, 1, 0)); const globGlow = halo('#4fe0ff', 70, 0.0); globGlow.position.copy(gm); g.add(globGlow);
    const sun = halo('#ff9a60', 160, 0.7); sun.position.set(160, 30, -420); g.add(sun);
    W.gdSummit = { pathLine, hollowGlint, globGlow, edge, gmin: gm, hollow: hl };
  }

  // ================= fixtures =================
  Object.assign(W.fixtureKinds, {
    rock: () => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 1), std('#7a7466', { roughness: 0.95, flatShading: true })); m.scale.set(1.2, 0.95, 0.9); m.position.y = 0.06; g.add(m); const moss = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 8, 0, TAU, 0, 1.1), std('#4f8a4a', { roughness: 1 })); moss.position.y = 0.2; moss.scale.set(1.3, 0.5, 1.0); g.add(moss); return g; },
    compass: () => { const g = new THREE.Group(); g.add(cyl(0.2, 0.22, 0.04, std('#c99a4a', { metalness: 0.8, roughness: 0.3 }), 0, 0.02, 0, 28)); const face = new THREE.Mesh(new THREE.CircleGeometry(0.18, 28), std('#f3ead2')); face.rotation.x = -Math.PI / 2; face.position.y = 0.043; g.add(face); const nd = box(0.02, 0.01, 0.28, glow('#ff5fa2', 1.6), 0, 0.05, 0); g.add(nd); g.userData.update = (t) => { nd.rotation.y = Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3) * 0.25; }; return g; },
  });

  // ================= ground + update =================
  const ground = (set, x, z) => {
    switch (set) {
      case 'gd_hollow': return hollowH(x, z);
      case 'gd_stairs': return stairH(x, z);
      case 'gd_high': return highH(x, z);
      case 'gd_slope': return slopeH(x);
      case 'gd_lanes': return 0;
      default: return 0;
    }
  };
  const evU = (e, t) => (e ? Math.max(0, Math.min(1, (t - e.t0) / (e.t1 - e.t0))) : 0);
  function update(name, t, o) {
    const { sw, bp = 0, idols, envT = t } = o;
    if (name === 'gd_hollow') {
      const rp = sw.evLast('ripple', t); W.gdPuddle.pud.material.uniforms.rip.value = rp ? t - rp.t0 : -1; W.gdPuddle.pud.material.uniforms.time.value = envT;
      const gl = sw.evLast('valleylit', t); const u = evU(gl, t); W.gdHollowMat.userData.u.lit.value = 0; W.gdFar.material.userData.u.lit.value = u * (1 + 0.2 * bp); W.gdFar.material.userData.u.wave.value = gl ? (t - gl.t0) * 18 : -1; W.gdFar.material.userData.u.wc.value.set(-8, -110);
    }
    if (name === 'gd_atlas') {
      const A = W.gdAtlas, P = G.ATLAS_PATH;
      let kf = 0; const e = sw.evLast('ball', t);
      if (e) { const beats = e.beats || []; let n = 0; for (const b of beats) if (t >= b) n++; const last = n ? beats[n - 1] : e.t0; kf = (e.k0 || 0) + Math.max(0, n - 1) + (n ? Math.min(1, (t - last) / 0.22) : 0); kf = Math.min(kf, e.k1 ?? P.length - 1); }
      const i = Math.floor(kf), u = smooth(kf - i), a = P[Math.min(i, P.length - 1)], b = P[Math.min(i + 1, P.length - 1)];
      const th = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
      const p = V(...atlasXYZ(...th)); p.y += 0.32 + Math.sin(u * Math.PI) * 0.45; A.ball.position.copy(p);
      A.rings.forEach((rg, k) => { rg.visible = k <= i && k < P.length; if (rg.visible) { const q = atlasXYZ(...P[k]); rg.position.set(q[0], q[1] + 0.04, q[2]); } });
      const pts = P.slice(0, i + 1).map((q) => { const w = atlasXYZ(...q); return V(w[0], w[1] + 0.08, w[2]); }); pts.push(p.clone().setY(p.y - 0.25)); setLine(A.tl, pts);
      const ar = sw.evAt('arrow', t), g2 = G.grad2(...th), gn = Math.hypot(...g2) || 1;
      const up = V(g2[0] / gn * ATL.sx, gn * ATL.sy * 0.35, -g2[1] / gn * ATL.sx).normalize();
      A.ga.visible = ar.some((x) => x.kind === 'grad'); A.sa.visible = ar.some((x) => x.kind === 'step');
      if (A.ga.visible) A.ga.userData.set(p, up, 2.2 + 0.15 * bp);
      if (A.sa.visible) A.sa.userData.set(p, V(-up.x, -up.y, -up.z), 1.8);
      W.gdAtlasMat.userData.u.lit.value = 0.15 * bp;
    }
    if (name === 'gd_high') {
      const e = sw.evLast('trail', t), H = W.gdHigh;
      const pts = (e && e.pts) || []; const n = e ? Math.min(pts.length, Math.floor(evU(e, t) * pts.length) + 1) : 0;
      setLine(H.tl, pts.slice(0, n).map(([x, z]) => V(x, highH(x, z) + 0.05, z)));
      H.dots.forEach((d, k) => { d.material.opacity = k < n ? 0.85 : 0; if (k < pts.length) d.position.set(pts[k][0], highH(...pts[k]) + 0.08, pts[k][1]); });
    }
    if (name === 'gd_slope') {
      const Sl = W.gdSlope, P = G.MOM_PATH, e = sw.evLast('roll', t);
      let kf = 0; if (e) kf = Math.min(P.length - 1, Math.max(0, (t - e.t0) / (e.t1 - e.t0)) * (P.length - 1));
      const i = Math.floor(kf), u = kf - i, x0 = P[Math.max(0, i - 1)].x, x1 = P[i].x, x2 = P[Math.min(P.length - 1, i + 1)].x, x3 = P[Math.min(P.length - 1, i + 2)].x;
      const xp = 0.5 * ((2 * x1) + (-x0 + x2) * u + (2 * x0 - 5 * x1 + 4 * x2 - x3) * u * u + (-x0 + 3 * x1 - 3 * x2 + x3) * u * u * u);
      const wx = slopeX(xp), wy = slopeH(wx) + 0.6; Sl.sph.position.set(wx, wy, 0); Sl.sph.rotation.z = -(wx - slopeX(G.MOM.x0)) / 0.6;
      Sl.varrows.forEach((a, k) => { const j = i - k; const vis = e && t > e.t0 && j >= 1 && k < 6; a.visible = !!vis; if (vis) { const v = P[j].v * SLOPE.sx * 2.6; const L = Math.max(0.05, Math.abs(v)); a.userData.set(V(wx - 0.0, wy + 0.95 + k * 0.22, 0), V(Math.sign(v) || 1, 0, 0), L); a.children[0].material.color.set(SWCOL.coral).multiplyScalar(1.8 * (1 - k / 7)); } });
    }
    if (name === 'gd_lanes') {
      const L = W.gdLanes, e = sw.evLast('lanes', t), u = evU(e, t);
      L.prints.forEach((arr) => arr.forEach((p, k) => { const on = e ? smooth(u * arr.length - k) : 0; p.material.opacity = 0.85 * on; }));
      const m = sw.evLast('marks', t); const bl = m ? m.beat || 0.395 : 0.395;
      L.marks.forEach((mk, k) => { if (!m) { mk.material.opacity = 0; mk.children[0].material.opacity = 0; return; } const tk = m.t0 + k * bl * (m.every || 1), nNow = Math.floor((t - m.t0) / (bl * (m.every || 1))); const vis = t >= tk && t < m.t1 + 1; const w = vis ? Math.pow(G.RHO, Math.max(0, nNow - k)) : 0; mk.position.set(m.from[0] + m.dir[0] * k * m.spacing, 0.03, m.from[1] + m.dir[1] * k * m.spacing); mk.material.opacity = w; mk.children[0].material.opacity = 0.6 * w; });
    }
    if (name === 'gd_conf') {
      const C = W.gdConf, st = sw.evLast('streams', t), mg = sw.evLast('merge', t), fl = sw.evLast('fly', t);
      const sOn = st && t < st.t1 ? smooth((t - st.t0) / 0.6) : 0, mOn = mg ? smooth((t - mg.t0) / 0.5) : 0;
      const M = (mg && mg.at) ? V(...mg.at) : V(0, 1.35, 1.0);
      const hand = (who, side) => idols[who] ? idols[who].b(side).getWorldPosition(V()) : V();
      const fill = (pts, a, b, mid, phase, amt) => { const p = pts.geometry.attributes.position; for (let k = 0; k < p.count; k++) { const u = ((k / p.count) + phase) % 1; const q = a.clone().multiplyScalar((1 - u) ** 2).add(mid.clone().multiplyScalar(2 * u * (1 - u))).add(b.clone().multiplyScalar(u * u)); q.x += Math.sin(k * 12.9 + phase * 40) * 0.03; q.y += Math.cos(k * 7.1 + phase * 30) * 0.03; p.setXYZ(k, q.x, q.y, q.z); } p.needsUpdate = true; pts.material.opacity = amt; pts.visible = amt > 0.01; };
      const ha = st ? hand(st.a || 'bomi', 'rightHand') : V(), hb = st ? hand(st.b || 'seol', 'leftHand') : V();
      const toM = 1 - mOn * 0.0;
      fill(C.sA, ha, M, ha.clone().lerp(M, 0.5).add(V(0, 0.45, 0.3)), t * 0.35, sOn * (1 - 0.6 * mOn) * toM);
      fill(C.sB, hb, M, hb.clone().lerp(M, 0.5).add(V(0, 0.45, 0.3)), t * 0.35 + 0.5, sOn * (1 - 0.6 * mOn) * toM);
      const fu = fl ? evU(fl, t) : 0; const head = fl ? C.path.getPointAt(Math.min(1, smooth(fu))) : M;
      C.core.position.copy(fl ? head : M); C.core2.position.copy(C.core.position); C.core.material.opacity = mOn; C.core2.material.opacity = 0.3 * mOn * (1 + 0.3 * bp);
      fill(C.merged, M, head, M.clone().lerp(head, 0.5).add(V(0, 0.3, 0)), t * 0.6, fl ? mOn : 0);
      C.tube.material.uniforms.prog.value = fu;
    }
    if (name === 'gd_summit') {
      const Sm = W.gdSummit, li = sw.evLast('lit', t), u = evU(li, t);
      W.gdSummitMat.userData.u.lit.value = 0.2 + 0.8 * u; W.gdSummitMat.userData.u.wave.value = li ? (t - li.t0) * 40 : -1; W.gdSummitMat.userData.u.wc.value.set(Sm.gmin.x, Sm.gmin.z);
      const pl = sw.evLast('pathlit', t); Sm.pathLine.material.uniforms.prog.value = pl ? evU(pl, t) : 0;
      const hg = sw.evLast('hollowglint', t); Sm.hollowGlint.material.opacity = hg && t < hg.t1 ? 0.9 * smooth((t - hg.t0) / 0.5) * (0.8 + 0.2 * Math.sin(t * 6)) : 0.25;
      Sm.globGlow.material.opacity = 0.15 + 0.5 * u; Sm.edge.material.color.set('#ffd77a').multiplyScalar(1.2 + 1.4 * bp);
    }
  }
  return { update, ground };
}
