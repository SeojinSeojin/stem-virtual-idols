// Character studio: turntable / expression previews of VRM idols (used by scripts/character_preview.mjs).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { FaceRig, FACES } from '../src/face.js';

import { addSafetyShorts } from '../src/character.js';
import { setupSkirtSeat, applySkirtSeat, resetSkirtSeat } from '../src/skirtSeat.js';

const S = { chars: [] };
const D = THREE.MathUtils.degToRad;

function setupScene(w, h, bg) {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(w, h); r.setPixelRatio(1);
  r.toneMapping = THREE.NeutralToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
  document.body.appendChild(r.domElement);
  const sc = new THREE.Scene();
  sc.background = new THREE.Color(bg || '#e9e6f0');
  const hemi = new THREE.HemisphereLight('#ffffff', '#b9b3c9', 1.1); sc.add(hemi);
  const key = new THREE.DirectionalLight('#ffffff', 1.6); key.position.set(1.2, 2.2, 2.4); sc.add(key);
  const rim = new THREE.DirectionalLight('#cfe0ff', 0.8); rim.position.set(-2, 1.8, -2.2); sc.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 64), new THREE.MeshStandardMaterial({ color: '#d8d4e2', roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; sc.add(floor);
  const cam = new THREE.PerspectiveCamera(30, w / h, 0.05, 50);
  Object.assign(S, { r, sc, cam, w, h });
}

async function loadVRM(url, safetyShorts) {
  const loader = new GLTFLoader();
  loader.register((p) => new VRMLoaderPlugin(p));
  const gltf = await loader.loadAsync(url);
  const vrm = gltf.userData.vrm;
  // same as character.js loadIdol: VRoid keeps morph names in primitive extras, which GLTFLoader ignores
  const js = gltf.parser.json;
  gltf.scene.traverse((o) => {
    if (!o.isMesh || !o.morphTargetInfluences) return;
    const as = gltf.parser.associations.get(o);
    const m = as && js.meshes[as.meshes];
    const names = m && ((m.primitives[as.primitives || 0] || {}).extras?.targetNames || m.extras?.targetNames);
    if (names) o.userData.morphNames = names;
  });
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  VRMUtils.rotateVRM0(vrm);
  vrm.scene.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  if (safetyShorts) {
    const { triangles } = addSafetyShorts(vrm, undefined, undefined, false, true);
    if (!triangles) throw new Error('No body triangles found for safety shorts on ' + url);
    console.log('Studio safety shorts', url, triangles);
  }
  return vrm;
}

// relaxed idol stance: arms down, soft elbows, slight contrapposto. pose = 'stand' | 'tpose' | 'step' | 'wave'
function applyPose(vrm, pose) {
  const b = (n) => vrm.humanoid.getNormalizedBoneNode(n);
  const v0 = vrm.meta?.metaVersion === '0';
  const m = v0 ? -1 : 1; // VRM0 normalized rig is mirrored after rotateVRM0
  for (const n of Object.keys(vrm.humanoid.humanBones)) { const x = b(n); if (x) x.quaternion.identity(); }
  if (pose === 'tpose') return;
  const e = (n, x, y, z) => { const o = b(n); if (o) o.rotation.set(D(x), D(y), D(z)); };
  // legs/torso: forward bends (x) and side tilts (z) flip on the mirrored VRM0 rig; without this the knees bent backward
  const L = (n, x, y, z) => e(n, x * m, y, z * m);
  e('leftUpperArm', 0, 0, -68 * m); e('rightUpperArm', 0, 0, 68 * m);
  e('leftLowerArm', 0, -12 * m, 0); e('rightLowerArm', 0, 12 * m, 0);
  e('leftHand', 0, 0, -6 * m); e('rightHand', 0, 0, 6 * m);
  e('spine', 0, 0, 0); e('hips', 0, 0, 1.5);
  e('leftUpperLeg', 0, 0, 1.5); e('rightUpperLeg', 0, 0, 1);
  if (pose === 'step') { // dance step: arm raised, knee lifted, torso twist
    e('rightUpperArm', 0, -20 * m, -60 * m); e('rightLowerArm', 0, 70 * m, 0);
    e('leftUpperArm', 30, 0, -50 * m); e('leftLowerArm', 0, -60 * m, 0);
    L('leftUpperLeg', -55, 0, 4); L('leftLowerLeg', 75, 0, 0); L('leftFoot', -10, 0, 0);
    L('spine', 0, 12, 0); L('chest', -4, 6, 0); e('hips', 0, -8, 0);
  }
  if (pose === 'wave') {
    e('rightUpperArm', 0, -10 * m, -20 * m); e('rightLowerArm', 0, 110 * m, 0); e('rightHand', 0, 0, 10 * m);
    e('head', 0, 0, -6 * m);
  }
  if (pose === 'kick') { // high back step / turn test
    L('rightUpperLeg', 40, 0, -6); L('rightLowerLeg', 80, 0, 0);
    e('leftUpperArm', 0, 0, -30 * m); e('rightUpperArm', 0, 0, 30 * m);
    L('spine', 8, 0, 0);
  }
  if (pose === 'walk') { // mid-stride, contralateral arm swing
    L('leftUpperLeg', -28, 0, 2); L('leftLowerLeg', 12, 0, 0); L('leftFoot', 8, 0, 0);
    L('rightUpperLeg', 16, 0, 1); L('rightLowerLeg', 28, 0, 0); L('rightFoot', -12, 0, 0);
    e('leftUpperArm', 18, 0, -70 * m); e('rightUpperArm', -22, 0, 70 * m); e('rightLowerArm', 0, 25 * m, 0);
    e('hips', 0, 6, 1); L('spine', 2, -5, 0);
  }
  if (pose === 'sit') { // seated on a stool (use c.y = -seat drop and c.seat = true for the prop)
    // Forward bends (x) flip with the mirrored VRM0 rig too; without m the thighs swung back behind the stool.
    e('leftUpperLeg', -86 * m, 4, 6 * m); e('rightUpperLeg', -86 * m, -4, -6 * m); e('leftLowerLeg', 88 * m, 0, 0); e('rightLowerLeg', 88 * m, 0, 0);
    e('leftFoot', 0, 0, 0); e('rightFoot', 0, 0, 0);
    // Slight forward lean; upper arms near vertical, elbows bent, palms resting on the thighs.
    // Tuned on VRM0 (YUL pilot, 2026-12-18). The old arm values bent the elbows backward.
    // The forearm bends first, then twists about its own axis (YXZ); with XYZ the twist swung the hands together.
    // The mirrored VRM0 frame negates x and z only, so VRM1 gets (-x, y, -z). VRM1 not yet checked in renders.
    const r = (n, x, y, z, order) => { const o = b(n); if (o) o.rotation.set(D(x), D(y), D(z), order || 'XYZ'); };
    e('spine', 14 * m, 0, 0);
    e('leftUpperArm', -15 * m, 0, -88 * m); e('rightUpperArm', -15 * m, 0, 88 * m);
    r('leftLowerArm', 75 * m, -58, 0, 'YXZ'); r('rightLowerArm', 75 * m, 58, 0, 'YXZ');
  }
  if (pose === 'reachL' || pose === 'reachR') { // partner hand-hold: one arm out and down toward the partner
    const L = pose === 'reachL';
    e(L ? 'leftUpperArm' : 'rightUpperArm', 0, 0, (L ? -38 : 38) * m); e(L ? 'leftLowerArm' : 'rightLowerArm', 0, (L ? -10 : 10) * m, 0);
    e('head', 0, (L ? 8 : -8), 0);
  }
  // floor poses (2026-12-18 skirt checks); set c.y to drop the body: kneel ≈ -0.50, seiza ≈ -0.64, floor ≈ -0.72
  if (pose === 'kneel') { // upright on both knees, shins flat behind
    L('leftUpperLeg', 0, 0, 3); L('rightUpperLeg', 0, 0, -3); L('leftLowerLeg', 90, 0, 0); L('rightLowerLeg', 90, 0, 0);
    L('leftFoot', 40, 0, 0); L('rightFoot', 40, 0, 0);
  }
  if (pose === 'seiza') { // kneeling, sitting back on the heels; hands on the thighs
    L('leftUpperLeg', -84, 0, 4); L('rightUpperLeg', -84, 0, -4); L('leftLowerLeg', 165, 0, 0); L('rightLowerLeg', 165, 0, 0);
    L('leftFoot', 50, 0, 0); L('rightFoot', 50, 0, 0); L('spine', 6, 0, 0);
  }
  if (pose === 'floor') { // sitting on the floor, knees up a little, hands on the floor beside the hips
    L('leftUpperLeg', -86, 0, 6); L('rightUpperLeg', -86, 0, -6); L('leftLowerLeg', 14, 0, 0); L('rightLowerLeg', 14, 0, 0);
    L('leftFoot', -10, 0, 0); L('rightFoot', -10, 0, 0); L('spine', -6, 0, 0);
    e('leftUpperArm', 20 * m, 0, -62 * m); e('rightUpperArm', 20 * m, 0, 62 * m);
  }
  if (pose === 'squat') {
    L('leftUpperLeg', -70, 0, 14); L('rightUpperLeg', -70, 0, -14); L('leftLowerLeg', 110, 0, 0); L('rightLowerLeg', 110, 0, 0);
    L('leftFoot', -30, 0, 0); L('rightFoot', -30, 0, 0); L('spine', 20, 0, 0);
  }
}

// expressions go through the pipeline's own FaceRig (src/web/src/face.js) so previews match the renders.
// c.face: a FACES name; c.expr: raw rig keys (blink, happy, eyeJoyL, ...); both may be combined.
function setExpr(vrm, c) {
  const em = vrm.expressionManager;
  if (em) for (const k of Object.keys(em.expressionMap || {})) em.setValue(k, 0);
  vrm.scene.userData.face = vrm.scene.userData.face || new FaceRig(vrm);
  const rig = vrm.scene.userData.face;
  const f = c.face ? { ...(FACES[c.face] || {}) } : {};
  const tilt = f.tilt; delete f.tilt;
  const ex = { ...f, ...(c.expr || {}) };
  rig.cur = {};
  if (c.debug) console.log('rig ok', rig.ok, 'binds', rig.binds.length, JSON.stringify(rig.binds.map((b) => Object.keys(b.idx).length)), JSON.stringify(Object.keys(rig.binds[0]?.idx || {}).slice(0, 8)));
  for (let i = 0; i < 30; i++) rig.update(ex, 0.2);
  if (tilt) { const h = vrm.humanoid.getNormalizedBoneNode('head'); h.rotation.x += tilt[0]; h.rotation.y += tilt[1]; h.rotation.z += tilt[2]; }
}

// spec: { chars:[{url, x, yaw, pose, expr}], cam:{target:'face'|'bust'|'full'|'pair', yaw, pitch, dist}, settle }
async function scene(spec) {
  for (const c of S.chars) S.sc.remove(c.vrm.scene);
  S.chars = [];
  for (const c of spec.chars) {
    const key = JSON.stringify([c.url, !!c.safetyShorts]);
    S.cache ??= {};
    const vrm = S.cache[key] ??= await loadVRM(c.url, c.safetyShorts);
    if (vrm.scene.userData.baseYaw === undefined) vrm.scene.userData.baseYaw = vrm.scene.rotation.y;
    vrm.scene.position.set(c.x || 0, c.y || 0, c.z || 0); vrm.scene.rotation.y = vrm.scene.userData.baseYaw + D(c.yaw || 0);
    applyPose(vrm, c.pose || 'stand'); setExpr(vrm, c);
    // c.bones = {boneName: [x, y, z] degrees}: inspection overrides after the named pose (raw, unmirrored)
    for (const [n, [x, y, z, order]] of Object.entries(c.bones || {})) vrm.humanoid.getNormalizedBoneNode(n)?.rotation.set(D(x), D(y), D(z), order || 'XYZ');
    // c.hideHair: identity check with the hair hidden (hair / groom meshes only; the painted scalp stays)
    vrm.scene.traverse((o) => { if (o.isMesh && /Hair|Groom/i.test(o.name + ' ' + (o.parent?.name || '')) && !/HairBack/.test(o.material?.name || '')) o.visible = !c.hideHair; });
    // c.hide: regex on mesh/parent names (inspection, e.g. one hair layer)
    if (c.hide) { const re = new RegExp(c.hide); vrm.scene.traverse((o) => { if (o.isMesh && re.test(o.name + ' ' + (o.parent?.name || ''))) o.visible = false; }); }
    S.sc.add(vrm.scene); S.chars.push({ vrm, c });
  }
  // optional seat props: spec.seats = [[x, z, height], ...]
  for (const o of S.props || []) S.sc.remove(o);
  S.props = (spec.seats || []).map(([x, z, h]) => {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, h, 32), new THREE.MeshStandardMaterial({ color: 0x8a8296, roughness: 0.6 }));
    o.position.set(x, h / 2, z); S.sc.add(o); return o;
  });
  // c.look = [yawDeg, pitchDeg]: eye gaze through the VRM lookAt (as the renderer's partner gaze); c.lookCam: at the camera
  for (const { vrm, c } of S.chars) if (vrm.lookAt) {
    vrm.lookAt.target = null; vrm.lookAt.autoUpdate = false;
    const [yw, pt] = c.look || [0, 0]; vrm.lookAt.yaw = yw; vrm.lookAt.pitch = pt;
  }
  // settle spring bones in the pose
  for (const { vrm } of S.chars) { resetSkirtSeat(vrm.scene.userData.skirtSeat); vrm.update(0); vrm.springBoneManager?.reset(); }
  for (let i = 0; i < (spec.settle ?? 90); i++) for (const { vrm } of S.chars) vrm.update(1 / 60);
  if (!spec.noSkirtSeat) for (const { vrm } of S.chars) applySkirtSeat(vrm.scene.userData.skirtSeat ??= setupSkirtSeat(vrm));
  for (const { vrm } of S.chars) { const rig = vrm.scene.userData.face; if (rig && rig.last) for (const { mesh, idx } of rig.binds) { const inf = mesh.morphTargetInfluences; for (const i of Object.values(idx)) inf[i] = 0; for (const [suf, v] of Object.entries(rig.last)) if (idx[suf] !== undefined) inf[idx[suf]] = v; } }
  frame(spec.cam || {});
  S.r.render(S.sc, S.cam);
  return S.r.domElement.toDataURL('image/png');
}

function frame(cam) {
  const v = S.chars[0].vrm;
  const head = v.humanoid.getNormalizedBoneNode('head').getWorldPosition(new THREE.Vector3());
  const t = cam.target || 'full';
  let tgt, dist;
  if (t === 'face') { tgt = head.clone().add(new THREE.Vector3(0, 0.055, 0)); dist = 0.75; }
  else if (t === 'bust') { tgt = head.clone().add(new THREE.Vector3(0, -0.18, 0)); dist = 1.5; }
  else if (t === 'pair') { tgt = new THREE.Vector3(0, head.y * 0.55, 0); dist = 5.2; }
  else if (t === 'at') { tgt = new THREE.Vector3(...cam.at); dist = cam.dist || 1.0; }   // detail inspection
  else { tgt = new THREE.Vector3(0, head.y * 0.53, 0); dist = 4.0; }
  if (cam.xOff) tgt.x += cam.xOff;
  dist *= cam.zoom || 1;
  const yaw = D(cam.yaw || 0), pitch = D(cam.pitch ?? 2);
  S.cam.position.set(tgt.x + Math.sin(yaw) * Math.cos(pitch) * dist, tgt.y + Math.sin(pitch) * dist, tgt.z + Math.cos(yaw) * Math.cos(pitch) * dist);
  S.cam.lookAt(tgt);
}

window.STUDIO = {
  init: (o) => { setupScene(o.w, o.h, o.bg); return { gpu: S.r.getContext().getParameter(S.r.getContext().VERSION) }; },
  scene,
};
