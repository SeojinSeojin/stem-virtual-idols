// Idol character: VRM loading, grounded procedural choreography (foot plan + 2-bone IK),
// semantic move library, expressions (blink / singing mouth / mood) and look-at.
import { handsOnMarks } from './handmarks.js';
import { handQ } from './interact.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { rng } from './nn.js';
import { FaceRig } from './face.js';
import { setupSkirtSeat, applySkirtSeat } from './skirtSeat.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = V(), _v2 = V(), _v3 = V();
const smooth = (x) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// Opaque dance safety shorts: VRoid bodies have underwear painted on the skin atlas, so we repaint every
// body triangle between mid-thigh and the hips (from this model's own bone heights) in both the base and
// the MToon shade texture. Generic for VRoid-style models; allowed by the asset license (modification OK).
export function addSafetyShorts(vrm, color = '#1d1a33', shade = '#121022', debugBand = false, straightHem = false) {
  const h = vrm.humanoid;
  const wy = (n) => h.getNormalizedBoneNode(n).getWorldPosition(new THREE.Vector3()).y;
  vrm.scene.updateMatrixWorld(true);
  const hip = wy('hips'), ul = wy('leftUpperLeg'), knee = wy('leftLowerLeg');
  const y0 = knee + 0.5 * (ul - knee), y1 = hip + 0.07;
  const canv = new Map();
  const paint = (tex, col, tris) => {
    if (!tex || !tex.image) return;
    let c = canv.get(tex.uuid);
    if (!c) {
      const img = tex.image, cv = document.createElement('canvas');
      cv.width = img.width; cv.height = img.height;
      const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
      c = { cv, g }; canv.set(tex.uuid, c);
      tex.image = cv; tex.needsUpdate = true;
    }
    const { cv, g } = c;
    g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 3; g.lineJoin = 'round';
    for (const t of tris) {
      g.beginPath(); g.moveTo(t[0] * cv.width, t[1] * cv.height); g.lineTo(t[2] * cv.width, t[3] * cv.height); g.lineTo(t[4] * cv.width, t[5] * cv.height); g.closePath(); g.fill(); g.stroke();
    }
    tex.needsUpdate = true;
  };
  let n = 0;
  vrm.scene.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const geo = o.geometry, pos = geo.attributes.position, uv = geo.attributes.uv, idx = geo.index;
    if (!uv) return;
    const groups = geo.groups.length ? geo.groups : [{ start: 0, count: idx ? idx.count : pos.count, materialIndex: 0 }];
    for (const gr of groups) {
      const m = mats[gr.materialIndex ?? 0];
      if (!m || !/Body.*SKIN|underwear|inner|pants/i.test(m.name) || /Outline/.test(m.name)) continue;
      const tris = [], bandFlags = [];
      for (let i = gr.start; i < gr.start + gr.count; i += 3) {
        const v = [0, 1, 2].map((k) => (idx ? idx.getX(i + k) : i + k));
        const ys = v.map((q) => pos.getY(q));
        const cy = (ys[0] + ys[1] + ys[2]) / 3;
        // In studio close-ups, clip the safety layer at mid-thigh in UV
        // space. Selecting by triangle centroids alone leaves a sawtooth.
        if (straightHem && Math.min(...ys) < y0 && Math.max(...ys) >= y0) {
          const polygon = [];
          for (let a = 0; a < 3; a++) {
            const b = (a + 1) % 3;
            const u = uv.getX(v[a]), w = uv.getY(v[a]);
            if (ys[a] >= y0) polygon.push(u, w);
            if ((ys[a] >= y0) !== (ys[b] >= y0)) {
              const t = (y0 - ys[a]) / (ys[b] - ys[a]);
              polygon.push(lerp(u, uv.getX(v[b]), t), lerp(w, uv.getY(v[b]), t));
            }
          }
          for (let j = 2; j + 3 < polygon.length; j += 2) {
            tris.push([polygon[0], polygon[1], ...polygon.slice(j, j + 4)]);
            bandFlags.push(false);
          }
          continue;
        }
        if (cy < y0 || cy > y1) continue;
        tris.push(v.flatMap((q) => [uv.getX(q), uv.getY(q)]));
        bandFlags.push(cy > ul - 0.09 && cy < hip + 0.07);
      }
      n += tris.length;
      paint(m.map, color, tris);
      paint(m.shadeMultiplyTexture, shade, tris);
      if (debugBand) { // coverage-scan mode: the former underwear zone in pure green
        const band = tris.filter((t, i) => bandFlags[i]);
        paint(m.map, '#00ff00', band); paint(m.shadeMultiplyTexture, '#00ff00', band);
      }
    }
  });
  return { y0, y1, triangles: n };
}

export async function loadIdol(url, cfg) {
  const loader = new GLTFLoader();
  loader.register((p) => new VRMLoaderPlugin(p));
  const gltf = await loader.loadAsync(url);
  const vrm = gltf.userData.vrm;
  // morph target names: VRoid stores them per primitive (extras.targetNames), which GLTFLoader ignores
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
  // coverage: stiffen skirt spring bones so spins/leaps/slides don't flip skirts up
  const sbm = vrm.springBoneManager;
  if (sbm) for (const jt of sbm.joints) {
    if (/skirt/i.test(jt.bone.name)) {
      jt.settings.stiffness = Math.max(jt.settings.stiffness * 3, 2.0);
      jt.settings.dragForce = Math.max(jt.settings.dragForce, 0.75);
      jt.settings.gravityPower = Math.max(jt.settings.gravityPower, 0.5);
    }
  }
  vrm.scene.traverse((o) => {
    if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; }
  });
  const sh = cfg.female !== false ? addSafetyShorts(vrm, cfg.shorts?.[0], cfg.shorts?.[1], !!cfg.debugShorts) : null;
  const idol = new Idol(vrm, cfg);
  idol.shorts = sh;
  return idol;
}

const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
export class Idol {
  constructor(vrm, cfg) {
    this.vrm = vrm;
    this.skirtSeat = setupSkirtSeat(vrm); // seated skirt drape (skirtSeat.js); inactive unless a thigh lifts forward
    this.cfg = cfg;
    this.id = cfg.id;
    this.root = new THREE.Group();
    this.root.add(vrm.scene);
    this.h = vrm.humanoid;
    this.b = (n) => this.h.getNormalizedBoneNode(n);
    this.v0 = vrm.meta?.metaVersion === '0';
    this.root.updateMatrixWorld(true);
    // rest data (char-local == root-local since root has identity transform now)
    const wp = (n) => this.b(n).getWorldPosition(V());
    this.rest = {
      hips: this.b('hips').position.clone(),
      hipsW: wp('hips'), head: wp('head'), neck: wp('neck'), chest: wp('upperChest') || wp('chest'),
      shoulderL: wp('leftUpperArm'), shoulderR: wp('rightUpperArm'),
      hipL: wp('leftUpperLeg'), hipR: wp('rightUpperLeg'),
      footL: wp('leftFoot'), footR: wp('rightFoot'),
    };
    // VRM0 normalized rigs face the opposite way inside vrm.scene -> char-local x is mirrored
    this.mirror = this.v0 ? -1 : 1;
    const len = (a, b) => this.b(b).position.length();
    this.armLen = len('leftUpperArm', 'leftLowerArm') + len('leftLowerArm', 'leftHand');
    this.legLen = len('leftUpperLeg', 'leftLowerLeg') + len('leftLowerLeg', 'leftFoot');
    this.ankleH = this.rest.footL.y;
    this.stance = Math.abs(this.rest.hipL.x - this.rest.hipR.x) * 0.5 + 0.02;
    this.blinkR = rng(cfg.seed || 1);
    this.blinks = [];
    let t = 0.5 + this.blinkR() * 2;
    while (t < 400) { this.blinks.push(t); t += 2.2 + this.blinkR() * 3.5; }
    this.lastPose = null;
    this.face = new FaceRig(vrm); // direct morph face rig (v6: eyelid budget, no hard wink)
    // precompute anatomical hinge axes in the rest pose (root still identity here)
    for (const S of ['left', 'right']) {
      this.hingeData(S + 'UpperArm', S + 'LowerArm', new THREE.Vector3(0, 0, 1));
      this.hingeData(S + 'UpperLeg', S + 'LowerLeg', new THREE.Vector3(0, 0, -1));
    }
  }

  // char-local side: +x = character's left. Convert to root-local (root faces +Z).
  // (character faces +Z in root space after rotateVRM0 for both VRM0 and VRM1)

  setBoneEuler(name, e) {
    const n = this.b(name);
    if (!n) return;
    // e in char-convention: x = bend forward, y = turn to char-left, z = tilt to char-right
    const s = this.v0 ? -1 : 1;
    n.rotation.set(e[0] * s, e[1], e[2] * s);
  }

  // Anatomical 2-bone IK: the elbow/knee is a HINGE. The upper bone is oriented so that its rest
  // direction maps to the elbow direction AND its rest hinge axis maps to the current flex plane normal;
  // the lower bone then only rotates about that hinge (no sideways / backward forearm bending).
  hingeData(upperN, lowerN, flexDirWorld) {
    const key = upperN;
    if (this._hinge && this._hinge[key]) return this._hinge[key];
    this._hinge = this._hinge || {};
    const up = this.b(upperN), lo = this.b(lowerN);
    const sceneQinv = this.vrm.scene.getWorldQuaternion(new THREE.Quaternion()).invert();
    const dLoc = lo.position.clone().normalize();
    const fLoc = flexDirWorld.clone().applyQuaternion(sceneQinv); // rest frame == scene frame for normalized bones
    const hLoc = dLoc.clone().cross(fLoc).normalize();
    return (this._hinge[key] = { dLoc, hLoc });
  }
  solve2(upperN, lowerN, endN, target, pole, flexRest, exact = 0) {
    const up = this.b(upperN), lo = this.b(lowerN), en = this.b(endN);
    const hd = this.hingeData(upperN, lowerN, flexRest);
    up.quaternion.identity(); lo.quaternion.identity();
    up.updateMatrixWorld(true);
    const H = up.getWorldPosition(V());
    const a = lo.position.length(), bl = en.position.length();
    const d = target.clone().sub(H);
    const Lmin = Math.sqrt(a * a + bl * bl - 2 * a * bl * Math.cos(Math.PI / 6)); // max 150 deg flexion
    let L = Math.min(Math.max(d.length(), Lmin), (a + bl) * 0.995);
    const dn = d.normalize();
    let pn = pole.clone().sub(dn.clone().multiplyScalar(pole.dot(dn)));
    if (pn.lengthSq() < 1e-8) pn = new THREE.Vector3(0, -1, 0).sub(dn.clone().multiplyScalar(-dn.y));
    pn.normalize();
    const cosA = Math.min(1, Math.max(-1, (a * a + L * L - bl * bl) / (2 * a * L)));
    const sinA = Math.sqrt(1 - cosA * cosA);
    const d1 = dn.clone().multiplyScalar(cosA).add(pn.clone().multiplyScalar(sinA)).normalize(); // upper bone dir
    const K = H.clone().add(d1.clone().multiplyScalar(a));
    const s1 = H.clone().add(dn.clone().multiplyScalar(L)).sub(K).normalize();                  // lower bone dir
    let h1 = d1.clone().cross(s1);
    if (h1.lengthSq() < 1e-6) h1 = d1.clone().cross(pn.clone().negate());
    h1.normalize();
    // world orientation mapping (dLoc,hLoc) -> (d1,h1)
    const b0 = new THREE.Matrix4().makeBasis(hd.dLoc, hd.hLoc, hd.dLoc.clone().cross(hd.hLoc));
    const b1 = new THREE.Matrix4().makeBasis(d1, h1, d1.clone().cross(h1));
    const Qw = new THREE.Quaternion().setFromRotationMatrix(b1).multiply(new THREE.Quaternion().setFromRotationMatrix(b0).invert());
    const parentQ = up.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
    up.quaternion.copy(parentQ.multiply(Qw));
    up.updateMatrixWorld(true);
    const flex = Math.acos(Math.min(1, Math.max(-1, d1.dot(s1))));
    lo.quaternion.setFromAxisAngle(hd.hLoc, flex);
    // the hand is not exactly on the upper arm's rest line (about 5 degrees): contacts need the wrist on its target
    if (exact > 0) lo.quaternion.multiply(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(en.position.clone().normalize(), hd.dLoc), exact));
    lo.updateMatrixWorld(true);
    this.qaFlexMax = Math.max(this.qaFlexMax || 0, flex);
  }

  // Turn the hand to a world orientation the way an arm does it: the roll is shared by the forearm (pronation /
  // supination) and the wrist, and the remaining bend is capped at a comfortable wrist range.
  orientHand(S, worldQ, w) {
    const lo = this.b(S + 'LowerArm'), hand = this.b(S + 'Hand'), ax = hand.position.clone().normalize();
    lo.updateMatrixWorld(true);
    const rel = lo.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(worldQ);
    if (rel.w < 0) rel.set(-rel.x, -rel.y, -rel.z, -rel.w);
    const d = rel.x * ax.x + rel.y * ax.y + rel.z * ax.z;
    let roll = 2 * Math.atan2(d, rel.w); roll = Math.atan2(Math.sin(roll), Math.cos(roll));
    const tw = new THREE.Quaternion().setFromAxisAngle(ax, roll), bend = rel.clone().multiply(tw.clone().invert()); // rel = bend * roll
    let ang = 2 * Math.acos(Math.min(1, Math.abs(bend.w))); if (bend.w < 0) bend.set(-bend.x, -bend.y, -bend.z, -bend.w);
    const lim = 1.05; if (ang > lim) { bend.slerp(new THREE.Quaternion(), 1 - lim / ang); this.qaWristClamp = (this.qaWristClamp || 0) + 1; ang = lim; }
    this.qaWristMax = Math.max(this.qaWristMax || 0, ang * w); this.qaRollMax = Math.max(this.qaRollMax || 0, Math.abs(roll) * w);
    const r = roll * w, share = 0.6;
    lo.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(ax, r * share));
    const b = new THREE.Quaternion().slerp(bend, w), un = new THREE.Quaternion().setFromAxisAngle(ax, -r * share);
    hand.quaternion.copy(un.multiply(b).multiply(new THREE.Quaternion().setFromAxisAngle(ax, r)));
    hand.updateMatrixWorld(true);
  }

  orientEnd(endN, worldQ) {
    const en = this.b(endN);
    const pq = en.parent.getWorldQuaternion(_q).invert();
    en.quaternion.copy(pq.multiply(worldQ));
  }

  // local char-space point (x=char-left, y=up, z=forward) -> world
  toWorld(p) {
    return this.root.localToWorld(V(p[0], p[1], p[2]));
  }
  dirWorld(p) {
    return V(p[0], p[1], p[2]).applyQuaternion(this.root.quaternion).normalize();
  }

  // pose: { root:[x,z], yaw, feet:{L:[x,y,z],R:[x,y,z]} world, hipY, hipRot:[x,y,z], spine, chest, neck, head,
  //         hl, hr (hand targets relative to shoulders, units of armLen), pl, pr (elbow pole dirs),
  //         expr:{...}, look: Vector3|null }
  apply(pose, dt) {
    this.poseSkeleton(pose);
    this.finish(pose, dt);
  }

  // Skeleton only (no expressions, look-at or spring step): the idol-motion validators re-solve a pose several
  // times per frame before finish() steps the springs exactly once. Extra (optional) pose keys:
  //  handWorld {L,R}: world wrist targets (override hl/hr); poleWorld {L,R}: world elbow pole directions;
  //  handAim {L,R}: {fingers, palm (world unit vectors), weight}; twistShare: forearm share of hand roll (0..1).
  poseSkeleton(pose) {
    const r = this.root;
    r.position.set(pose.root[0], pose.rootY || 0, pose.root[1]);
    r.rotation.set(0, pose.yaw, 0);
    r.updateMatrixWorld(true);
    // hips
    const hips = this.b('hips');
    hips.position.copy(this.rest.hips);
    hips.position.y += pose.hipY;
    if (pose.hipShift && (pose.hipShift[0] || pose.hipShift[1])) { // world-space weight shift (feet stay planted via IK)
      r.updateMatrixWorld(true);
      const w = hips.getWorldPosition(new THREE.Vector3()); w.x += pose.hipShift[0]; w.z += pose.hipShift[1];
      hips.position.copy(hips.parent.worldToLocal(w));
    }
    hips.position.x += (pose.hipX || 0) * this.mirror;
    this.setBoneEuler('hips', pose.hipRot);
    this.setBoneEuler('spine', pose.spine);
    this.setBoneEuler('chest', pose.chest);
    if (this.b('upperChest')) this.setBoneEuler('upperChest', [0, 0, 0]);
    this.setBoneEuler('neck', pose.neck);
    this.setBoneEuler('head', pose.head);
    // arms relaxed shoulders
    const lift = (pose.shrug || 0) * 0.35; // optional (quiz module): both shoulders up; 0 for every music video
    this.setBoneEuler('leftShoulder', [0, 0, lift]);
    this.setBoneEuler('rightShoulder', [0, 0, -lift]);
    r.updateMatrixWorld(true);
    if (pose.handsOn) { pose.hand = { ...(pose.hand || {}) }; handsOnMarks(this, pose, handQ); } // opt-in: hands resting on the own body
    // arms IK (targets relative to current shoulder position in char-local axes)
    for (const side of ['L', 'R']) {
      const S = side === 'L' ? 'left' : 'right';
      const sh = this.b(S + 'UpperArm').getWorldPosition(V());
      let rel = side === 'L' ? pose.hl : pose.hr;
      const hw = pose.handWorld && pose.handWorld[side];
      if (hw) rel = hw.clone().sub(sh).applyQuaternion(this.root.quaternion.clone().invert()).divideScalar(this.armLen).toArray();
      // anatomical range: express the hand direction in the torso's (yawed) frame and keep it from
      // going far behind the body or deep across it; backward pointing must come from torso rotation.
      {
        const th = (pose.hipRot[1] || 0) + (pose.spine[1] || 0) + (pose.chest[1] || 0);
        const c = Math.cos(th), sn = Math.sin(th), m = Math.hypot(...rel);
        let xt = rel[0] * c - rel[2] * sn, zt = rel[0] * sn + rel[2] * c;
        const sgn = side === 'L' ? 1 : -1;
        let lim = false;
        const zlim = rel[1] < -0.6 * m ? -0.55 : -0.38; // low hands may sit a little behind the hips
        if (zt < zlim * m) { zt = zlim * m; lim = true; }
        if (xt * sgn < -0.5 * m) { xt = -0.5 * m * sgn; lim = true; }
        if (lim) {
          this.qaArm = (this.qaArm || 0) + 1;
          const nx = xt * c + zt * sn, nz = -xt * sn + zt * c;
          const k = m / Math.max(1e-6, Math.hypot(nx, rel[1], nz));
          rel = [nx * k, rel[1] * k, nz * k];
        }
      }
      const tgt = sh.clone().add(this.dirWorld([rel[0] * this.mirror ** 0, rel[1], rel[2]]).multiplyScalar(Math.hypot(...rel) * this.armLen));
      const goal = pose.hand && pose.hand[side]; // interact.js: world-space wrist target and hand orientation
      if (goal && goal.w > 0) tgt.lerp(goal.p, goal.w);
      // elbow guide vectors follow the torso's yaw (they are authored relative to the torso, not the root)
      const thP = (pose.hipRot[1] || 0) + (pose.spine[1] || 0) + (pose.chest[1] || 0);
      const pv = side === 'L' ? pose.pl : pose.pr;
      const cP = Math.cos(thP), sP = Math.sin(thP);
      const pw = pose.poleWorld && pose.poleWorld[side];
      const pole = pw ? pw.clone().normalize() : this.dirWorld([pv[0] * cP + pv[2] * sP, pv[1], -pv[0] * sP + pv[2] * cP]);
      this.solve2(S + 'UpperArm', S + 'LowerArm', S + 'Hand', tgt, pole, new THREE.Vector3(0, 0, 1), goal ? goal.w : 0);
      {
        const e = this.b(S + 'LowerArm').getWorldPosition(V()).sub(this.b(S + 'UpperArm').getWorldPosition(V())).normalize();
        const chestQ = this.b('chest').getWorldQuaternion(new THREE.Quaternion());
        const fwdC = new THREE.Vector3(0, 0, 1).applyQuaternion(this.root.quaternion);
        const th = (pose.hipRot[1] || 0) + (pose.spine[1] || 0) + (pose.chest[1] || 0);
        fwdC.applyAxisAngle(new THREE.Vector3(0, 1, 0), th);
        const behind = -e.dot(fwdC); // >0 means elbow behind the torso plane
        if (behind > 0.5) this.qaShoulder = (this.qaShoulder || 0) + 1;
      }
      // wrist: slight natural bend
      this.setBoneEuler(S + 'Hand', [0, 0, (side === 'L' ? -1 : 1) * (pose.wrist || 0.1)]);
      if (goal && goal.q && goal.qw > 0) this.orientHand(S, goal.q, goal.qw);
      const aim = pose.handAim && pose.handAim[side];
      if (aim && aim.weight > 1e-3) this.aimHand(side, aim, pose.twistShare ?? 0.8);
      const hl = pose.handLocal && pose.handLocal[side]; // opt-in (quiz): {roll, swing} from handLocalFor, already blended in the arm's own frame
      if (hl) this.applyHandLocal(side, hl);
      this.handShape(S, side === 'L' ? pose.hsL : pose.hsR);
    }
    // legs IK to planted feet
    const yawQ = _q2.setFromEuler(new THREE.Euler(0, pose.yaw, 0));
    const sceneQ = this.vrm.scene.getWorldQuaternion(new THREE.Quaternion());
    for (const side of ['L', 'R']) {
      const S = side === 'L' ? 'left' : 'right';
      const f = pose.feet[side];
      const tgt = V(f[0], f[1] + this.ankleH, f[2]);
      const knee = this.dirWorld([side === 'L' ? 0.08 : -0.08, 0, 1]);
      this.solve2(S + 'UpperLeg', S + 'LowerLeg', S + 'Foot', tgt, knee, new THREE.Vector3(0, 0, -1));
      const fq = sceneQ.clone();
      if (f[3]) fq.premultiply(new THREE.Quaternion().setFromAxisAngle(this.dirWorld([1, 0, 0]), -f[3]));
      if (f[4]) fq.premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), f[4]));
      this.orientEnd(S + 'Foot', fq);
    }
    r.updateMatrixWorld(true);
  }

  // World elbow pole the solver will use for this side (explicit poleWorld, else the authored torso-relative pl/pr).
  poleFor(pose, side) {
    if (pose.poleWorld && pose.poleWorld[side]) return pose.poleWorld[side].clone().normalize();
    const thP = (pose.hipRot[1] || 0) + (pose.spine[1] || 0) + (pose.chest[1] || 0), pv = side === 'L' ? pose.pl : pose.pr;
    const cP = Math.cos(thP), sP = Math.sin(thP);
    return this.dirWorld([pv[0] * cP + pv[2] * sP, pv[1], -pv[0] * sP + pv[2] * cP]);
  }

  // Orient a hand so its rest finger axis maps to aim.fingers and its rest palm normal (-Y in the T-pose) maps to
  // aim.palm, blended by aim.weight; most of the roll is carried by the forearm (pronation/supination) instead of
  // the wrist, which has no twist bone in VRoid rigs (no candy-wrapper wrist).
  aimHand(side, aim, twistShare = 0.8) {
    const S = side === 'L' ? 'left' : 'right';
    const hand = this.b(S + 'Hand'), lo = this.b(S + 'LowerArm');
    if (!this._handRest) this._handRest = {};
    if (!this._handRest[side]) {
      const sceneQ = this.vrm.scene.getWorldQuaternion(new THREE.Quaternion()).premultiply(this.root.quaternion.clone().invert());
      const f0 = this.b(S + 'MiddleProximal').position.clone().normalize().applyQuaternion(sceneQ); // char frame
      this._handRest[side] = { f0, n0: new THREE.Vector3(0, -1, 0), sceneQ, dLoc: this.b(S + 'Hand').position.clone().normalize() }; // forearm axis (lowerArm local == hand local at rest)
    }
    const R = this._handRest[side], rq = this.root.quaternion;
    const f0w = R.f0.clone().applyQuaternion(rq), n0w = R.n0.clone().applyQuaternion(rq);
    const bas = (a, b) => { const x = a.clone().normalize(), z = x.clone().cross(b).normalize(), y = z.clone().cross(x); return new THREE.Matrix4().makeBasis(x, y, z); };
    const M = new THREE.Quaternion().setFromRotationMatrix(bas(aim.fingers, aim.palm).multiply(bas(f0w, n0w).transpose()));
    const target = M.multiply(rq.clone().multiply(R.sceneQ));
    const cur = hand.getWorldQuaternion(new THREE.Quaternion());
    this.orientEnd(S + 'Hand', cur.slerp(target, Math.min(1, aim.weight)));
    // hand the roll about the forearm axis to the forearm bone (local frames: rest axes are the scene axes)
    if (twistShare > 0) {
      const q = hand.quaternion, d = R.dLoc, ra = new THREE.Vector3(q.x, q.y, q.z), p = d.clone().multiplyScalar(ra.dot(d));
      const tw = new THREE.Quaternion(p.x, p.y, p.z, q.w); if (tw.lengthSq() < 1e-12) return; tw.normalize();
      let ang = 2 * Math.atan2(new THREE.Vector3(tw.x, tw.y, tw.z).dot(d), tw.w); if (ang > Math.PI) ang -= 2 * Math.PI;
      const give = new THREE.Quaternion().setFromAxisAngle(d, ang * twistShare);
      lo.quaternion.multiply(give); hand.quaternion.premultiply(give.invert());
      lo.updateMatrixWorld(true);
    }
  }

  // Hand orientation expressed in the forearm frame: roll about the forearm axis (radians, + = supination from the
  // palm-down T-pose) and the remaining wrist bend. Blending these two is continuous and stays anatomical even when
  // the hand's world direction turns by 180 degrees (hanging arm -> hand at the face).
  handLocalFor(side, wrist, pole, aim) {
    const S = side === 'L' ? 'left' : 'right', k = side === 'L' ? -1 : 1;
    this.solve2(S + 'UpperArm', S + 'LowerArm', S + 'Hand', wrist, pole, new THREE.Vector3(0, 0, 1));
    this.aimHand(side, { ...aim, weight: 1 }, 0);
    const d = this._handRest[side].dLoc, q = this.b(S + 'Hand').quaternion.clone();
    let roll = 2 * Math.atan2(q.x * d.x + q.y * d.y + q.z * d.z, q.w) * k;
    const lo = -80 * Math.PI / 180; while (roll < lo) roll += 2 * Math.PI; while (roll >= lo + 2 * Math.PI) roll -= 2 * Math.PI;
    const swing = new THREE.Quaternion().setFromAxisAngle(d, -roll * k).multiply(q); if (swing.w < 0) swing.set(-swing.x, -swing.y, -swing.z, -swing.w);
    return { roll, swing };
  }
  applyHandLocal(side, { roll, swing }, share = 0.8) {
    const S = side === 'L' ? 'left' : 'right', k = side === 'L' ? -1 : 1, d = this._handRest[side].dLoc, T = (a) => new THREE.Quaternion().setFromAxisAngle(d, a * k);
    this.b(S + 'LowerArm').quaternion.multiply(T(roll * share)); this.b(S + 'Hand').quaternion.copy(T(roll * (1 - share)).multiply(swing)); this.b(S + 'LowerArm').updateMatrixWorld(true);
  }

  finish(pose, dt) {
    const swapped = !!this._forceReset; // wardrobe swap: this body was hidden, so its springs and face state are stale
    const jumped = swapped || (this._lastRoot && Math.hypot(pose.root[0] - this._lastRoot[0], pose.root[1] - this._lastRoot[1]) > 0.5);
    this._forceReset = false;
    this._lastRoot = [pose.root[0], pose.root[1]];
    this.jumped = !!jumped;
    // expressions
    const em = this.vrm.expressionManager;
    if (em) {
      for (const k of ['happy', 'relaxed', 'surprised', 'sad', 'angry', 'aa', 'ih', 'ou', 'ee', 'oh', 'blink', 'blinkLeft', 'blinkRight']) em.setValue(k, 0);
      if (!this.face.ok) for (const [k, v] of Object.entries(pose.expr || {})) if (!/^blink[LR]/.test(k)) em.setValue(k, Math.min(1, Math.max(0, v)));
    }
    if (this.vrm.lookAt) {
      if (pose.look) { this.vrm.lookAt.target = pose.look; this.vrm.lookAt.autoUpdate = true; }
      else this.vrm.lookAt.target = null;
    }
    if (jumped && this.vrm.springBoneManager) { this.vrm.scene.updateMatrixWorld(true); this.vrm.springBoneManager.reset(); } // cut/teleport: no skirt whip
    if (this.settle && this.vrm.springBoneManager) { // opt-in: after a cut the hair hangs already (the rest shape would show for a few frames)
      const turn = this._lastYaw === undefined ? 9 : Math.abs(Math.atan2(Math.sin(pose.yaw - this._lastYaw), Math.cos(pose.yaw - this._lastYaw)));
      this._lastYaw = pose.yaw;
      if (jumped || turn > 0.6) { this.vrm.humanoid.update(); this.vrm.scene.updateMatrixWorld(true); this.vrm.springBoneManager.reset(); for (let i = 0; i < 60; i++) this.vrm.springBoneManager.update(1 / 30); }
    }
    this.vrm.update(dt);
    applySkirtSeat(this.skirtSeat);
    this.face.update(pose.expr, swapped ? 1 : dt); // after vrm.update so the presets cannot overwrite the morphs
  }

  // Motion-capture playback (tools/mocap, motionclip.js). Alternative to apply(): sets every humanoid bone from a sampled
  // clip instead of solving a choreography pose. place = { x, z, yaw } puts the clip on the stage. Updates the same Q2 counters.
  applyMotion(m, dt, place = {}) {
    const r = this.root, s = this.v0 ? -1 : 1;
    const jumped = !!this._forceReset || (this._lastHips && Math.hypot(m.hips[0] - this._lastHips[0], m.hips[2] - this._lastHips[2]) > 0.5);
    const swapped = !!this._forceReset;
    this._forceReset = false;
    this._lastHips = m.hips;
    r.position.set(place.x || 0, place.y || 0, place.z || 0);
    r.rotation.set(0, place.yaw || 0, 0);
    for (const [name, q] of Object.entries(m.rot)) {
      const n = this.b(name);
      if (n) n.quaternion.set(q.x * s, q.y, q.z * s, q.w); // VRM0 rigs are turned by 180 deg about y inside vrm.scene
    }
    this.b('hips').position.set(m.hips[0] * s, m.hips[1], m.hips[2] * s);
    r.updateMatrixWorld(true);
    // Q2 counters, measured on the final skeleton
    const fwd = new THREE.Vector3(0, 0, s).applyQuaternion((this.b('upperChest') || this.b('chest')).getWorldQuaternion(new THREE.Quaternion()));
    for (const S of ['left', 'right']) {
      const a = this.b(S + 'UpperArm').getWorldPosition(V()), e = this.b(S + 'LowerArm').getWorldPosition(V()), w = this.b(S + 'Hand').getWorldPosition(V());
      const u = e.clone().sub(a).normalize();
      if (-u.dot(fwd) > 0.5) this.qaShoulder = (this.qaShoulder || 0) + 1;
      this.qaFlexMax = Math.max(this.qaFlexMax || 0, u.angleTo(w.sub(e)));
    }
    const em = this.vrm.expressionManager;
    if (em) for (const k of Object.keys(em.expressionMap || {})) em.setValue(k, 0);
    if (this.vrm.lookAt) this.vrm.lookAt.target = m.look || null;
    if (jumped && this.vrm.springBoneManager) {
      this.vrm.humanoid.update(); this.vrm.scene.updateMatrixWorld(true); this.vrm.springBoneManager.reset();
      if (this.settle) for (let i = 0; i < 60; i++) this.vrm.springBoneManager.update(1 / 30); // hair and coat already hang on the first frame
    }
    this.vrm.update(dt);
    applySkirtSeat(this.skirtSeat);
    this.face.update(m.expr, swapped ? 1 : dt);
  }

  // hs: [thumb, index, middle, ring, little] curl 0..1
  handShape(S, hs) {
    hs = hs || [0.25, 0.25, 0.32, 0.38, 0.45];
    const s = S === 'left' ? 1 : -1, v = this.v0 ? -1 : 1;
    ['Index', 'Middle', 'Ring', 'Little'].forEach((f, i) => {
      const c = hs[i + 1];
      const spread = (i - 1.2) * 0.08 * (1 - c);
      ['Proximal', 'Intermediate', 'Distal'].forEach((seg, j) => {
        const n = this.b(S + f + seg);
        if (n) n.rotation.set(0, j === 0 ? v * spread : 0, v * s * -c * (j === 0 ? 1.2 : 1.35));
      });
    });
    for (const [seg, m] of [['Proximal', 0.6], ['Intermediate', 0.5], ['Distal', 0.6]]) {
      const n = this.b(S + 'Thumb' + seg);
      if (n) n.rotation.set(0, v * s * -hs[0] * m, 0);
    }
  }

  curlFingers(S, amt) {
    const s = S === 'left' ? 1 : -1;
    for (const f of ['Index', 'Middle', 'Ring', 'Little']) {
      const k = f === 'Index' ? 0.7 : f === 'Middle' ? 0.85 : 1;
      for (const seg of ['Proximal', 'Intermediate', 'Distal']) {
        const n = this.b(S + f + seg);
        if (n) n.rotation.set(0, 0, (this.v0 ? -1 : 1) * s * -amt * 1.2 * k);
      }
    }
    const th = this.b(S + 'ThumbProximal');
    if (th) th.rotation.set(0, (this.v0 ? -1 : 1) * s * -amt * 0.5, 0);
  }

  blinkAt(t) {
    for (const b of this.blinks) {
      if (t >= b && t < b + 0.16) return Math.sin(((t - b) / 0.16) * Math.PI);
      if (b > t) break;
    }
    return 0;
  }
}

// ---------------------------------------------------------------------------------------
// Foot plan: plant events derived from choreography segments. Feet stay planted except
// during swings; root follows the feet => no floating / sliding.
// ---------------------------------------------------------------------------------------
export class FootPlan {
  constructor(idol, startPos, yaw) {
    this.idol = idol;
    this.events = []; // {t0,t1,side,from:[x,z],to:[x,z],lift}
    this.yawKeys = [[0, yaw]];
    const st = idol.stance;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    // char-left in world for yaw: (cos, -sin)?? root rotates +Z toward +X with +yaw: forward=(sin,cos), left=(cos,-sin)
    this.cur = {
      L: [startPos[0] + st * c, startPos[1] - st * s],
      R: [startPos[0] - st * c, startPos[1] + st * s],
      yaw, next: 'R', pos: startPos.slice(),
    };
    this.init = { L: this.cur.L.slice(), R: this.cur.R.slice() };
  }
  fwd(yaw) { return [Math.sin(yaw), Math.cos(yaw)]; }
  left(yaw) { return [Math.cos(yaw), -Math.sin(yaw)]; }
  step(t0, dur, side, to, lift = 0.07) {
    // foot yaw: a foot keeps the yaw it was planted with until it steps again (planted feet never spin about the ankle)
    const fromYaw = this.cur['yaw' + side] ?? this.cur.yaw;
    this.events.push({ t0, t1: t0 + dur, side, from: this.cur[side].slice(), to, lift, fromYaw, toYaw: this.cur.yaw });
    this.cur[side] = to; this.cur['yaw' + side] = this.cur.yaw;
  }
  // place feet at stance around a center point, facing yaw, with two quick steps
  settle(t, dur, center, yaw, first = 'L') { // first: the foot on the turning side opens first (no crossed legs)
    const l = this.left(yaw), st = this.idol.stance, other = first === 'L' ? 'R' : 'L';
    const at = (sd) => (sd === 'L' ? [center[0] + l[0] * st, center[1] + l[1] * st] : [center[0] - l[0] * st, center[1] - l[1] * st]);
    this.step(t, dur * 0.5, first, at(first), 0.04);
    this.step(t + dur * 0.5, dur * 0.5, other, at(other), 0.04);
    this.cur.pos = center.slice();
  }
  // teleport/cut at t: steps planned by earlier segments must not continue past it (footAt takes the
  // first event containing t, so an overrunning step would otherwise beat the teleport placement)
  cutAt(t) {
    this.events = this.events.filter((e) => e.t0 < t);
    for (const e of this.events) if (e.t1 > t) e.t1 = Math.max(e.t0 + 1e-4, t);
  }
  setYaw(t, yaw, instant = false) { this.yawKeys.push([t, yaw, instant]); this.cur.yaw = yaw; }

  footAt(side, t) {
    let pos = null, lift = 0, pitch = 0;
    let last = null;
    for (const e of this.events) {
      if (e.side !== side) continue;
      if (t < e.t0) { if (!pos) pos = last ? last.to : e.from; break; }
      if (t <= e.t1) {
        const u = (t - e.t0) / (e.t1 - e.t0), su = smooth(u);
        pos = [lerp(e.from[0], e.to[0], su), lerp(e.from[1], e.to[1], su)];
        lift = Math.sin(u * Math.PI) * e.lift;
        pitch = Math.sin(u * Math.PI) * 0.35;
        return { pos, lift, pitch, swing: u, ev: e, yaw: e.fromYaw + angDiff(e.toYaw, e.fromYaw) * su };
      }
      last = e;
    }
    if (!pos) pos = last ? last.to : this.init[side];
    return { pos, lift: 0, pitch: 0, swing: -1, yaw: last ? last.toYaw : undefined };
  }
  yawAt(t) {
    let y = this.yawKeys[0][1];
    for (let i = 1; i < this.yawKeys.length; i++) {
      const [tk, yk, inst] = this.yawKeys[i];
      const [tp, yp] = this.yawKeys[i - 1];
      if (t >= tk) { y = yk; continue; }
      if (inst) break;
      const span = Math.min(0.6, tk - tp);
      if (t > tk - span) y = lerp(yp, yk, smooth((t - (tk - span)) / span));
      break;
    }
    return y;
  }
}
