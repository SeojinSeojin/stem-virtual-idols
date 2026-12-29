// Motion-clip review page (scripts/mocap_render.mjs): renders one or more clips side by side with the production Idol class,
// and can film authored choreography as a reference video with known ground-truth joints.
import * as THREE from 'three';
import { loadIdol } from '../src/character.js';
import { MotionClip } from '../src/motionclip.js';
import { Choreo } from '../src/choreo.js';
import { hideCoveredSkin } from '../src/coveredSkin.js';

const S = {};
const J = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head', ...['left', 'right'].flatMap((s) => ['UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot', 'Toes', 'IndexProximal', 'MiddleProximal', 'LittleProximal', 'ThumbDistal'].map((b) => s + b))];

function stage(half = 2.5) {
  const sc = new THREE.Scene();
  sc.background = new THREE.Color('#dfe3ec');
  sc.add(new THREE.HemisphereLight('#ffffff', '#b9b3c9', 1.2));
  const key = new THREE.DirectionalLight('#ffffff', 1.7);
  key.position.set(1.5, 4, 3); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -half, right: half, top: half, bottom: -half });
  sc.add(key);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ color: '#c9cedb', roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sc.add(floor);
  const grid = new THREE.GridHelper(12, 48, '#8890a6', '#aab1c4'); grid.position.y = 0.002; sc.add(grid); // 25 cm cells: sliding is easy to see
  return sc;
}

// 'video': the camera estimated from the reference video, so the avatars line up with the dancers. Otherwise an orbit view
// (el in degrees; 90 = from above) that holds the whole formation. Never below 1.15 m (Q1 camera floor).
function groupCamera(p, cfg) {
  const a = cfg.w / cfg.h;
  if (p.view) {
    const v = p.view, cam = new THREE.PerspectiveCamera(2 * Math.atan(0.5 / v.focal / Math.max(a, v.aspect)) * 180 / Math.PI * (a < v.aspect ? 1 : 1), a, 0.05, 80);
    cam.fov = 2 * Math.atan(0.5 / v.focal / a) * 180 / Math.PI; cam.updateProjectionMatrix();
    cam.position.set(v.x, Math.max(1.15, v.y), v.z); cam.rotation.set(-v.pitch, 0, 0);
    return cam;
  }
  const lo = [1e9, 1e9], hi = [-1e9, -1e9];
  for (const { clip } of p.cast) { const h = clip.data.hips; for (let i = 0; i < h.length; i += 3) [h[i], h[i + 2]].forEach((v, k) => { lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }); }
  const el = (p.el ?? 12) * Math.PI / 180, az = (p.az || 0) * Math.PI / 180, mid = new THREE.Vector3((lo[0] + hi[0]) / 2, 0.85, (lo[1] + hi[1]) / 2);
  const wx = hi[0] - lo[0] + 1.4, wz = hi[1] - lo[1] + 1.4, W = Math.abs(Math.cos(az)) * wx + Math.abs(Math.sin(az)) * wz, D = Math.abs(Math.sin(az)) * wx + Math.abs(Math.cos(az)) * wz;
  const H = 2.1 * Math.cos(el) + D * Math.sin(el), dist = Math.max(H / 2, W / 2 / a) / Math.tan(15 * Math.PI / 180) + D / 2 * Math.cos(el);
  const cam = new THREE.PerspectiveCamera(30, a, 0.05, 80);
  cam.position.set(mid.x + Math.sin(az) * Math.cos(el) * dist, Math.max(1.15, mid.y + Math.sin(el) * dist), mid.z + Math.cos(az) * Math.cos(el) * dist);
  if (el > 1.5) cam.up.set(0, 0, -1);
  cam.lookAt(mid);
  return cam;
}

// cfg: { w, h (per panel), panels: [{ vrm, female, clip | choreo }], az, dist, ws }
async function init(cfg) {
  const n = cfg.panels.length;
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(cfg.w * n, cfg.h);
  r.toneMapping = THREE.NeutralToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(r.domElement);
  const panels = [];
  for (const p of cfg.panels) {
    const sc = stage(p.members ? 6 : 2.5);
    if (p.members) { // several dancers on one floor (tools/mocap/group.py)
      const cast = [];
      for (const [i, m] of p.members.entries()) {
        const idol = await loadIdol(m.vrm, { id: 'mocap' + i, seed: 11 + i, female: m.female, debugShorts: !!cfg.debugShorts });
        hideCoveredSkin(idol.vrm);
        if (cfg.debugShorts) idol.vrm.scene.traverse((o) => { if (o.isMesh && /Face|Eye|Hair/i.test(o.name + (Array.isArray(o.material) ? o.material[0] : o.material).name)) o.visible = false; }); // green eyes are not shorts
        sc.add(idol.root);
        cast.push({ idol, clip: await MotionClip.load(m.clip) });
      }
      panels.push({ sc, cast, view: p.view, el: p.el, az: p.az });
      continue;
    }
    const idol = await loadIdol(p.vrm, { id: 'mocap', seed: 11, female: p.female });
    sc.add(idol.root);
    const it = { sc, idol, clip: null };
    if (p.clip) { it.clip = await MotionClip.load(p.clip); console.log('covered skin triangles hidden:', hideCoveredSkin(idol.vrm)); }
    else {
      const beats = Array.from({ length: 80 }, (_, i) => i * 0.5);
      it.choreo = new Choreo(idol, p.choreo, beats, { pos: [0, 0], yaw: 0, ...(p.start || {}) }, {});
    }
    panels.push(it);
  }
  for (const p of panels) if (p.cast) p.cam = groupCamera(p, cfg);
  const cam = new THREE.PerspectiveCamera(30, cfg.w / cfg.h, 0.05, 60);
  // one framing for all panels, from the hips range of the last clip (the repaired one). The camera stays above
  // chest height and looks slightly down (Q1 camera floor).
  let x = [0, 0], z = [0, 0], top = 0;
  const c = panels[n - 1].clip || null;
  if (c) {
    const h = c.data.hips;
    const xs = h.filter((_, i) => i % 3 === 0).sort((a, b) => a - b), zs = h.filter((_, i) => i % 3 === 2).sort((a, b) => a - b), ys = h.filter((_, i) => i % 3 === 1);
    x = [xs[0], xs[xs.length - 1]]; z = [zs[0], zs[zs.length - 1]]; top = Math.max(...ys) - panels[n - 1].idol.rest.hipsW.y;
  }
  const mid = new THREE.Vector3((x[0] + x[1]) / 2, 0.98 + top / 2, (z[0] + z[1]) / 2);
  const half = Math.max(1.25 + top / 2, ((x[1] - x[0]) / 2 + 0.95) / (cfg.w / cfg.h));
  const dist = cfg.dist || half / Math.tan(15 * Math.PI / 180) + (z[1] - z[0]) / 2;
  const az = (cfg.az || 0) * Math.PI / 180, el = 6 * Math.PI / 180;
  cam.position.set(mid.x + Math.sin(az) * Math.cos(el) * dist, mid.y + Math.sin(el) * dist, mid.z + Math.cos(az) * Math.cos(el) * dist);
  cam.lookAt(mid);
  Object.assign(S, { r, panels, cam, cfg, last: null });
  if (cfg.ws) { S.ws = new WebSocket(cfg.ws); S.ws.binaryType = 'arraybuffer'; await new Promise((ok, no) => { S.ws.onopen = ok; S.ws.onerror = no; }); }
  const gl = r.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
  return { gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '?', duration: c ? c.duration : null, passed: panels.map((p) => (p.cast ? p.cast.every((m) => m.clip.passed) : p.clip ? p.clip.passed : null)) };
}

function frame(t, o = {}) {
  const dt = S.last === null ? 0 : Math.max(0, t - S.last);
  S.last = t;
  const { w, h } = S.cfg, joints = [];
  S.r.setScissorTest(true);
  S.panels.forEach((p, i) => {
    if (p.cast) for (const m of p.cast) m.idol.applyMotion(m.clip.sample(t), dt);
    else if (p.clip) p.idol.applyMotion(p.clip.sample(t), dt);
    else { const pose = p.choreo.pose(t, { E: 0.6, portrait: false }); pose.look = null; p.idol.apply(pose, dt); }
    p.sc.updateMatrixWorld(true);
    if (o.joints && p.cast) for (const m of p.cast) joints.push(Object.fromEntries(J.filter((b) => m.idol.b(b)).map((b) => [b, m.idol.b(b).getWorldPosition(new THREE.Vector3()).toArray().map((v) => +v.toFixed(5))])));
    else if (o.joints) joints.push(Object.fromEntries(J.filter((b) => p.idol.b(b)).map((b) => [b, p.idol.b(b).getWorldPosition(new THREE.Vector3()).toArray().map((v) => +v.toFixed(5))])));
    if (o.warm) return;
    S.r.setViewport(i * w, 0, w, h); S.r.setScissor(i * w, 0, w, h);
    S.r.render(p.sc, p.cam || S.cam);
  });
  if (S.ws && !o.warm && !o.noSend) {
    const gl = S.r.getContext(), W = w * S.panels.length, buf = new Uint8Array(W * h * 4);
    gl.readPixels(0, 0, W, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    S.ws.send(buf);
  }
  return o.joints ? joints : null;
}
// Q1 coverage scan (init with debugShorts): pixels of the former underwear zone, painted pure green, per panel
function greenCount() {
  const { w, h } = S.cfg, gl = S.r.getContext(), W = w * S.panels.length, d = new Uint8Array(W * h * 4), n = S.panels.map(() => 0);
  gl.readPixels(0, 0, W, h, gl.RGBA, gl.UNSIGNED_BYTE, d);
  for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 140 && d[i] < 90 && d[i + 2] < 90) n[Math.floor((i / 4 % W) / w)]++;
  return n;
}
window.MOCAP = {
  greenCount,
  init, frame, snapshot: () => S.r.domElement.toDataURL('image/jpeg', 0.92),
  qa: () => S.panels.flatMap((p) => p.cast || [p]).map((p) => ({ shoulderBehind: p.idol.qaShoulder || 0, maxElbowFlexDeg: Math.round((p.idol.qaFlexMax || 0) * 57.3), shorts: p.idol.shorts })),
};
