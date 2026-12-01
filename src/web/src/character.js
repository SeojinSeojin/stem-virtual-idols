// Idol character: VRM loading, grounded procedural choreography (foot plan + 2-bone IK),
// semantic move library, expressions (blink / singing mouth / mood) and look-at.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { rng } from './nn.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = V(), _v2 = V(), _v3 = V();
const smooth = (x) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export async function loadIdol(url, cfg) {
  const loader = new GLTFLoader();
  loader.register((p) => new VRMLoaderPlugin(p));
  const gltf = await loader.loadAsync(url);
  const vrm = gltf.userData.vrm;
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
  return new Idol(vrm, cfg);
}

export class Idol {
  constructor(vrm, cfg) {
    this.vrm = vrm;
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

  solve2(upperN, lowerN, endN, target, pole) {
    const up = this.b(upperN), lo = this.b(lowerN), en = this.b(endN);
    up.quaternion.identity(); lo.quaternion.identity();
    up.updateMatrixWorld(true);
    const H = up.getWorldPosition(V());
    const a = lo.position.length(), bl = en.position.length();
    const d = _v.copy(target).sub(H);
    let L = d.length();
    L = Math.min(Math.max(L, 0.05), (a + bl) * 0.999);
    const dn = d.normalize().clone();
    const pn = pole.clone().sub(dn.clone().multiplyScalar(pole.dot(dn))).normalize();
    const cosA = (a * a + L * L - bl * bl) / (2 * a * L);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const K = H.clone().add(dn.clone().multiplyScalar(a * cosA)).add(pn.clone().multiplyScalar(a * sinA));
    const F = H.clone().add(dn.clone().multiplyScalar(L));
    const parentQ = up.parent.getWorldQuaternion(_q).invert();
    const thigh = K.clone().sub(H).normalize().applyQuaternion(parentQ);
    up.quaternion.setFromUnitVectors(lo.position.clone().normalize(), thigh);
    up.updateMatrixWorld(true);
    const upQ = up.getWorldQuaternion(_q2).invert();
    const shin = F.clone().sub(K).normalize().applyQuaternion(upQ);
    lo.quaternion.setFromUnitVectors(en.position.clone().normalize(), shin);
    lo.updateMatrixWorld(true);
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
    const r = this.root;
    r.position.set(pose.root[0], pose.rootY || 0, pose.root[1]);
    r.rotation.set(0, pose.yaw, 0);
    r.updateMatrixWorld(true);
    // hips
    const hips = this.b('hips');
    hips.position.copy(this.rest.hips);
    hips.position.y += pose.hipY;
    hips.position.x += (pose.hipX || 0) * this.mirror;
    this.setBoneEuler('hips', pose.hipRot);
    this.setBoneEuler('spine', pose.spine);
    this.setBoneEuler('chest', pose.chest);
    if (this.b('upperChest')) this.setBoneEuler('upperChest', [0, 0, 0]);
    this.setBoneEuler('neck', pose.neck);
    this.setBoneEuler('head', pose.head);
    // arms relaxed shoulders
    this.setBoneEuler('leftShoulder', [0, 0, 0]);
    this.setBoneEuler('rightShoulder', [0, 0, 0]);
    r.updateMatrixWorld(true);
    // arms IK (targets relative to current shoulder position in char-local axes)
    for (const side of ['L', 'R']) {
      const S = side === 'L' ? 'left' : 'right';
      const sh = this.b(S + 'UpperArm').getWorldPosition(V());
      let rel = side === 'L' ? pose.hl : pose.hr;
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
      const pole = this.dirWorld(side === 'L' ? pose.pl : pose.pr);
      this.solve2(S + 'UpperArm', S + 'LowerArm', S + 'Hand', tgt, pole);
      // wrist: slight natural bend
      this.setBoneEuler(S + 'Hand', [0, 0, (side === 'L' ? -1 : 1) * (pose.wrist || 0.1)]);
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
      this.solve2(S + 'UpperLeg', S + 'LowerLeg', S + 'Foot', tgt, knee);
      const fq = sceneQ.clone();
      if (f[3]) fq.premultiply(new THREE.Quaternion().setFromAxisAngle(this.dirWorld([1, 0, 0]), -f[3]));
      if (f[4]) fq.premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), f[4]));
      this.orientEnd(S + 'Foot', fq);
    }
    // expressions
    const em = this.vrm.expressionManager;
    if (em) {
      for (const k of ['happy', 'relaxed', 'surprised', 'sad', 'angry', 'aa', 'ih', 'ou', 'ee', 'oh', 'blink', 'blinkLeft', 'blinkRight']) em.setValue(k, 0);
      for (const [k, v] of Object.entries(pose.expr || {})) em.setValue(k, Math.min(1, Math.max(0, v)));
    }
    if (this.vrm.lookAt) {
      if (pose.look) { this.vrm.lookAt.target = pose.look; this.vrm.lookAt.autoUpdate = true; }
      else this.vrm.lookAt.target = null;
    }
    this.vrm.update(dt);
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
    this.events.push({ t0, t1: t0 + dur, side, from: this.cur[side].slice(), to, lift });
    this.cur[side] = to;
  }
  // place feet at stance around a center point, facing yaw, with two quick steps
  settle(t, dur, center, yaw) {
    const l = this.left(yaw), st = this.idol.stance;
    this.step(t, dur * 0.5, 'L', [center[0] + l[0] * st, center[1] + l[1] * st], 0.04);
    this.step(t + dur * 0.5, dur * 0.5, 'R', [center[0] - l[0] * st, center[1] - l[1] * st], 0.04);
    this.cur.pos = center.slice();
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
        return { pos, lift, pitch, swing: u };
      }
      last = e;
    }
    if (!pos) pos = last ? last.to : this.init[side];
    return { pos, lift: 0, pitch: 0, swing: -1 };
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
