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
  hairBrush: { right: [0.13, 0.35, 0.34], fingersR: open },
  collar: { right: [-0.11, -0.10, 0.29], fingersR: [0.39, 0.50, 0.67, 0.73, 0.75] },
  hip: { left: [0.11, -0.56, 0.13] },
  fold: { left: [-0.265, -0.36, 0.32], right: [-0.245, -0.43, 0.36] },
  chin: { right: [-0.12, 0.13, 0.35] },
  greet: { left: [0.025, 0.24, 0.28], right: [0.025, 0.24, 0.28], fingersL: [0.19, 0.07, 0.08, 0.10, 0.13], fingersR: [0.19, 0.07, 0.08, 0.10, 0.13] },
  headRest: { right: [0.16, 0.36, 0.275], fingersR: open },
  lapRest: { left: [0.28, -0.90, 0.055], right: [-0.13, -0.56, 0.26], fingersR: [0.21, 0.16, 0.22, 0.27, 0.32] },
  skyReach: { left: [0.33, -0.89, 0.055], right: [0.12, 0.24, 0.89], fingersR: open },
  think: { right: [-0.14, 0.11, 0.34], fingersR: [0.33, 0.46, 0.54, 0.62, 0.70] },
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
  if (action === 'skyRecline' && cast.length === 1) return [{ x: 0, z: 0, yaw: -8 }];
  if (action === 'skyRecline') {
    const spacing = shot.id === 'P23' ? (vertical ? 0.225 : 0.27) : (vertical ? 0.24 : 0.29);
    return [{ x: -spacing, z: 0, yaw: 6 }, { x: spacing, z: 0, yaw: -7 }];
  }
  if (action === 'backToBack') return [
    { x: -0.155, z: -0.028, yaw: -88, seated: true },
    { x: 0.155, z: 0.028, yaw: 88, seated: true },
  ];
  if (action === 'chinSupport') return [
    { x: 0.213, z: -0.025, yaw: -37 },
    { x: -0.212, z: 0.015, yaw: 49 },
  ];
  if (action === 'embrace') return [
    { x: -0.19, z: -0.055, yaw: 30 },
    { x: 0.19, z: 0.04, yaw: -32 },
  ];
  if (action === 'fanWave') return [
    { x: -0.225, z: vertical ? -0.07 : 0.02, yaw: 9 },
    { x: 0.225, z: vertical ? 0.13 : -0.02, yaw: -9 },
  ];
  if (action === 'partnerEditorial') return [
    { x: -0.26, z: vertical ? -0.13 : 0.07, yaw: -10 },
    { x: 0.26, z: vertical ? 0.16 : -0.07, yaw: 9 },
  ];
  if (cast.length === 2) {
    const close = ['nearShoulder', 'shoulder'].includes(action);
    const spacing = close ? (vertical ? 0.185 : 0.205) :
      action === 'pairAct' ? (vertical ? 0.23 : 0.26) : action === 'sofa' ? 0.275 : 0.35;
    return [
      { x: -spacing, z: vertical ? -0.10 : 0.01, yaw: 14, seated: action === 'sofa' },
      { x: spacing, z: vertical ? 0.17 : -0.055, yaw: -15, seated: action === 'sofa' },
    ];
  }
  if (action === 'groupSlide') return cast.map((_, i) => ({
    x: (i - 1.5) * (vertical ? 0.42 : 0.48),
    z: (i % 2 === 0 ? -1 : 1) * 0.04,
    yaw: (1.5 - i) * 6,
  }));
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

const WALK_PERIOD = 1.10;
const WALK_STRIDE = 0.37;
const STANCE = 0.60;

export function walkDistance(seconds) {
  return seconds * WALK_STRIDE / WALK_PERIOD;
}

function plantedFoot(side, idol, mark, yaw, walkTime, walk) {
  const sign = side === 'L' ? 1 : -1;
  const x = sign * (idol.stance + (mark.seated ? 0.035 : 0.012));
  let z = mark.seated ? 0.43 : sign * 0.055;
  let y = 0;
  let pitch = 0;
  if (walk) {
    const offset = side === 'L' ? 0 : 0.5;
    const cycle = walkTime / WALK_PERIOD + offset;
    const step = Math.floor(cycle);
    const phase = cycle - step;
    const swing = THREE.MathUtils.clamp((phase - STANCE) / (1 - STANCE), 0, 1);
    // The contact location is fixed throughout stance. Only the unweighted foot advances.
    z = (step - offset + STANCE / 2 + ease(swing)) * WALK_STRIDE;
    y = 0.029 * Math.sin(Math.PI * swing);
    pitch = 0.12 * Math.sin(2 * Math.PI * swing);
  }
  return [mark.x + x * Math.cos(yaw) + z * Math.sin(yaw), y,
    mark.z - x * Math.sin(yaw) + z * Math.cos(yaw), pitch, sign * (walk ? 0.055 : 0.09)];
}

export function poseFor(idol, mark, shot, index, time, u, gaze) {
  const action = shot.action;
  const id = shot.cast[index];
  const travel = action === 'runway';
  const local = time - shot.start / 30;
  const baseYaw = radians(travel && shot.cast.length > 1 ? mark.yaw * 0.25 : mark.yaw);
  const yaw = baseYaw + (action === 'turn' ? radians(10) * ease(u) : 0);
  const walkTime = local + index * 0.10;
  const distance = travel ? walkDistance(walkTime) : 0;
  const gait = walkTime / WALK_PERIOD * 2 * Math.PI;
  const wink = action === 'winkNod' ? 0.95 * ease((u - 0.29) / 0.19) * ease((0.80 - u) / 0.22) : 0;
  const dip = action === 'winkNod' ? 0.105 * Math.sin(Math.PI * ease(u)) : 0;
  const pulse = Math.sin(time * 2.5 + index * 1.21);
  const partner = shot.cast.length > 1;
  const headYaw = shot.id === 'P23' ? (index === 0 ? 1 : -1) * mix(0.07, 0.50, ease(u * 1.22)) :
    action === 'embrace' ? (index === 0 ? 1 : -1) * mix(0.18, 0.36, ease(u)) :
    action === 'chinSupport' ? (index === 0 ? -0.23 : 0.13) :
    action === 'backToBack' ? (index === 0 ? 0.10 : -0.15) :
    action === 'turn' ? mix(-0.13, 0.20, ease(u)) :
    partner && ['nearShoulder', 'shoulder', 'sofa', 'hero', 'groupSofa'].includes(action)
      ? (index % 2 === 0 ? 1 : -1) * 0.28 * Math.sin(Math.PI * u) : 0.04 * pulse;
  const leaning = ['nearShoulder', 'sofa', 'embrace'].includes(action);
  const headRoll = (leaning ? (index === 0 ? -0.055 : 0.16) : id === 'bomi' ? 0.09 : -0.03)
    + (action === 'tilt' ? 0.13 * ease(u) : 0) + pulse * 0.009 + 0.075 * wink;
  const gestureName = action === 'fanWave' ? 'greet' : action === 'skyRecline' && id === 'yul' ? 'headRest' :
    action === 'skyRecline' && id === 'bomi' ? (shot.id === 'P23' ? 'lapRest' : 'skyReach') :
    action === 'pairAct' ? (id === 'seol' ? 'think' : 'peace') :
    action === 'hero' && id === 'bomi' ? 'peace' : action;
  const gesture = GESTURES[gestureName] || {};
  const greeting = action === 'fanWave';
  const waveU = u - (id === 'yul' ? 0.16 : 0);
  const waveLift = ease((waveU + 0.10) / 0.38) * ease((1.02 - waveU) / 0.28);
  const waveSwing = Math.sin((waveU - 0.32) * 3 * Math.PI) * 0.05 * waveLift;
  const amount = greeting ? waveLift : ['hair', 'collar'].includes(action) ? 0.81 + 0.19 * Math.sin(Math.PI * u) :
    gestureName === 'skyReach' ? 0.52 + 0.42 * ease(u) :
    gestureName === 'headRest' ? 0.84 + 0.16 * ease(u) :
    gestureName === 'think' ? 0.72 + 0.28 * ease(u * 1.7) :
    gestureName === 'peace' || gestureName === 'flower' ? 0.87 + 0.13 * ease(u) : 1;
  const faceCue = shot.faces?.[id];
  const finalFace = faceCue?.to ?? (shot.expression === 'reaction' ? 'warm' :
    gestureName === 'think' ? 'thoughtful' : shot.expression);
  const openingFace = faceCue?.from ?? (shot.expression === 'reaction' ? (id === 'seol' ? 'reaction' : 'warm') :
    finalFace === 'closedSmile' ? 'smile' : 'neutral');
  const face = expression(openingFace, finalFace, ease((u - 0.12) / 0.68));
  const male = id === 'haeon' || id === 'yul';
  const forwardElbows = male && !mark.seated && !['chin', 'hair', 'hairBrush', 'skyRecline', 'fanWave', 'fold'].includes(action);
  const standingArms = forwardElbows ? [0.24, -0.945, 0.12] : rest;
  const armRest = mark.seated ? [0.11, -0.59, 0.39] : standingArms;
  const restingFingers = forwardElbows && !['campaign', 'hero'].includes(action) ? openAtSide : relaxed;
  const leftWave = greeting && id === 'yul';
  const rightWave = greeting && id === 'haeon';
  const left = vectorMix(armRest, gesture.left || armRest, greeting && !leftWave ? 0 : amount);
  const right = vectorMix(armRest, gesture.right || armRest, greeting && !rightWave ? 0 : amount);
  if (leftWave) left[0] += waveSwing;
  if (rightWave) right[0] += waveSwing;
  if (action === 'hairBrush') {
    const brush = ease((u - 0.1) / 0.62);
    right[0] += 0.035 * brush;
    right[1] -= 0.24 * brush;
  }
  // Start from the studio's relaxed arm pose and swing through the shoulder.
  // A fixed, shallow elbow bend keeps the wrist roll independent of stride length.
  const editorialArms = id === 'yul' && (action === 'editorial' || (action === 'turn' && shot.set === 'prism'));
  const stagePortrait = ['campaign', 'hero'].includes(action);
  const stagePose = male && (stagePortrait || ['partnerEditorial', 'groupSlide'].includes(action));
  const insideArmTuck = shot.id === 'P23' && id === 'seol' ? radians(15) : 0;
  const armDrop = radians(stagePose ? (id === 'haeon' ? 71 : 70) : male ? 69 : 63);
  const stableArms = travel || editorialArms || stagePose ||
    (action === 'skyRecline' && id === 'seol');
  const stageOffset = stagePose && id === 'yul' ? 0.035 : 0;
  const swing = travel ? Math.cos(gait - 0.22) * 0.135 : 0.014 * pulse;
  const leftContact = (action === 'chinSupport' && id === 'yul') || (action === 'embrace' && id === 'seol');
  const embraceRight = action === 'embrace' && id === 'bomi';
  const soloHandGesture = ['hairBrush', 'headRest'].includes(gestureName);
  const embraceLean = action === 'embrace' ? ease(u) : 0;
  const armPose = stableArms || soloHandGesture || action === 'chinSupport' || greeting || action === 'embrace' ? {
    L: leftContact || leftWave ? undefined : { upper: [swing + stageOffset, 0, -armDrop - insideArmTuck], lower: [0, radians(-12) * idol.mirror, 0], wrist: stagePose ? 0 : undefined },
    R: soloHandGesture || rightWave || embraceRight ? undefined :
      { upper: [-swing - stageOffset, 0, armDrop - (editorialArms ? radians(3) : 0)],
          lower: [0, radians(12) * idol.mirror, 0], wrist: stagePose ? 0 : undefined },
  } : undefined;
  return {
    armPose,
    greetingHand: (leftWave || rightWave) ? {
      side: leftWave ? 'L' : 'R',
      fingers: new THREE.Vector3(waveSwing * 1.8, 1, 0.08).normalize(),
      palm: new THREE.Vector3(0, 0, 1),
      weight: ease((waveLift - 0.15) / 0.52),
    } : undefined,
    root: [mark.x + Math.sin(baseYaw) * distance, mark.z + Math.cos(baseYaw) * distance], yaw,
    hipY: mark.seated ? 0.47 - idol.rest.hips.y :
      travel ? -0.021 + 0.006 * Math.cos(2 * gait) :
        stagePortrait ? -0.014 + 0.002 * pulse : -0.044 + 0.005 * pulse,
    hipX: action === 'embrace' ? (index === 0 ? 1 : -1) * (0.004 + 0.011 * embraceLean) :
      travel ? 0.012 * Math.sin(gait) : (index % 2 ? -1 : 1) * 0.014,
    hipRot: [0, 0, 0.025], spine: leftContact ? [0.16, 0.065, -0.055] :
      [action === 'backToBack' ? -0.035 : mark.seated ? 0.065 : 0.02, 0,
        action === 'embrace' ? (index === 0 ? -1 : 1) * (0.024 + 0.075 * embraceLean) : -0.035],
    chest: [-0.014 * pulse, 0, leaning ? (index === 0 ? -0.04 : 0.075) : 0.015],
    neck: [0, headYaw * 0.34, 0], head: [action === 'hair' ? 0.08 : gestureName === 'think' ? 0.035 * ease(u) : dip, headYaw, headRoll],
    hl: left, hr: [-right[0], right[1], right[2]], pl: action === 'embrace' ? [0.75, -0.42, -0.30] :
      action === 'chinSupport' && id === 'yul' ? [0.30, -0.65, 0.74] : forwardElbows ? [0.26, -0.12, 1] : [1, -0.7, -0.08],
    pr: gestureName === 'lapRest' ? [-0.10, -0.85, 0.05] : action === 'embrace' ? [-0.75, -0.42, -0.30] : forwardElbows ? [-0.26, -0.12, 1] : [-1, -0.7, -0.08],
    hsL: leftContact ? [0.30, 0.18, 0.27, 0.40, 0.51] : greeting && !leftWave ? restingFingers : gesture.fingersL || restingFingers,
    hsR: greeting && !rightWave ? restingFingers : gesture.fingersR || restingFingers,
    wrist: 0.045,
    feet: { L: plantedFoot('L', idol, mark, baseYaw, walkTime, travel), R: plantedFoot('R', idol, mark, baseYaw, walkTime, travel) },
    expr: { ...face, blink: action === 'winkNod' ? 0 : idol.blinkAt(time), authoredWinkL: wink }, look: gaze,
  };
}
