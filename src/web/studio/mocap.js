// Motion-clip review page (scripts/mocap_render.mjs): renders one or more clips side by side with the production Idol class,
// and can film authored choreography as a reference video with known ground-truth joints.
import * as THREE from 'three';
import { loadIdol } from '../src/character.js';
import { MotionClip } from '../src/motionclip.js';
import { Choreo } from '../src/choreo.js';
import { hideCoveredSkin } from '../src/coveredSkin.js';

const S = {};
const J = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head', ...['left', 'right'].flatMap((s) => ['UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot', 'Toes', 'IndexProximal', 'MiddleProximal', 'LittleProximal', 'ThumbDistal'].map((b) => s + b))];

function stage() {
  const sc = new THREE.Scene();
  sc.background = new THREE.Color('#dfe3ec');
  sc.add(new THREE.HemisphereLight('#ffffff', '#b9b3c9', 1.2));
  const key = new THREE.DirectionalLight('#ffffff', 1.7);
  key.position.set(1.5, 4, 3); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5 });
  sc.add(key);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ color: '#c9cedb', roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sc.add(floor);
  const grid = new THREE.GridHelper(12, 48, '#8890a6', '#aab1c4'); grid.position.y = 0.002; sc.add(grid); // 25 cm cells: sliding is easy to see
  return sc;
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
    const sc = stage();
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
  const cam = new THREE.PerspectiveCamera(30, cfg.w / cfg.h, 0.05, 60);
  // one framing for all panels, from the hips range of the last clip (the repaired one). The camera stays above
  // chest height and looks slightly down (Q1 camera floor).
  let x = [0, 0], z = [0, 0], top = 0;
  const c = panels[n - 1].clip;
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
  return { gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '?', duration: c ? c.duration : null, passed: panels.map((p) => (p.clip ? p.clip.passed : null)) };
}

function frame(t, o = {}) {
  const dt = S.last === null ? 0 : Math.max(0, t - S.last);
  S.last = t;
  const { w, h } = S.cfg, joints = [];
  S.r.setScissorTest(true);
  S.panels.forEach((p, i) => {
    if (p.clip) p.idol.applyMotion(p.clip.sample(t), dt);
    else { const pose = p.choreo.pose(t, { E: 0.6, portrait: false }); pose.look = null; p.idol.apply(pose, dt); }
    p.sc.updateMatrixWorld(true);
    if (o.joints) joints.push(Object.fromEntries(J.filter((b) => p.idol.b(b)).map((b) => [b, p.idol.b(b).getWorldPosition(new THREE.Vector3()).toArray().map((v) => +v.toFixed(5))])));
    if (o.warm) return;
    S.r.setViewport(i * w, 0, w, h); S.r.setScissor(i * w, 0, w, h);
    S.r.render(p.sc, S.cam);
  });
  if (S.ws && !o.warm && !o.noSend) {
    const gl = S.r.getContext(), W = w * S.panels.length, buf = new Uint8Array(W * h * 4);
    gl.readPixels(0, 0, W, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    S.ws.send(buf);
  }
  return o.joints ? joints : null;
}
window.MOCAP = {
  init, frame, snapshot: () => S.r.domElement.toDataURL('image/jpeg', 0.92),
  qa: () => S.panels.map((p) => ({ shoulderBehind: p.idol.qaShoulder || 0, maxElbowFlexDeg: Math.round((p.idol.qaFlexMax || 0) * 57.3), shorts: p.idol.shorts })),
};
