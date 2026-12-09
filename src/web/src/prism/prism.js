import * as THREE from 'three';
import { loadIdol } from '../character.js';
import { blocking, ease, poseFor, radians, walkDistance } from './acting.js';
import { buildSets } from './sets.js';

const mix = THREE.MathUtils.lerp;
const accents = { seol: '#cbe0ff', bomi: '#ffd9ea', haeon: '#deeafa', yul: '#ffe3b3' };

export class Prism {
  constructor(state, timeline) {
    this.state = state;
    this.timeline = timeline;
    this.sets = buildSets(state.scene, state.W, state.H);
    this.gazes = new Map();
  }

  async load() {
    const s = this.state;
    s.wardrobe = {};
    s.idols = {};
    for (const [index, [id, outfits]] of Object.entries(this.timeline.wardrobe).entries()) {
      s.wardrobe[id] = {};
      for (const outfit of new Set(Object.values(outfits))) {
        const idol = await loadIdol(`/assets/generated/prism/${id}/outfits/${outfit}.vrm`, {
          id, seed: 13 + index * 19, female: ['seol', 'bomi'].includes(id), debugShorts: !!s.cfg.debugShorts, resetSpringsInPose: true,
        });
        idol.character = id;
        idol.outfit = outfit;
        s.wardrobe[id][outfit] = idol;
        s.scene.add(idol.root);
        idol.root.visible = false;
      }
      this.gazes.set(id, new THREE.Object3D());
    }
  }

  update(time, dt) {
    const s = this.state;
    const { timeline } = this;
    const frame = Math.min(timeline.frames - 1, Math.floor(time * timeline.fps + 1e-6));
    const shot = timeline.shots.find(({ start, end }) => start <= frame && frame < end);
    const u = THREE.MathUtils.clamp((time * timeline.fps - shot.start) / (shot.end - shot.start), 0, 1);
    const vertical = s.layout === 'portrait';
    const marks = blocking(shot, vertical);
    const changed = this.shot !== shot;
    if (changed) {
      for (const idol of Object.values(s.idols)) idol.root.visible = false;
      s.idols = {};
      const night = ['midnight', 'prism'].includes(shot.set);
      shot.cast.forEach((id) => {
        const outfit = timeline.wardrobe[id][shot.wardrobe ?? (night ? 'night' : 'day')];
        const idol = s.wardrobe[id][outfit];
        idol.root.visible = true;
        idol._forceReset = true;
        s.idols[id] = idol;
      });
    }
    this.shot = shot;
    this.u = u;
    this.sets.select(shot);
    const cameraPos = this.placeCamera(shot, marks, vertical, u, time);
    shot.cast.forEach((id, index) => {
      const idol = s.idols[id];
      const gaze = this.gazes.get(id);
      const mark = marks[index];
      const partnerIndex = index % 2 === 0 ? index + 1 : index - 1;
      const partner = marks[partnerIndex];
      const looksAtPartner = partner && ['nearShoulder', 'chinSupport', 'embrace', 'sofa', 'shoulder', 'groupSofa', 'hero'].includes(shot.action);
      gaze.position.copy(cameraPos);
      if (looksAtPartner) {
        const partnerIdol = s.idols[shot.cast[partnerIndex]];
        const partnerHeight = partner.seated ? 0.47 - partnerIdol.rest.hips.y : 0;
        const face = new THREE.Vector3(partner.x, partnerIdol.rest.head.y + partnerHeight + 0.075, partner.z + 0.06);
        const strength = shot.action === 'hero' ? Math.sin(Math.PI * u) * 0.93 :
          ['chinSupport', 'embrace'].includes(shot.action) ? 1 : 0.94;
        gaze.position.lerp(face, strength);
      }
      if (shot.framing === 'mirror' || shot.action === 'mirrorPair') {
        gaze.position.set(mark.x, idol.rest.head.y + 0.07, -0.9);
      }
      if (shot.action === 'backToBack') {
        const direction = index === 0 ? -1 : 1;
        gaze.position.set(mark.x + direction * 2.7, idol.rest.head.y + 0.54 - idol.rest.hips.y,
          mark.z + (index === 0 ? 0.42 : -0.33));
      }
      gaze.updateMatrixWorld();
      const previous = idol.qaShoulder || 0;
      const previousClamp = idol.qaArm || 0;
      const pose = poseFor(idol, mark, shot, index, time, u, gaze);
      if (shot.action === 'skyRecline') {
        // Pose and step the VRM in its upright rig space, then stage it along the studio floor.
        if (shot.id === 'P23') {
          const direction = index === 0 ? 1 : -1;
          const turn = ease(u * 1.3);
          gaze.position.set(mark.x + direction * mix(0.14, 0.52, turn),
            idol.rest.head.y + mix(0.20, 0.07, turn), mix(1.6, 0.27, turn));
        } else {
          gaze.position.set(mark.x + (id === 'seol' ? 0.22 : -0.24), idol.rest.head.y + 0.30, 3);
        }
        gaze.updateMatrixWorld();
      }
      if (shot.action === 'chinSupport' && id === 'yul') {
        const headBone = s.idols.haeon.b('head');
        const chin = headBone.getWorldPosition(new THREE.Vector3()).add(
          new THREE.Vector3(0, -0.127, -0.051).applyQuaternion(headBone.getWorldQuaternion(new THREE.Quaternion())));
        const reach = new THREE.Vector3(-0.8, -0.50, 0.24).normalize();
        const wrist = chin.addScaledVector(reach, mix(0.095, 0.084, ease(u * 2)));
        wrist.z += 0.025;
        pose.handContact = { side: 'L', wrist, fingers: reach.negate() };
      }
      if (shot.action === 'embrace') {
        const side = id === 'seol' ? 'L' : 'R';
        const sign = side === 'L' ? 1 : -1;
        const other = marks[1 - index];
        const otherIdol = s.idols[shot.cast[1 - index]];
        const turn = radians(other.yaw);
        // Place the wrist around the partner's side while the elbow stays behind their silhouette.
        const wrist = new THREE.Vector3(sign * 0.08, otherIdol.rest.hips.y + (index === 0 ? 0.08 : 0.15), -0.13)
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), turn).add(new THREE.Vector3(other.x, -0.044, other.z));
        wrist.x += (index === 0 ? -1 : 1) * 0.016 * ease(u);
        pose.handContact = { side, wrist, fingers: new THREE.Vector3(sign * 0.82, -0.52, 0.12).normalize(),
          palm: new THREE.Vector3(0, 0, 1) };
      }
      idol.apply(pose, dt);
      if (shot.action === 'skyRecline') {
        idol.root.rotation.x = -Math.PI / 2;
        idol.root.position.y = id === 'yul' ? 0.128 : id === 'seol' ? 0.16 : 0.155;
        idol.root.position.z = idol.rest.head.y - 0.12;
        idol.root.updateMatrixWorld(true);
      }
      if ((idol.qaArm || 0) > previousClamp) {
        const counts = (s.qa.armLimitedByMove ||= {});
        counts[shot.action] = (counts[shot.action] || 0) + idol.qaArm - previousClamp;
      }
      if ((idol.qaShoulder || 0) > previous) {
        (s.qa.shoulderTimes ||= []).push([+time.toFixed(3), id, shot.action]);
      }
    });
    if (shot.centerEyes && !s.cfg.camOverride) {
      const idol = s.idols[shot.cast[0]];
      const left = idol.b('leftEye');
      const right = idol.b('rightEye');
      if (left && right) {
        const center = left.getWorldPosition(new THREE.Vector3()).lerp(right.getWorldPosition(new THREE.Vector3()), 0.5);
        center.add(new THREE.Vector3(-0.012, -0.013, 0));
        s.camera.lookAt(center);
      }
    }
    this.sets.floorShadows(shot.cast.map((id, i) => ({
      ...marks[i],
      x: s.idols[id].root.position.x,
      z: shot.action === 'skyRecline' ? 0.25 : s.idols[id].root.position.z,
      reclining: shot.action === 'skyRecline',
    })));
    s.bloom.strength = shot.set === 'crystal' ? 0.12 : 0.21;
    s.bloom.threshold = 0.98;
  }

  placeCamera(shot, marks, vertical, u, time) {
    const s = this.state;
    const cam = { ...shot[vertical ? 'vertical' : 'landscape'], ...s.cfg.camOverride };
    s.camera.up.set(0, 1, 0);
    if (shot.action === 'skyRecline') {
      s.camera.up.set(0, 0, -1);
      s.camera.fov = cam.fov;
      s.camera.updateProjectionMatrix();
      const pitch = radians(cam.elevation);
      const yaw = radians(cam.azimuth);
      const distance = cam.distance * mix(1, cam.endScale ?? 0.96, ease(u));
      const centerDepth = shot.cast.length === 1 ? -0.15 : shot.id === 'P22' ? -0.13 : -0.20;
      const focus = new THREE.Vector3(0, 0.16, centerDepth + (vertical ? 0.07 : 0));
      const position = focus.clone().add(new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(distance));
      s.camera.position.copy(position);
      s.camera.lookAt(focus);
      return position;
    }
    const heights = shot.cast.map((id, i) => {
      const idol = s.idols[id];
      return idol.rest.head.y + (marks[i].seated ? 0.47 - idol.rest.hips.y : -0.043);
    });
    const center = marks.reduce((acc, mark) => acc.add(new THREE.Vector3(mark.x, 0, mark.z)),
      new THREE.Vector3()).multiplyScalar(1 / marks.length);
    const face = heights.reduce((a, b) => a + b, 0) / heights.length;
    const targetHeight = {
      eyes: face + 0.091, face: face + 0.052, bust: face - 0.13,
      full: 0.90, mirror: face - 0.08, seat: face - 0.17,
      pair: face - 0.12, pairFace: face + 0.075, pairFull: 0.87,
      group: face - 0.16, groupFull: 0.86, hero: face - (vertical ? 0.06 : 0.13),
    };
    center.y = targetHeight[shot.framing] + (cam.heightOffset ?? 0);
    if (shot.action === 'runway') center.z += walkDistance(time - shot.start / 30 + 0.05 * (marks.length - 1));
    if (shot.framing === 'mirror' || shot.action === 'mirrorPair') {
      center.x = shot.cast.length === 1 ? -0.15 : -0.03;
      center.z = -0.66;
    }
    if (Array.isArray(cam.target)) center.set(...cam.target);
    const lensYaw = radians((cam.az ?? cam.azimuth) + cam.move * ease(u));
    const pitch = radians(cam.el ?? cam.elevation);
    const distance = (cam.dist ?? cam.distance) * mix(1.025, cam.endScale ?? (shot.framing === 'hero' ? 0.91 : 0.98), ease(u));
    const position = center.clone().add(new THREE.Vector3(Math.sin(lensYaw) * Math.cos(pitch),
      Math.sin(pitch), Math.cos(lensYaw) * Math.cos(pitch)).multiplyScalar(distance));
    if (cam.truck) {
      const slide = cam.truck * (ease(u) - 0.5);
      position.x += slide;
      center.x += slide * 0.18;
    }
    if (shot.framing === 'mirror' || shot.action === 'mirrorPair') position.x += vertical ? 0.39 : 0.53;
    if (position.y < 1.15) {
      position.y = 1.15;
      s.qa.camClamped++;
    }
    s.camera.position.copy(position);
    s.camera.fov = cam.fov;
    s.camera.updateProjectionMatrix();
    s.camera.lookAt(center);
    return position;
  }

  composite(time) {
    const { state: s, shot, u, timeline } = this;
    const ctx = s.ctx;
    ctx.drawImage(s.renderer.domElement, 0, 0);
    if (s.cfg.noHud || s.cfg.debugShorts) return;
    const portrait = s.layout === 'portrait';
    const scale = Math.min(s.W, s.H);
    const titleU = (time * timeline.fps - timeline.titleFrame) / 6;
    const hero = titleU >= 0;
    if (!shot.title && !hero) return;
    ctx.save();
    ctx.globalAlpha = hero ? mix(0.38, 1, ease(titleU)) : ease(u * 7) * ease((1 - u) * 8);
    ctx.textAlign = hero || portrait ? 'center' : 'left';
    ctx.textBaseline = 'middle';
    const x = hero || portrait ? s.W * 0.5 : s.W * 0.095;
    const y = s.H * (hero ? (portrait ? 0.79 : 0.85) : 0.83);
    ctx.shadowColor = '#130e25';
    ctx.shadowBlur = scale * 0.019;
    ctx.font = `800 ${Math.round(scale * (hero ? 0.097 : 0.092))}px Pretendard`;
    ctx.letterSpacing = `${scale * (hero ? 0.009 : 0.012)}px`;
    if (hero) {
      ctx.fillStyle = '#fff4f0';
      ctx.fillText('STEM POP', x, y);
      ctx.font = `600 ${Math.round(scale * 0.023)}px Pretendard`;
      ctx.letterSpacing = `${scale * 0.01}px`;
      ctx.fillText('PRISM', x, y + scale * 0.082);
    } else {
      const accent = accents[shot.cast[0]];
      const width = ctx.measureText(shot.title).width;
      const left = portrait ? x - width / 2 : x;
      const glint = left + width * mix(-0.20, 1.20, ease((u - 0.12) / 0.68));
      const band = scale * 0.062;
      const foil = ctx.createLinearGradient(glint - band, y + band * 0.6, glint + band, y - band * 0.6);
      foil.addColorStop(0, accent);
      foil.addColorStop(0.34, accent);
      foil.addColorStop(0.50, '#ffffff');
      foil.addColorStop(0.66, accent);
      foil.addColorStop(1, accent);
      ctx.fillStyle = foil;
      ctx.fillText(shot.title, x, y);
    }
    ctx.restore();
  }
}
