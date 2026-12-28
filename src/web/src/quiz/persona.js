// Acting personalities. The same semantic reaction reads differently per member through three layers:
//   1. pool: which variants a member uses for a preset, in order of preference (the engine rotates through them)
//   2. body: amplitude, tempo, posture bias, sway/breath/blink rate, how much of a gaze shift the head carries
//   3. face: per-member expression gains and overrides, because the four VRM faces respond differently to the same morphs
// Identity (model, outfit, hair, colours) is never touched here.
import { FACES } from '../face.js';

// Quiz-specific expressions, in the channel vocabulary of ../face.js (eyelid budget and smoothing apply there).
export const QUIZ_FACES = {
  attentive: { brwUp: 0.16, eyeWide: 0.06, mthFun: 0.12 },
  ponder: { brwAngry: 0.2, brwSad: 0.14, mthDown: 0.14, eyeJoy: 0.05 },
  focus: { brwAngry: 0.34, eyeAngry: 0.1, mthDown: 0.18 },
  puzzled: { brwSad: 0.42, brwUp: 0.16, mthU: 0.2, mthDown: 0.08 },
  stunned: { brwUp: 0.72, eyeWide: 0.6, mthO: 0.3 },
  knowing: { brwFun: 0.3, eyeJoy: 0.16, mthFun: 0.5 },
  delight: { brwJoy: 0.5, eyeJoy: 0.34, mthFun: 0.45, mthJoy: 0.3 },
  joy: { brwJoy: 0.6, eyeJoy: 0.55, mthJoy: 0.6 },
  smug: { brwFun: 0.25, brwAngry: 0.22, eyeJoyL: 0.26, eyeJoyR: 0.1, mthFun: 0.62 },
  unsure: { brwSad: 0.5, eyeSad: 0.08, mthDown: 0.3, mthU: 0.1 },
  crestfallen: { brwSad: 0.66, eyeSad: 0.2, mthSad: 0.5, mthDown: 0.12 },
  bashful: { brwSad: 0.44, eyeJoy: 0.26, mthFun: 0.34 },
  abashed: { brwSad: 0.3, brwAngry: 0.08, mthU: 0.18, eyeJoy: 0.06 },
  surprisedSoft: { brwUp: 0.5, eyeWide: 0.34, mthO: 0.12 },
  amused: { brwFun: 0.42, eyeJoy: 0.26, mthFun: 0.6 },
  giggle: { brwJoy: 0.5, eyeJoy: 0.56, mthFun: 0.5, mthJoy: 0.16 },
};

export const PERSONA = {
  seol: { // calm, focused, understated; small smiles, the realisation lands in the eyes
    body: { amp: 0.72, headAmp: 0.75, handAmp: 0.8, tempo: 0.86, sway: 0.6, breath: 3.9, blink: 3.9, headShare: 0.5, posture: { chest: [-0.02, 0, 0], head: [0.0, 0, 0] }, talk: 0.75 },
    face: { gain: { mthFun: 1.05, mthJoy: 0.8, brwJoy: 0.8, brwUp: 1.05, eyeWide: 1.1, brwSad: 0.75, eyeJoy: 0.8, mthO: 0.7 } },
    pool: {
      curious: ['cheek', 'lean'], thinking: ['chin', 'plain'], deep_thinking: ['closed', 'temple'], confused: ['cheek', 'tilt'], eureka: ['quiet', 'finger'],
      confident: ['chinUp', 'heart'], uncertain: ['sway', 'lips'], wrong_answer: ['freeze', 'droop'], embarrassed: ['turn', 'cough'], impressed: ['nod', 'chin'],
      teasing: ['lean', 'giggle'], celebrate: ['smile', 'clap'], waiting: ['behind', 'tap'], explaining: ['finger', 'offer'], looking_at_partner: ['amused', 'glance'], looking_at_question: ['read', 'lean'], looking_at_camera: ['soft', 'cool'],
    },
  },
  bomi: { // curious, warm, expressive; bouncy timing, big readable faces
    body: { amp: 1.12, headAmp: 1.15, handAmp: 1.1, tempo: 1.14, sway: 1.25, breath: 3.1, blink: 2.8, headShare: 0.66, posture: { spine: [0.015, 0, 0], head: [0, 0, 0.025] }, talk: 1.1 },
    face: { gain: { mthJoy: 1.12, brwUp: 1.1, eyeWide: 1.1, brwJoy: 1.1 } },
    pool: {
      curious: ['tiptoe', 'cheek', 'lean'], thinking: ['cheek', 'plain'], deep_thinking: ['lips', 'temple'], confused: ['tilt', 'palms', 'cheek'], eureka: ['clasp', 'finger'],
      confident: ['fist', 'finger'], uncertain: ['fingers', 'sway'], wrong_answer: ['droop', 'halt'], embarrassed: ['both', 'cheek'], impressed: ['clap', 'nod'],
      teasing: ['giggle', 'lean'], celebrate: ['fists', 'clap'], waiting: ['sway', 'behind'], explaining: ['both', 'present', 'offer'], looking_at_partner: ['warm', 'glance'], looking_at_question: ['lean', 'read'], looking_at_camera: ['bright', 'soft'],
    },
  },
  haeon: { // gentle, earnest, slightly shy; lowered chin, hesitations, looks away first
    body: { amp: 0.85, headAmp: 0.95, handAmp: 0.85, tempo: 0.92, sway: 0.8, breath: 3.5, blink: 2.9, headShare: 0.6, posture: { spine: [0.02, 0, 0], head: [0.035, 0, 0.02] }, talk: 0.85 },
    face: { gain: { brwSad: 1.1, mthFun: 0.92, eyeWide: 1.0 }, override: { ponder: { brwSad: 0.34, brwAngry: 0.1, mthU: 0.14 } } },
    pool: {
      curious: ['lean', 'tiptoe'], thinking: ['lips', 'plain'], deep_thinking: ['lips', 'closed'], confused: ['tilt', 'cheek'], eureka: ['finger', 'quiet'],
      confident: ['fist', 'heart'], uncertain: ['lips', 'fingers', 'sway'], wrong_answer: ['droop', 'freeze'], embarrassed: ['cheek', 'both', 'turn'], impressed: ['nod', 'clap'],
      teasing: ['giggle', 'lean'], celebrate: ['clap', 'fist'], waiting: ['behind', 'sway'], explaining: ['offer', 'finger'], looking_at_partner: ['glance', 'warm'], looking_at_question: ['lean', 'read'], looking_at_camera: ['soft', 'bright'],
    },
  },
  yul: { // confident, playful; chin up, asymmetric smile, embarrassment is brief and deflected
    body: { amp: 1.0, headAmp: 0.95, handAmp: 1.0, tempo: 1.0, sway: 0.9, breath: 3.4, blink: 3.4, headShare: 0.56, posture: { chest: [-0.03, 0.02, 0], head: [-0.035, 0, -0.03] }, talk: 1.0 },
    face: { gain: { brwSad: 0.7, mthFun: 1.05 }, override: { soft: { brwFun: 0.25, eyeJoy: 0.12, mthFun: 0.46 }, crestfallen: { brwSad: 0.42, brwUp: 0.12, mthDown: 0.24 } } },
    pool: {
      curious: ['lean', 'cheek'], thinking: ['chin', 'plain'], deep_thinking: ['temple', 'closed'], confused: ['palms', 'tilt'], eureka: ['finger', 'quiet'],
      confident: ['finger', 'chinUp', 'heart'], uncertain: ['sway', 'lips'], wrong_answer: ['freeze', 'halt'], embarrassed: ['cough', 'turn'], impressed: ['chin', 'nod'],
      teasing: ['finger', 'lean'], celebrate: ['fist', 'fists'], waiting: ['tap', 'behind'], explaining: ['present', 'finger'], looking_at_partner: ['amused', 'glance'], looking_at_question: ['read', 'lean'], looking_at_camera: ['cool', 'soft'],
    },
  },
};

export function faceFor(member, name) {
  if (typeof name !== 'string') return name || {};
  const F = PERSONA[member]?.face || {}, src = F.override?.[name] || QUIZ_FACES[name] || FACES[name];
  if (!src) throw new Error(`quiz: unknown face "${name}"`);
  const o = {};
  for (const [k, v] of Object.entries(src)) if (k !== 'tilt' && k !== 'sparkle') o[k] = Math.min(1, v * (F.gain?.[k] ?? 1));
  return o;
}
