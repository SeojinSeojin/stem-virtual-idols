// BOMI pipeline comparison: Three.js lab (variants A and B) + motion/camera bake for Blender (C and D).
// Uses the production character code unchanged: loadIdol (safety shorts, skirt stiffening), Choreo
// (foot plan, hinge IK, groove), FaceRig (eyelid budget), three-vrm spring bones and look-at.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { loadIdol } from '../../../src/web/src/character.js';
import { Choreo } from '../../../src/web/src/choreo.js';

const D = THREE.MathUtils.degToRad;
const L = {};

// ---------------------------------------------------------------- scene / looks
function gradientSky(top, bottom) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Color(top) }, bottom: { value: new THREE.Color(bottom) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float k = smoothstep(-0.15, 0.6, vP.y); gl_FragColor = vec4(mix(bottom, top, k), 1.0); }',
  });
  return new THREE.Mesh(new THREE.SphereGeometry(40, 48, 24), m);
}

function blob(color, opacity) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), color, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.004;
  return m;
}

// A: the production pipeline as it is (white-set mood from the Backpropagation storyboard: key 3.0, hemi 2.6,
// rim 1.1, rimA #ffc4dd, rimB #c4e8ff, scaled by main.js (x0.42 / x0.38 / x0.3); NeutralToneMapping; MSAA 4;
// selective bloom never touches performers, so it is omitted here).
function lookA(sc, bg) {
  sc.add(gradientSky('#f3f1f9', '#ffffff'));
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 96), new THREE.MeshStandardMaterial({ color: '#f4f1f8', roughness: 0.42 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.002; sc.add(floor);
  sc.add(blob('#2a1f3a', 0.55));
  const hemi = new THREE.HemisphereLight('#c9c4ff', '#201838', 2.6 * 0.42); sc.add(hemi);
  const key = new THREE.DirectionalLight('#fff3ea', 3.0 * 0.42); key.position.set(3, 6, 8); sc.add(key);
  const rim = new THREE.DirectionalLight('#ffc4dd', 1.1 * 0.38); rim.position.set(-6, 4, -6); sc.add(rim);
  const rim2 = new THREE.DirectionalLight('#c4e8ff', 1.1 * 0.3); rim2.position.set(6, 3, -5); sc.add(rim2);
  sc.fog = new THREE.FogExp2('#f2eff7', 0.03);
  L.renderer.toneMapping = THREE.NeutralToneMapping; L.renderer.toneMappingExposure = 1.0;
  const rt = new THREE.WebGLRenderTarget(L.W, L.H, { type: THREE.HalfFloatType, samples: 4 });
  L.composer = new EffectComposer(L.renderer, rt);
  L.composer.addPass(new RenderPass(sc, L.cam));
  L.composer.addPass(new OutputPass());
}

// B: same model, same rig, same cameras; only presentation changes inside the web pipeline.
function lookB(sc, bg, idol) {
  sc.add(gradientSky(bg.top, bg.bottom));
  // soft studio halo behind the head (beauty backlight on the cyc), kept low-contrast for fairness
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec2 vUv; void main(){ float d = length(vUv-0.5)*2.0; float a = pow(max(0.0,1.0-d),2.2)*0.55; gl_FragColor = vec4(vec3(1.0,0.97,0.99), a); }',
  }));
  halo.position.set(0, 1.45, -3.2); sc.add(halo);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 96), new THREE.MeshStandardMaterial({ color: bg.floor, roughness: 0.6 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.002; sc.add(floor);
  sc.add(blob('#3a2a48', 0.45));
  // beauty lighting (threejs-lighting three-point + PRODUCTION_BIBLE §28: soft key above/near the face,
  // controlled fill, rim separation, catchlights). Key: front-left, 35 deg up (butterfly-leaning loop light).
  const key = new THREE.DirectionalLight('#fff0e8', 1.3); key.position.set(-1.6, 3.2, 4.2); sc.add(key);
  const fill = new THREE.HemisphereLight('#f7eefc', '#d9c4cf', 0.62); sc.add(fill);
  const front = new THREE.DirectionalLight('#ffe9f1', 0.22); front.position.set(0.8, 1.2, 5); sc.add(front);
  const rimL = new THREE.DirectionalLight('#ffb8d6', 1.35); rimL.position.set(-3.5, 2.6, -4); sc.add(rimL);
  const rimR = new THREE.DirectionalLight('#c8e4ff', 1.05); rimR.position.set(3.8, 2.2, -3.6); sc.add(rimR);
  // MToon material pass: warmer, rosier shade on skin (grey shade reads dirty), slightly softer terminator,
  // pastel parametric rim (fresnel) so the silhouette separates from the pale background, eye glints that
  // bloom a little. Textures, geometry, hair and outfit are untouched.
  idol.vrm.scene.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || !m.isMToonMaterial) continue;
      const n = m.name;
      if (/SKIN/.test(n)) {
        m.shadeColorFactor.lerp(new THREE.Color('#f2b9bf'), 0.55);
        m.shadingToonyFactor = Math.min(m.shadingToonyFactor, 0.82);
        m.parametricRimColorFactor.set('#ffd2e2'); m.parametricRimFresnelPowerFactor = 4.0; m.parametricRimLiftFactor = 0.02;
        m.rimLightingMixFactor = 0.6;
      } else if (/HAIR/.test(n)) {
        m.parametricRimColorFactor.set('#ffd9c8'); m.parametricRimFresnelPowerFactor = 3.2; m.parametricRimLiftFactor = 0.03;
        m.rimLightingMixFactor = 0.7;
      } else if (/CLOTH/.test(n)) {
        m.parametricRimColorFactor.set('#ffe3ee'); m.parametricRimFresnelPowerFactor = 3.5; m.parametricRimLiftFactor = 0.02;
        m.rimLightingMixFactor = 0.6;
      } else if (/EyeHighlight/.test(n)) {
        m.emissiveFactor?.set?.('#ffffff'); if (m.emissiveIntensity !== undefined) m.emissiveIntensity = 1.25;
      } else if (/EyeIris/.test(n)) {
        m.shadingShiftFactor = (m.shadingShiftFactor || 0) - 0.15; // irises stay luminous under the brow shadow
      }
      m.needsUpdate = true;
    }
  });
  L.renderer.toneMapping = THREE.NeutralToneMapping; L.renderer.toneMappingExposure = 1.0;
  // 2x supersampling (render at 2W x 2H, downsample on readback) + bloom on highlights + grade + vignette
  const rt = new THREE.WebGLRenderTarget(L.W * 2, L.H * 2, { type: THREE.HalfFloatType, samples: 4 });
  L.composer = new EffectComposer(L.renderer, rt);
  L.composer.setSize(L.W * 2, L.H * 2);
  L.composer.addPass(new RenderPass(sc, L.cam));
  L.composer.addPass(new UnrealBloomPass(new THREE.Vector2(L.W, L.H), 0.16, 0.45, 1.0));
  L.composer.addPass(new ShaderPass(new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
      void main(){ vec4 c = texture2D(tDiffuse, vUv);
        float l = dot(c.rgb, vec3(0.2126,0.7152,0.0722));
        c.rgb = mix(vec3(l), c.rgb, 1.07);                       // +7% saturation
        c.rgb = c.rgb * vec3(1.02, 0.995, 1.01) + vec3(0.004, 0.002, 0.006); // rose-lavender lift
        float v = smoothstep(1.05, 0.35, length((vUv-0.5)*vec2(1.0,1.15)));
        c.rgb *= mix(0.86, 1.0, v);                              // gentle vignette
        gl_FragColor = c; }`,
  })));
  L.composer.addPass(new OutputPass());
  L.ssaa = 2;
}

// ---------------------------------------------------------------- choreography
function beatsFor(bpm, dur) { const b = [], dt = 60 / bpm; for (let t = 0; t < dur + 4; t += dt) b.push(+t.toFixed(4)); return b; }

function singMouth(t, ranges) {
  for (const [a, b] of ranges) if (t >= a && t < b) {
    const syl = 0.27, k = Math.floor((t - a) / syl), u = ((t - a) % syl) / syl;
    const vow = ['aa', 'oh', 'ee', 'aa', 'ih', 'ou'][k % 6];
    const env = Math.min(1, (t - a) / 0.08, (b - t) / 0.08);
    return { [vow]: (0.3 + 0.55 * Math.sin(u * Math.PI)) * env * 0.75 };
  }
  return {};
}

function lookTarget() { L.lookObj = L.lookObj || new THREE.Object3D(); return L.lookObj; }

function camFrom(shot, idol, dist) {
  const tgtBone = shot.target === 'chest' ? 'upperChest' : 'head';
  const p = idol.b(tgtBone).getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(...shot.off));
  return p;
}

function placeCam(target, shot, dist) {
  const az = D(shot.az), el = D(shot.el);
  L.cam.fov = shot.fov; L.cam.aspect = L.W / L.H; L.cam.updateProjectionMatrix();
  L.cam.position.set(target.x + Math.sin(az) * Math.cos(el) * dist, target.y + Math.sin(el) * dist, target.z + Math.cos(az) * Math.cos(el) * dist);
  L.cam.lookAt(target); L.cam.updateMatrixWorld(true);
  // eyes address the lens (beauty / performance shots), or shot.gaze = offset from the framing target (m)
  const lt = lookTarget();
  if (shot.gaze) lt.position.copy(target).add(new THREE.Vector3(...shot.gaze)); else lt.position.copy(L.cam.position);
  lt.updateMatrixWorld(true);
}

// simulate one sequence from 0 to tEnd at 1/fps; onFrame(t) after each step at/after tStart
async function simulate(seqName, tStart, tEnd, camFn, onFrame) {
  const spec = L.spec, fps = spec.fps, idol = L.idol;
  idol.choreo = new Choreo(idol, spec.sequences[seqName], L.beats, { pos: [0, 0], yaw: 0 }, {});
  idol._lastRoot = null; idol.vrm.springBoneManager?.reset();
  const n0 = 0, n1 = Math.round(tEnd * fps);
  for (let i = n0; i <= n1; i++) {
    const t = i / fps;
    camFn(t);
    const pose = idol.choreo.pose(t, { E: 0.7, portrait: false });
    pose.expr = L.forceExpr ? { ...L.forceExpr, blink: L.forceExpr.blink ?? L.forceBlink ?? 0 }   // validation: exact expression
      : { ...(pose.expr || {}), ...singMouth(t, spec.sing || []), blink: L.forceBlink ?? idol.blinkAt(t) };
    pose.look = lookTarget();
    idol.apply(pose, i === 0 ? 1 / fps : 1 / fps);
    idol.root.updateMatrixWorld(true);
    if (t >= tStart - 1e-6) await onFrame(t, i);
  }
}

// ---------------------------------------------------------------- render / bake
function snap() {
  L.composer.render();
  const src = L.renderer.domElement;
  if (!L.ssaa || L.ssaa === 1) return src.toDataURL('image/png');
  const g = L.out.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, L.W, L.H);
  return L.out.toDataURL('image/png');
}

function bakeFrame(t) {
  const bones = {};
  for (const b of L.bones) bones[b.name] = b.matrixWorld.elements.map((x) => +x.toFixed(6));
  const morph = {};
  L.idol.vrm.scene.traverse((o) => {
    if (!o.isMesh || !o.morphTargetInfluences || !o.userData.morphNames) return;
    o.morphTargetInfluences.forEach((w, i) => { if (w > 1e-4) { const k = o.userData.morphNames[i]; morph[k] = Math.max(morph[k] || 0, +w.toFixed(5)); } });
  });
  return { t: +t.toFixed(4), cam: { m: L.cam.matrixWorld.elements.map((x) => +x.toFixed(6)), fov: L.cam.fov, aspect: L.cam.aspect }, bones, morph };
}

async function restMatrices(url) {
  const loader = new GLTFLoader(); loader.register((p) => new VRMLoaderPlugin(p));
  const gltf = await loader.loadAsync(url); const vrm = gltf.userData.vrm;
  VRMUtils.rotateVRM0(vrm); vrm.scene.updateMatrixWorld(true);
  const out = {}, seen = new Set();
  vrm.scene.traverse((o) => { if (o.isSkinnedMesh) for (const b of o.skeleton.bones) if (!seen.has(b.name)) { seen.add(b.name); out[b.name] = b.matrixWorld.elements.map((x) => +x.toFixed(6)); } });
  return { rest: out, vrm0: vrm.meta?.metaVersion === '0' };
}

window.LAB = {
  async init({ w, h, variant, spec }) {
    Object.assign(L, { W: w, H: h, variant, spec, ssaa: 1 });
    L.renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    L.renderer.setPixelRatio(1); L.renderer.setSize(variant === 'B' ? w * 2 : w, variant === 'B' ? h * 2 : h, false);
    L.renderer.outputColorSpace = THREE.SRGBColorSpace;
    document.body.appendChild(L.renderer.domElement);
    L.out = document.createElement('canvas'); L.out.width = w; L.out.height = h;
    L.scene = new THREE.Scene();
    L.cam = new THREE.PerspectiveCamera(30, w / h, 0.05, 100); L.scene.add(L.cam);
    L.idol = await loadIdol(spec.vrm, { id: 'hana', seed: 11, female: true });
    L.scene.add(L.idol.root);
    L.beats = beatsFor(spec.bpm, 12);
    const seen = new Set(); L.bones = [];
    L.idol.vrm.scene.traverse((o) => { if (o.isSkinnedMesh) for (const b of o.skeleton.bones) if (!seen.has(b.name)) { seen.add(b.name); L.bones.push(b); } });
    if (variant === 'B') lookB(L.scene, spec.background, L.idol); else lookA(L.scene, spec.background);
    return { gpu: L.renderer.getContext().getParameter(L.renderer.getContext().VERSION), bones: L.bones.length };
  },
  // one still per shot; bake=true returns the baked frame instead of (also) the image
  async still(shotIdx, { image = true, bake = false } = {}) {
    const st = L.spec.stills, shot = st.shots[shotIdx];
    L.forceBlink = shot.blink ?? null;   // validation shots: closed / lowered lids
    L.forceExpr = shot.expr ?? null;     // validation shots: smile / visemes (replaces the choreography's face)
    let res = {};
    await simulate(st.seq, st.t, st.t, () => { placeCam(camFrom(shot, L.idol), shot, shot.dist); }, (t) => {
      placeCam(camFrom(shot, L.idol), shot, shot.dist); // final framing from the settled pose
      if (bake) res.bake = bakeFrame(t);
      if (image) res.image = snap();
    });
    return res;
  },
  // clip: start a session; frames are pulled one by one so the page never holds the whole clip
  clipBegin() {
    const c = L.spec.clip, fps = L.spec.fps;
    L.clipFrames = [];
    const cam = c.cam; let sm = null;
    const camFn = (t) => {
      const p = camFrom(cam, L.idol);
      sm = sm ? sm.lerp(p, 1 - Math.exp(-cam.follow / fps)) : p.clone(); // smooth follow (no jitter)
      const u = Math.min(1, Math.max(0, (t - c.t0) / (c.t1 - c.t0)));
      const e = u * u * (3 - 2 * u);
      placeCam(sm, cam, cam.dist0 + (cam.dist1 - cam.dist0) * e);
    };
    L.clipIter = { seq: c.seq, t0: c.t0, t1: c.t1, camFn };
    return { frames: Math.round((c.t1 - c.t0) * fps) };
  },
};

// the clip is simulated in one pass; frames are handed to the driver through an exposed callback
window.LAB.clipAll = async function ({ image = true, bake = false }) {
  const it = L.clipIter; const fps = L.spec.fps;
  const end = it.t1 - 0.5 / fps;
  await simulate(it.seq, it.t0, end, it.camFn, async (t, i) => {
    const f = {};
    if (bake) f.bake = bakeFrame(t);
    if (image) f.image = snap();
    await window.__labFrame(i, f);
  });
  return { ok: true };
};
window.LAB.rest = restMatrices;
