import * as THREE from 'three';
import { FACES } from '../face.js';

export const radians = (degrees) => degrees * Math.PI / 180;
export const ease = (u) => THREE.MathUtils.smoothstep(u, 0, 1);
const mix = THREE.MathUtils.lerp;
const vectorMix = (a, b, u) => a.map((v, i) => mix(v, b[i], u));
const rest = [0.21, -0.93, 0.10];
const relaxed = [0.25, 0.25, 0.32, 0.38, 0.45];
const openAtSide = [0.18, 0.05, 0.08, 0.12, 0.16];
const peace = [0.55, 0.04, 0.07, 0.95, 0.95];
const open = [0.36, 0.16, 0.20, 0.27, 0.37];

// Shoulder-relative targets, expressed as fractions of the performer's arm length.
export const GESTURES = {
  peace: { right: [0.24, 0.22, 0.26], fingersR: peace },
  flower: { left: [-0.02, 0.16, 0.29], right: [-0.02, 0.16, 0.29], fingersL: open, fingersR: open },
  hair: { right: [0.12, 0.17, 0.38], fingersR: open },
  collar: { right: [-0.11, -0.10, 0.29], fingersR: [0.39, 0.50, 0.67, 0.73, 0.75] },
  hip: { left: [0.11, -0.56, 0.13] },
  fold: { left: [-0.265, -0.36, 0.32], right: [-0.245, -0.43, 0.36] },
  chin: { right: [-0.12, 0.13, 0.35] },
};

const expressions = {
  ...FACES,
  closedSmile: { brwFun: 0.27, eyeJoy: 0.44, eyeClose: 0.55, mthFun: 0.51 },
  reaction: { brwUp: 0.39, eyeWide: 0.31, mthO: 0.09 },
};

function expression(from, to, amount) {
  const first = expressions[from] || {};
  const second = expressions[to] || {};
  return Object.fromEntries([...new Set([...Object.keys(first), ...Object.keys(second)])]
    .filter((key) => key !== 'tilt' && key !== 'sparkle')
    .map((key) => [key, mix(first[key] || 0, second[key] || 0, amount)]));
}

export function blocking(shot, vertical) {
  const { cast, action, framing } = shot;
  if (framing === 'mirror' && cast.length === 1) return [{ x: -0.62, z: 0.14, yaw: 156 }];
  if (action === 'mirrorPair') return [{ x: -0.52, z: 0.08, yaw: 167 }, { x: 0.10, z: 0.05, yaw: 186 }];
  if (cast.length === 1) {
    const yaw = action === 'turn' ? -16 : action === 'runway' ? 8 : -7;
    return [{ x: 0, z: 0, yaw, seated: framing === 'seat' }];
  }
  if (cast.length === 2) {
    const close = action === 'nearShoulder' || action === 'shoulder';
    const spacing = close ? 0.205 : action === 'sofa' ? 0.275 : 0.35;
    return [
      { x: -spacing, z: vertical ? -0.10 : 0.01, yaw: 14, seated: action === 'sofa' },
      { x: spacing, z: vertical ? 0.17 : -0.055, yaw: -15, seated: action === 'sofa' },
    ];
  }
  if (action === 'groupSofa') return [
    { x: vertical ? -0.30 : -0.79, z: -0.88, yaw: 13 },
    { x: vertical ? 0.29 : 0.77, z: -0.89, yaw: -13 },
    { x: -0.38, z: 0.08, yaw: 12, seated: true },
    { x: 0.38, z: 0.03, yaw: -14, seated: true },
  ];
  if (vertical) return [
    { x: -0.28, z: 0.33, yaw: 12 },
    { x: 0.28, z: 0.24, yaw: -12 },
    { x: -0.31, z: -0.60, yaw: 14 },
    { x: 0.32, z: -0.68, yaw: -14 },
  ];
  return cast.map((_, i) => ({ x: (i - 1.5) * 0.49, z: i === 0 || i === 3 ? -0.16 : 0.14, yaw: (1.5 - i) * 8 }));
}

function plantedFoot(side, idol, mark, yaw, walkTime, walk) {
  const sign = side === 'L' ? 1 : -1;
  const x = sign * (idol.stance + (mark.seated ? 0.035 : 0.015));
  let z = mark.seated ? 0.43 : sign * 0.055;
  let y = 0;
  if (walk) {
    const cycle = walkTime / 1.16 + (side === 'L' ? 0 : 0.5);
    const phase = cycle - Math.floor(cycle);
    z += (Math.floor(cycle) + ease((phase - 0.55) / 0.45) - (side === 'R' ? 0.5 : 0)) * 0.50;
    if (phase > 0.55) y = 0.055 * Math.sin(Math.PI * (phase - 0.55) / 0.45);
  }
  return [mark.x + x * Math.cos(yaw) + z * Math.sin(yaw), y,
    mark.z - x * Math.sin(yaw) + z * Math.cos(yaw), 0, sign * 0.09];
}

export function poseFor(idol, mark, shot, index, time, u, gaze) {
  const action = shot.action;
  const id = shot.cast[index];
  const travel = action === 'runway';
  const local = time - shot.start / 30;
  const baseYaw = radians(mark.yaw);
  const yaw = baseYaw + (action === 'turn' ? radians(10) * ease(u) : 0);
  const walkTime = local + (index % 2) * 0.11;
  const distance = travel ? 0.43 * walkTime - 0.20 : 0;
  const pulse = Math.sin(time * 2.5 + index * 1.21);
  const partner = shot.cast.length > 1;
  const headYaw = action === 'turn' ? mix(-0.13, 0.20, ease(u)) :
    partner && ['nearShoulder', 'shoulder', 'sofa', 'hero', 'groupSofa'].includes(action)
      ? (index % 2 === 0 ? 1 : -1) * 0.28 * Math.sin(Math.PI * u) : 0.04 * pulse;
  const leaning = action === 'nearShoulder' || action === 'sofa';
  const headRoll = (leaning ? (index === 0 ? -0.055 : 0.16) : id === 'bomi' ? 0.09 : -0.03)
    + (action === 'tilt' ? 0.13 * ease(u) : 0) + pulse * 0.009;
  const gestureName = action === 'pairPeace' ? 'peace' : action === 'hero' && id === 'bomi' ? 'peace' : action;
  const gesture = GESTURES[gestureName] || {};
  const amount = ['hair', 'collar'].includes(action) ? 0.81 + 0.19 * Math.sin(Math.PI * u) :
    gestureName === 'peace' || gestureName === 'flower' ? 0.87 + 0.13 * ease(u) : 1;
  const finalFace = shot.expression === 'reaction' ? 'warm' : shot.expression;
  const openingFace = shot.expression === 'reaction' ? (id === 'seol' ? 'reaction' : 'warm') :
    finalFace === 'closedSmile' ? 'smile' : 'neutral';
  const face = expression(openingFace, finalFace, ease((u - 0.12) / 0.68));
  const forwards = Math.sin(walkTime * 2 * Math.PI / 1.16);
  const male = id === 'haeon' || id === 'yul';
  const forwardElbows = male && !mark.seated && !['chin', 'hair', 'fold'].includes(action);
  const standingArms = forwardElbows ? [0.24, -0.945, 0.12] : rest;
  const armRest = mark.seated ? [0.11, -0.59, 0.39] : standingArms;
  const restingFingers = forwardElbows ? openAtSide : relaxed;
  const left = vectorMix(armRest, gesture.left || armRest, amount);
  const right = vectorMix(armRest, gesture.right || armRest, amount);
  if (travel) {
    left[2] += forwards * 0.095;
    right[2] -= forwards * 0.095;
  }
  // Start from the studio's relaxed arm pose and swing through the shoulder.
  // A fixed, shallow elbow bend keeps the wrist roll independent of stride length.
  const armDrop = radians(id === 'seol' ? 62 : 68);
  const walkArms = travel && ['haeon', 'seol'].includes(id) ? {
    L: { upper: [forwards * 0.095, 0, -armDrop], lower: [0, radians(-12) * idol.mirror, 0] },
    R: { upper: [-forwards * 0.095, 0, armDrop], lower: [0, radians(12) * idol.mirror, 0] },
  } : undefined;
  return {
    walkArms,
    root: [mark.x + Math.sin(baseYaw) * distance, mark.z + Math.cos(baseYaw) * distance], yaw,
    hipY: mark.seated ? 0.47 - idol.rest.hips.y : -0.044 + 0.005 * pulse,
    hipX: (index % 2 ? -1 : 1) * 0.014,
    hipRot: [0, 0, 0.025], spine: [mark.seated ? 0.065 : 0.02, 0, -0.035],
    chest: [-0.014 * pulse, 0, leaning ? (index === 0 ? -0.04 : 0.075) : 0.015],
    neck: [0, headYaw * 0.34, 0], head: [action === 'hair' ? 0.08 : 0, headYaw, headRoll],
    hl: left, hr: [-right[0], right[1], right[2]], pl: forwardElbows ? [0.26, -0.12, 1] : [1, -0.7, -0.08],
    pr: forwardElbows ? [-0.26, -0.12, 1] : [-1, -0.7, -0.08],
    hsL: gesture.fingersL || restingFingers, hsR: gesture.fingersR || restingFingers, wrist: 0.045,
    feet: { L: plantedFoot('L', idol, mark, baseYaw, walkTime, travel), R: plantedFoot('R', idol, mark, baseYaw, walkTime, travel) },
    expr: { ...face, blink: idol.blinkAt(time) }, look: gaze,
  };
}
