// Performer: turns a member's reaction timeline into a pose for the shared Idol rig. Everything is a deterministic
// function of time (no state), so any frame range renders identically on its own.
//
// Layers, in the order the eye reads them: gaze (saccade) -> face -> head -> torso -> hands. Each layer blends from the
// previous clip with its own delay and length, so a reaction starts in the eyes and arrives in the hands.
import * as THREE from 'three';
import { rng } from '../nn.js';
import { eyes, lookObj } from '../motion/contact.js';
import { collectVertices } from '../motion/proxies.js';
import { calibrateSoles } from '../motion/ground.js';
import { PRESETS, SHAPE, HANDS, ramp } from './presets.js';
import { PERSONA, faceFor } from './persona.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2, DEG = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const Z3 = [0, 0, 0];

// ---------------- body landmarks, measured on each model ----------------
// Offsets are in the character frame, relative to the bone that carries them.
export function calibrateLandmarks(idol) {
  const { byBone } = collectVertices(idol);
  const at = (n) => idol.b(n).getWorldPosition(V());
  const head = at('head'), eye = at('leftEye').add(at('rightEye')).multiplyScalar(0.5);
  const face = (byBone.get('head') || []).filter((p) => p.skin && p.z > head.z + 0.01);
  const near = (pts, x, y, rx, ry) => pts.filter((p) => Math.abs(p.x - x) < rx && Math.abs(p.y - y) < ry);
  const front = (pts, x, y, rx = 0.012, ry = 0.012) => near(pts, x, y, rx, ry).reduce((m, p) => Math.max(m, p.z), -Infinity);
  let chinY = Infinity; for (const p of face) if (Math.abs(p.x) < 0.012 && p.z > eye.z - 0.03 && p.y < eye.y) chinY = Math.min(chinY, p.y);
  const H = eye.y - chinY; // eye-to-chin height scales every face landmark
  const F = (x, y) => { let r = 0.012, z = front(face, x, y); while (!Number.isFinite(z) && r < 0.05) { r += 0.006; z = front(face, x, y, r, r); } return V(x, y, z); };
  const torso = ['hips', 'spine', 'chest', 'upperChest'].flatMap((b) => byBone.get(b) || []);
  const T = (y) => V(0, y, front(torso, 0, y, 0.07, 0.03));
  const chest = at('chest'), spine = at('spine'), neck = at('neck');
  const rel = (p, o) => p.clone().sub(o);
  // mirrored landmarks are measured on the +x side and flipped per hand
  idol.marks = {
    eyeToChin: H, eyeY: eye.y,
    chin: { bone: 'head', p: rel(F(0, chinY + 0.006), head) },
    cheek: { bone: 'head', p: rel(F(0.034 * (H / 0.075) ** 0.5, chinY + 0.42 * H), head), sided: true },
    temple: { bone: 'head', p: rel(F(0.056, eye.y + 0.2 * H), head), sided: true },
    sternum: { bone: 'chest', p: rel(T(lerp(chest.y, neck.y, 0.45)), chest) },
    waist: { bone: 'spine', p: rel(T(lerp(spine.y, chest.y, 0.55)), spine) },
  };
  for (const [k, m] of Object.entries(idol.marks)) if (m.p && !Number.isFinite(m.p.length())) throw new Error(`quiz: landmark ${k} not found on ${idol.id}`);
  if (!idol.soles) calibrateSoles(idol);
  idol.soleLift = -((idol.soles.L?.minY ?? 0) + (idol.soles.R?.minY ?? 0)) / 2; // put the shoe soles, not the model origin, on the floor
  idol.marks.eyeY += idol.soleLift;
  idol.sceneBaseInv = idol.root.quaternion.clone().invert().multiply(idol.vrm.scene.getWorldQuaternion(new THREE.Quaternion())).invert();
  return idol.marks;
}

export class Performer {
  // clips: [{t0, r, variant, k, dur}], already compiled (compile.js); stage: {side: -1 screen left | 1 screen right | 0 alone}
  constructor(idol, member, clips, stage) {
    this.idol = idol; this.member = member; this.stage = stage;
    this.P = PERSONA[member]; this.clips = clips;
    this.lead = stage.lead || (stage.side > 0 ? 'L' : 'R'); // the gesturing hand is the one away from the partner
    this.s = this.lead === 'L' ? 1 : -1;
    const R = rng(stage.seed);
    this.ph = [R(), R(), R(), R(), R()].map((x) => x * TAU);
    this.buildGaze(); this.buildBlinks(rng(stage.seed + 101)); this.buildSaccades(rng(stage.seed + 202));
    if (!idol.marks) calibrateLandmarks(idol); // measured once, in the rest pose
  }
  variant(c) { return PRESETS[c.r].variants[c.variant]; }
  local(c, t) { const lt = Math.max(0, t - c.t0) * this.P.body.tempo; return { t: lt, d: c.dur * this.P.body.tempo }; }
  clipIndex(t) { let i = 0; for (let k = 0; k < this.clips.length; k++) if (this.clips[k].t0 <= t + 1e-6) i = k; return i; }

  // ---------------- gaze ----------------
  buildGaze() {
    const keys = [];
    this.clips.forEach((c, i) => {
      const end = this.clips[i + 1]?.t0 ?? Infinity, g = c.gaze || this.variant(c)(this.local(c, c.t0)).gaze;
      for (const [lt, target] of typeof g === 'string' ? [[0, g]] : g) {
        const t = c.t0 + lt / this.P.body.tempo;
        if (t < end - 0.25 || lt === 0) { if (keys.length && keys[keys.length - 1].target === target) continue; keys.push({ t, target }); }
      }
    });
    this.gaze = keys;
  }
  buildBlinks(R) {
    const shifts = this.gaze.slice(1).map((g) => g.t + 0.02), out = [];
    let t = 0.7 + R() * 1.5; const end = this.clips[this.clips.length - 1].t0 + 60;
    while (t < end) { out.push(t); if (R() < 0.13) out.push(t + 0.32); t += this.P.body.blink * (0.55 + 0.9 * R()); }
    for (const s of shifts) if (R() < 0.6) out.push(s); // people blink through a large gaze shift
    out.sort((a, b) => a - b);
    this.blinks = out.filter((b, i) => i === 0 || b - out[i - 1] > 0.28);
  }
  buildSaccades(R) { this.sacc = []; let t = 0; while (t < this.clips[this.clips.length - 1].t0 + 60) { this.sacc.push([t, (R() - 0.5) * 2, (R() - 0.5) * 2]); t += 0.7 + R() * 1.7; } }
  blink(t) {
    for (const b of this.blinks) {
      if (b > t) break;
      const u = t - b; if (u < 0.26) return u < 0.07 ? ramp(u, 0, 0.07) : 1 - ramp(u, 0.11, 0.26);
    }
    return 0;
  }
  // target -> [yaw to character left, pitch down] in degrees, seen from this member
  aim(target, ctx) {
    const in_ = -this.stage.side || 1; // +1 when the partner/question centre is to the character's left
    const pt = (p) => { const d = p.clone().sub(ctx.eye).applyQuaternion(ctx.rootInv); return [Math.atan2(d.x, d.z) / DEG, -Math.atan2(d.y, Math.hypot(d.x, d.z)) / DEG]; };
    switch (target) {
      case 'camera': return pt(ctx.camera);
      case 'partner': return ctx.partnerEye ? pt(ctx.partnerEye) : [in_ * 46, 2];
      case 'question': case 'answer': return this.stage.side ? [in_ * 9, -25] : [3, -25]; // the board floats above, toward the middle
      case 'up': return [-in_ * 13, -27];
      case 'down': return [in_ * 5, 19];
      case 'aside': return [-in_ * 24, 5];
      default: throw new Error(`quiz: unknown gaze target "${target}"`);
    }
  }
  // overlapping turns add up, so a new target never restarts a turn that is still in progress
  gazeAt(t, ctx, len, lag) {
    let prev = this.aim(this.gaze[0].target, ctx), out = prev.slice();
    for (let i = 1; i < this.gaze.length; i++) {
      const g = this.gaze[i], u = ramp(t, g.t + lag, g.t + lag + len); if (u <= 0) break;
      const a = this.aim(g.target, ctx); out = out.map((x, k) => x + u * (a[k] - prev[k])); prev = a;
    }
    return out;
  }

  // ---------------- clip evaluation ----------------
  evalClip(c, t) {
    const B = this.P.body, L = this.local(c, t), v = this.variant(c)(L), k = c.k, s = this.s;
    const rot = (r, g) => [(r?.[0] || 0) * g, s * (r?.[1] || 0) * g, -s * (r?.[2] || 0) * g];
    const body = B.amp * k, hd = B.headAmp * k;
    const hand = (h) => {
      if (!h) return HANDS.rest;
      return h.rel ? { ...h, rel: mix(HANDS.rest.rel, h.rel, clamp(0.55 + 0.45 * k * B.handAmp, 0, 1.06)) } : h;
    };
    const f = v.face, chan = (n) => faceFor(this.member, n);
    let face;
    if (Array.isArray(f)) {
      let i = 0; f.forEach(([ft], j) => { if (ft <= L.t) i = j; });
      face = chan(f[i][1]);
      if (i > 0) { const u = ramp(L.t, f[i][0], f[i][0] + 0.3); if (u < 1) face = mixFace(chan(f[i - 1][1]), face, u); }
    } else face = chan(f);
    const fk = 0.55 + 0.45 * Math.min(1.25, k);
    face = Object.fromEntries(Object.entries(face).map(([n, x]) => [n, clamp(x * fk)]));
    return { spine: rot(v.spine, body), chest: rot(v.chest, body), head: rot(v.head, hd), hipX: s * (v.hipX || 0) * body, hipY: (v.hipY || 0) * body,
      shrug: (v.shrug || 0) * body, shut: v.shut || 0, scan: v.scan || 0, face, A: hand(v.A), B: hand(v.B) };
  }

  // world wrist target + aim for one hand description, using the torso/head already posed this frame
  resolveHand(h, side, pose) {
    const idol = this.idol, S = side === 'L' ? 'left' : 'right', sg = side === 'L' ? 1 : -1;
    const vec = (v) => V(v[0] * sg, v[1], v[2]);
    const bone = h.at ? idol.marks[h.at].bone : 'chest';
    const Q = idol.b(bone).getWorldQuaternion(new THREE.Quaternion()).multiply(idol.sceneBaseInv);
    // aims follow the carrying bone; free gestures follow the chest
    const fingers = h.fingers ? vec(h.fingers).normalize().applyQuaternion(Q) : null, palm = h.palm ? vec(h.palm).normalize().applyQuaternion(Q) : null;
    let wrist;
    if (h.at) {
      const m = idol.marks[h.at], p = m.p.clone(); if (m.sided) p.x *= sg;
      const target = idol.b(m.bone).getWorldPosition(V()).add(p.add(vec(h.off)).applyQuaternion(Q));
      // place the named hand landmark (finger tip, knuckle, palm) on the target: measure it on the aimed, curled hand
      idol.handShape(S, h.shape); idol.aimHand(side, { fingers, palm, weight: 1 }, 0);
      idol.b(S + 'Hand').updateMatrixWorld(true);
      const wp = (n) => idol.b(n).getWorldPosition(V()), w = wp(S + 'Hand');
      let c;
      if (h.contact === 'indexTip') { const d = wp(S + 'IndexDistal'); c = d.clone().add(d.clone().sub(wp(S + 'IndexIntermediate')).multiplyScalar(0.85)); }
      else if (h.contact === 'indexKnuckle') c = wp(S + 'IndexIntermediate');
      else if (h.contact === 'middleKnuckle') c = wp(S + 'MiddleProximal').lerp(wp(S + 'MiddleIntermediate'), 0.5);
      else if (h.contact === 'fingers') c = wp(S + 'MiddleIntermediate').addScaledVector(palm, 0.008);
      else c = w.clone().lerp(wp(S + 'MiddleProximal'), 0.62).addScaledVector(palm, 0.012);
      wrist = target.sub(c.sub(w));
    } else {
      const rel = this.stage.side && h.rel[0] > 0.05 && h.rel[1] > -0.8 ? [h.rel[0] - (this.stage.tuck ?? 0.1), h.rel[1], h.rel[2]] : h.rel; // two-shots: keep the outer hand in frame
      wrist = idol.b(S + 'UpperArm').getWorldPosition(V()).add(vec(rel).multiplyScalar(idol.armLen).applyQuaternion(idol.root.quaternion));
    }
    return { wrist, fingers, palm, pole: idol.dirWorld([h.pole[0] * sg, h.pole[1], h.pole[2]]), shape: h.shape };
  }

  pose(t, ctx) {
    const idol = this.idol, B = this.P.body, i = this.clipIndex(t), c = this.clips[i], p = i > 0 ? this.clips[i - 1] : null;
    const cur = this.evalClip(c, t), prev = p ? this.evalClip(p, t) : cur;
    const lt = p ? t - c.t0 : 99, sp = 1 / B.tempo;
    const uf = ramp(lt, 0, 0.3), uh = ramp(lt, 0.04, 0.04 + 0.46 * sp), ub = ramp(lt, 0.07, 0.07 + 0.6 * sp), ua = ramp(lt, 0.1, 0.1 + 0.68 * sp);
    const m3 = (k, u) => mix(prev[k], cur[k], u), m1 = (k, u) => lerp(prev[k], cur[k], u);
    // idle life: breathing in chest and shoulders, slow weight drift; frequencies are unrelated so nothing loops visibly
    const br = Math.sin((t / B.breath) * TAU + this.ph[0]), sw = B.sway;
    const n = (f1, f2, a) => 0.62 * Math.sin(t * f1 + this.ph[a]) + 0.38 * Math.sin(t * f2 + this.ph[(a + 2) % 5]);
    const post = B.posture, s = this.s, po = (k) => { const v = post[k] || Z3; return [v[0], s * v[1], -s * v[2]]; };
    // gaze: eyes jump, the head follows later and carries only part of the turn
    const gh = this.gazeAt(t, ctx, 0.5 * sp, 0.06), hy = clamp(gh[0] * B.headShare, -46, 46) * DEG, hp = clamp(gh[1] * B.headShare, -24, 7) * DEG;
    const sum = (...a) => [0, 1, 2].map((j) => a.reduce((q, v) => q + v[j], 0));
    const spine = sum(m3('spine', ub), po('spine'), [0.006 * br, hy * 0.08, 0.011 * sw * n(0.71, 1.13, 1)]);
    const chest = sum(m3('chest', ub), po('chest'), [-0.013 * br, hy * 0.14, 0.006 * sw * n(0.63, 1.31, 2)]);
    const head = sum(m3('head', uh), po('head'), [0.011 * br + 0.012 * sw * n(0.83, 1.57, 3), 0.018 * sw * n(0.57, 1.21, 4), 0.014 * sw * n(0.49, 1.07, 0)]);
    const st = idol.stance, [x, z] = this.stage.pos, yaw = this.stage.yaw, cy = Math.cos(yaw), sy = Math.sin(yaw);
    const y0 = idol.soleLift + (this.stage.lift || 0), feet = { L: [x + st * cy, y0, z - st * sy, 0, 0], R: [x - st * cy, y0, z + st * sy, 0, 0] };
    const pose = {
      root: [x, z], rootY: y0, yaw, feet, low: { root: [x, z], rootY: y0, yaw, hipX: 0, drop: 0, swingL: -1, swingR: -1, feet },
      hipY: -0.02 + m1('hipY', ub), hipX: m1('hipX', ub) + 0.007 * sw * n(0.52, 0.97, 1), hipRot: [0, 0, 0], spine, chest,
      neck: [hp * 0.36 + head[0] * 0.35, hy * 0.3 + head[1] * 0.35, head[2] * 0.35], head: [hp * 0.64 + head[0] * 0.65, hy * 0.48 + head[1] * 0.65, head[2] * 0.65],
      hl: [0.15, -0.93, 0.1], hr: [-0.15, -0.93, 0.1], pl: [0.6, -0.3, -0.7], pr: [-0.6, -0.3, -0.7], hsL: SHAPE.relax, hsR: SHAPE.relax, wrist: 0.1,
      shrug: m1('shrug', ub) + 0.035 * br, expr: mixFace(prev.face, cur.face, uf),
    };
    // face extras: blink, eyes deliberately closed, small talking mouth while this member has a line
    const shut = m1('shut', uf);
    pose.expr.blink = Math.max(this.blink(t), shut);
    const talk = ctx.talk(this.member, t);
    if (talk > 0) {
      const a = Math.max(0, Math.sin(t * 15.1 + this.ph[1]) * 0.6 + Math.sin(t * 9.7 + this.ph[2]) * 0.5), v = ['aa', 'ih', 'oh', 'ee'][Math.floor(t * 5.3 + this.ph[3]) % 4];
      pose.expr[v] = 0.42 * a * talk * B.talk;
    }
    // hands: solve torso and head first, then place each hand on its landmark
    idol.poseSkeleton(pose);
    pose.handWorld = {}; pose.handLocal = {}; pose.poleWorld = {};
    for (const side of ['L', 'R']) {
      const role = side === this.lead ? 'A' : 'B', b = this.resolveHand(cur[role], side, pose), loc = (h) => idol.handLocalFor(side, h.wrist, h.pole, h);
      let o = b, hl = loc(b);
      if (ua < 1) {
        const a = this.resolveHand(prev[role], side, pose), sh = idol.b((side === 'L' ? 'left' : 'right') + 'UpperArm').getWorldPosition(V());
        // travel on an arc in front of the body: interpolate direction and reach about the shoulder
        const da = a.wrist.clone().sub(sh), db = b.wrist.clone().sub(sh), la = da.length(), lb = db.length();
        const q = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(da.normalize(), db.clone().normalize()), ua);
        const moved = a.wrist.distanceTo(b.wrist), bulge = Math.min(0.06, moved * 0.22) * Math.sin(Math.PI * ua);
        const wrist = sh.clone().addScaledVector(da.applyQuaternion(q), lerp(la, lb, ua)).add(idol.dirWorld([side === 'L' ? 0.75 : -0.75, 0, 1]).multiplyScalar(bulge)) /* out and forward: hands never cross on the way */;
        const al = loc(a); hl = { roll: lerp(al.roll, hl.roll, ua), swing: al.swing.slerp(hl.swing, ua) };
        o = { wrist, pole: slerpDir(a.pole, b.pole, ua), shape: mix(a.shape, b.shape, ua) };
      }
      pose.handWorld[side] = o.wrist; pose.poleWorld[side] = o.pole; pose[side === 'L' ? 'hsL' : 'hsR'] = o.shape;
      pose.handLocal[side] = hl;
    }
    pose._scan = m1('scan', uh);
    return pose;
  }

  // called by the motion system once the final skeleton is known, before the eyes are solved
  setEyes(pose, t, ctx) {
    const idol = this.idol, e = eyes(idol), c2 = { ...ctx, eye: e };
    let [y, p] = this.gazeAt(t, c2, 0.09, 0);
    let k = 0; for (let j = 0; j < this.sacc.length; j++) if (this.sacc[j][0] <= t) k = j;
    const u = ramp(t, this.sacc[k][0], this.sacc[k][0] + 0.06), a = this.sacc[Math.max(0, k - 1)], b = this.sacc[k];
    y += lerp(a[1], b[1], u) * (1.6 + 5 * pose._scan); p += lerp(a[2], b[2], u) * (1.1 + 1.2 * pose._scan);
    const d = V(Math.sin(y * DEG) * Math.cos(p * DEG), -Math.sin(p * DEG), Math.cos(y * DEG) * Math.cos(p * DEG)).applyQuaternion(idol.root.quaternion);
    const o = lookObj(idol); o.position.copy(e).addScaledVector(d, 1.6); o.updateMatrixWorld(); pose.look = o;
  }
}

function mixFace(a, b, u) { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = lerp(a[k] || 0, b[k] || 0, u); return o; }
function slerpDir(a, b, u) { return a.clone().applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize()), u)); }
