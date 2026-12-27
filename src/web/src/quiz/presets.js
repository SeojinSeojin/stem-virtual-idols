// Quiz Lab reaction library: 18 semantic presets, each a set of short procedural animations ("variants").
//
// A variant is a pure function of local time c.t (seconds) that returns a partial pose. perform.js adds breathing,
// idle sway, blinks, micro-saccades, gaze-driven head turns, personality scaling and the entry/exit transitions, and
// sends the result through the shared idol-motion guard, so nothing here touches bones directly.
//
// Conventions (authored once, mirrored at runtime so the gesturing hand is the one away from the partner):
//   A = gesturing hand, B = the other hand. Vectors are [out, up, forward]: out = away from the body on that side.
//   hand: { rel:[..] }                      wrist relative to the shoulder, in arm lengths
//         { at, off, contact, fingers, palm }  a hand landmark placed on a body landmark (metres), hand aimed
//   head/chest/spine: [nod down+, turn toward A side+, tilt toward A side+] radians
//   face: a FACES name, channel object, or timeline [[t, face], ...]     gaze: target or [[t, target], ...]
//   gaze targets: question, camera, partner, down, aside, up, answer
const TAU = Math.PI * 2;
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
export const ramp = (t, a, b) => smooth((t - a) / (b - a));
const bump = (t, a, d) => (t <= a || t >= a + d ? 0 : Math.sin(((t - a) / d) * Math.PI) ** 2); // one soft accent
const osc = (t, f, ph = 0) => Math.sin(TAU * f * t + ph);

// finger curls [thumb, index, middle, ring, little]
export const SHAPE = {
  relax: [0.25, 0.22, 0.3, 0.36, 0.42], soft: [0.18, 0.12, 0.2, 0.27, 0.33], open: [0.05, 0.03, 0.05, 0.08, 0.12],
  point: [0.55, 0.02, 0.82, 0.9, 0.92], fist: [0.6, 0.86, 0.9, 0.92, 0.92], loose: [0.4, 0.55, 0.62, 0.68, 0.72],
  chin: [0.12, 0.42, 0.66, 0.74, 0.8], cheek: [0.35, 0.05, 0.6, 0.72, 0.78], rub: [0.3, 0.3, 0.32, 0.45, 0.55], cup: [0.2, 0.16, 0.2, 0.25, 0.3],
};
const DOWN_POLE = [0.35, -0.9, -0.25], OUT_POLE = [0.8, -0.45, -0.35];

// ---------------- hand vocabulary ----------------
export const HANDS = {
  rest: { rel: [0.16, -0.93, 0.1], fingers: [0.02, -0.98, 0.18], palm: [-0.96, -0.05, -0.2], pole: [0.6, -0.3, -0.7], shape: SHAPE.relax },
  // hands resting together low in front of the waist
  lap: { rel: [-0.02, -0.7, 0.44], fingers: [-0.8, -0.35, 0.4], palm: [-0.3, -0.3, -0.9], pole: OUT_POLE, shape: SHAPE.soft },
  // index knuckle under the chin, thumb along the jaw
  chin: { at: 'chin', off: [0.006, -0.012, 0.016], contact: 'indexKnuckle', fingers: [-0.8, 0.5, -0.12], palm: [-0.2, -0.3, -0.93], pole: DOWN_POLE, shape: SHAPE.chin },
  // index finger resting on the cheek
  cheek: { at: 'cheek', off: [0.004, -0.004, 0.01], contact: 'indexTip', fingers: [-0.32, 0.86, -0.36], palm: [-0.66, -0.2, -0.7], pole: DOWN_POLE, shape: SHAPE.cheek },
  // two softly curved fingers rubbing the temple from below (never one straight finger: it reads as a finger gun)
  temple: { at: 'temple', off: [0.037, 0.0, 0.006], contact: 'indexTip', fingers: [-0.4, 0.9, -0.12], palm: [-0.8, -0.35, -0.45], pole: [0.6, -0.75, -0.1], shape: SHAPE.rub },
  // loose fist in front of the lips
  lips: { at: 'chin', off: [0.01, 0.01, 0.044], contact: 'middleKnuckle', fingers: [-0.78, 0.58, -0.1], palm: [-0.3, -0.3, -0.9], pole: DOWN_POLE, shape: SHAPE.loose },
  // flat fingers on the cheek (flustered); the palm stays below the jaw so the eye is never covered
  cheekPalm: { at: 'cheek', off: [0.02, -0.062, 0.012], contact: 'fingers', fingers: [-0.1, 0.8, -0.58], palm: [-0.86, -0.18, -0.4], pole: [0.5, -0.85, 0.0], shape: SHAPE.cup },
  // forearm across the waist, supporting the other elbow
  across: { at: 'waist', off: [-0.075, 0.03, 0.065], contact: 'palm', fingers: [-0.97, 0.1, 0.12], palm: [-0.1, -0.15, -0.97], pole: [0.7, -0.6, -0.3], shape: SHAPE.soft },
  // open palm on the sternum
  heart: { at: 'sternum', off: [0.0, -0.01, 0.034], contact: 'palm', fingers: [-0.86, 0.46, 0.0], palm: [-0.05, -0.05, -1], pole: DOWN_POLE, shape: SHAPE.soft },
  // index finger up beside the face, never in front of it
  indexUp: { rel: [0.2, 0.06, 0.5], fingers: [0.06, 0.98, 0.1], palm: [-0.35, -0.05, 0.93], pole: DOWN_POLE, shape: SHAPE.point },
  // open palm offered, explaining
  offer: { rel: [0.18, -0.36, 0.56], fingers: [0.3, 0.42, 0.85], palm: [-0.35, 0.8, -0.2], pole: DOWN_POLE, shape: SHAPE.soft },
  // half shrug
  shrug: { rel: [0.42, -0.46, 0.42], fingers: [0.62, 0.3, 0.7], palm: [-0.1, 0.95, -0.2], pole: [0.4, -0.85, -0.3], shape: SHAPE.open },
  // small fist at chest height
  fist: { rel: [0.1, -0.36, 0.5], fingers: [-0.25, 0.92, 0.22], palm: [-0.75, -0.05, -0.62], pole: DOWN_POLE, shape: SHAPE.fist },
  // both palms meet in front of the chest
  clasp: { at: 'sternum', off: [0.036, 0.02, 0.15], contact: 'palm', fingers: [-0.22, 0.95, 0.2], palm: [-0.98, -0.2, 0.0], pole: [0.75, -0.65, -0.1], shape: SHAPE.open },
  // presenting the question above
  present: { rel: [0.24, 0.02, 0.52], fingers: [0.22, 0.95, 0.2], palm: [-0.3, 0.3, 0.88], pole: DOWN_POLE, shape: SHAPE.soft },
  // small "wait, no" palm
  halt: { rel: [0.14, -0.14, 0.52], fingers: [0.02, 0.98, 0.14], palm: [-0.1, -0.12, 0.98], pole: DOWN_POLE, shape: SHAPE.open },
};
const H = (name, over = {}) => ({ ...HANDS[name], ...over, name });
const add = (v, d) => v.map((x, i) => x + d[i]);
const nudge = (name, d, over = {}) => { const h = H(name, over); return h.at ? { ...h, off: add(h.off, d) } : { ...h, rel: add(h.rel, d) }; };

// ---------------- presets ----------------
// each: { dur: default seconds, variants: { name: (c) => pose } }.  c = {t, d, seed}
export const PRESETS = {
  neutral: { dur: 3, variants: {
    a: () => ({ face: 'soft', gaze: [[0, 'camera'], [1.7, 'question']] }),
    b: (c) => ({ hipX: 0.012, head: [0, 0.02, -0.04], face: 'soft', gaze: [[0, 'question'], [1.5, 'camera']], chest: [0.01 * osc(c.t, 0.3), 0, 0] }),
  } },
  curious: { dur: 3, variants: {
    lean: (c) => ({ spine: [0.09, 0.02, 0], chest: [0.05, 0, 0], head: [-0.02 + 0.03 * bump(c.t, 0.9, 0.6), 0, 0.15], face: 'curious', gaze: 'question' }),
    cheek: (c) => ({ A: H('cheek'), B: H('across'), spine: [0.05, 0, 0], head: [0.02, -0.03, 0.12 + 0.03 * osc(c.t, 0.35)], face: 'curious', gaze: [[0, 'question'], [2.1, 'camera'], [2.7, 'question']] }),
    tiptoe: (c) => ({ spine: [0.05, 0, 0.03], chest: [-0.05, 0, 0], shrug: 0.25, hipY: 0.012 * bump(c.t, 0.25, 0.9), head: [-0.05, 0.05, -0.13], face: 'curious', gaze: 'question' }),
  } },
  thinking: { dur: 4, variants: {
    chin: (c) => ({ A: nudge('chin', [0, 0.003 * osc(c.t, 0.45), 0]), B: H('across'), head: [0.03, -0.04, -0.09], chest: [0.02, -0.04, 0], face: 'ponder', gaze: [[0, 'question'], [1.9, 'aside'], [3.1, 'question']] }),
    cheek: (c) => ({ A: H('cheek', { shape: SHAPE.cheek.map((v, i) => (i === 1 ? v + 0.06 * bump(c.t % 1.5, 0.2, 0.3) : v)) }), B: H('across'), head: [-0.02, -0.03, 0.12], face: 'ponder', gaze: [[0, 'question'], [1.6, 'up'], [2.9, 'question']] }),
    lips: () => ({ A: H('lips'), B: H('across'), head: [0.06, -0.03, 0.06], spine: [0.04, 0, 0], face: 'ponder', gaze: [[0, 'question'], [2.2, 'down'], [3.3, 'question']] }),
    plain: (c) => ({ head: [-0.03, 0.06, 0.11], spine: [0.03, 0, 0.02], face: 'ponder', gaze: [[0, 'question'], [1.4, 'up'], [2.6, 'question']], chest: [0.015 * osc(c.t, 0.25), 0, 0] }),
  } },
  deep_thinking: { dur: 5, variants: {
    closed: (c) => ({ A: H('chin'), B: H('across'), head: [0.11, -0.03, -0.05], spine: [0.05, 0, 0], shut: ramp(c.t, 0.9, 1.2) * (1 - ramp(c.t, 2.6, 2.8)), face: 'focus', gaze: [[0, 'question'], [0.8, 'down'], [2.8, 'question']] }),
    lips: () => ({ A: H('lips'), B: H('across'), head: [0.12, 0.02, 0.05], spine: [0.08, 0, 0], chest: [0.04, 0, 0], face: 'focus', gaze: [[0, 'down'], [2.0, 'aside'], [3.2, 'question']] }),
    temple: (c) => ({ A: nudge('temple', [0.012 * Math.max(0, osc(c.t, 1.5)) * (1 - ramp(c.t, 2.0, 2.4)), 0, 0.004]), B: H('across'), head: [0.05, 0.02, -0.06], face: 'focus', gaze: [[0, 'question'], [1.4, 'down'], [2.8, 'question']] }),
  } },
  confused: { dur: 3, variants: {
    tilt: (c) => ({ head: [0.0, 0.03, 0.2 * (1 - 1.9 * ramp(c.t, 1.3, 1.75))], spine: [0.02, 0, 0], shrug: 0.18, face: 'puzzled', gaze: 'question' }), // tilts one way, then the other
    cheek: (c) => ({ A: H('cheek'), head: [0.02, 0, 0.17 + 0.03 * osc(c.t, 0.5)], face: 'puzzled', gaze: [[0, 'question'], [1.5, 'aside'], [2.3, 'question']] }),
    palms: (c) => ({ A: nudge('shrug', [0, 0.03 * bump(c.t, 0.3, 0.7), 0]), B: nudge('shrug', [0, 0.02 * bump(c.t, 0.38, 0.7), 0]), shrug: 0.5 * ramp(c.t, 0.05, 0.4) * (1 - 0.6 * ramp(c.t, 1.2, 1.8)), head: [0.02, -0.04, 0.14], face: 'puzzled', gaze: [[0, 'question'], [1.4, 'camera']] }),
  } },
  eureka: { dur: 2.6, variants: {
    finger: (c) => ({ A: nudge('indexUp', [0, 0.05 * bump(c.t, 0.42, 0.4), 0]), spine: [0.05 * bump(c.t, 0, 0.35) - 0.03 * ramp(c.t, 0.25, 0.5), 0, 0], chest: [-0.06 * ramp(c.t, 0.25, 0.5), 0, 0], hipY: 0.014 * bump(c.t, 0.28, 0.4), head: [0.09 * bump(c.t, 0, 0.36) - 0.05, 0, 0.05], face: [[0, 'stunned'], [0.55, 'aha']], gaze: [[0, 'question'], [1.1, 'camera']] }),
    quiet: (c) => ({ spine: [-0.02, 0, 0], head: [0.05 * bump(c.t, 0.0, 0.4) - 0.05 * ramp(c.t, 0.3, 0.6), 0, -0.03], chest: [-0.05 * ramp(c.t, 0.25, 0.6), 0, 0], face: [[0, 'stunned'], [0.75, 'knowing']], gaze: [[0, 'question'], [1.3, 'camera']] }),
    clasp: (c) => ({ A: H('clasp'), B: H('clasp'), chest: [-0.06, 0, 0], hipY: 0.02 * (bump(c.t, 0.3, 0.32) + 0.6 * bump(c.t, 0.68, 0.3)), head: [-0.06, 0, 0.1], face: [[0, 'stunned'], [0.5, 'delight']], gaze: [[0, 'question'], [1.2, 'partner']] }),
  } },
  confident: { dur: 3, variants: {
    chinUp: (c) => ({ chest: [-0.06, 0.05, 0], spine: [-0.03, 0, 0], head: [-0.07 + 0.05 * bump(c.t, 0.6, 0.5), 0.03, -0.05], hipX: -0.015, face: 'proud', gaze: [[0, 'camera'], [2.0, 'question']] }),
    finger: (c) => ({ A: nudge('indexUp', [0.02 * osc(c.t, 1.1) * (1 - ramp(c.t, 1.0, 1.5)), 0, 0]), chest: [-0.05, 0.04, 0], head: [-0.04, -0.04, -0.08], face: 'smug', gaze: 'camera' }),
    fist: (c) => ({ A: nudge('fist', [0, -0.07 * bump(c.t, 0.35, 0.4), 0]), chest: [-0.03, 0, 0], head: [0.06 * bump(c.t, 0.35, 0.45) - 0.02, 0, 0.04], face: 'determined', gaze: [[0, 'question'], [0.9, 'camera']] }),
    heart: () => ({ A: H('heart'), chest: [-0.05, 0.03, 0], head: [-0.05, -0.03, -0.06], face: 'smug', gaze: [[0, 'camera'], [1.8, 'partner']] }),
  } },
  uncertain: { dur: 3, variants: {
    sway: (c) => ({ head: [0.05, 0.05 * osc(c.t, 0.4), 0.09 * osc(c.t, 0.32, 0.6)], spine: [0.02, 0, 0.015], shrug: 0.2, face: 'unsure', gaze: [[0, 'question'], [1.2, 'aside'], [2.1, 'question']] }),
    lips: () => ({ A: H('lips'), head: [0.08, 0.05, 0.08], spine: [0.03, 0, 0], shrug: 0.15, face: 'unsure', gaze: [[0, 'question'], [1.3, 'down'], [2.2, 'question']] }),
    fingers: (c) => ({ A: nudge('lap', [0.065, 0.22 + 0.012 * osc(c.t, 1.3), 0.06]), B: nudge('lap', [0.065, 0.22 - 0.012 * osc(c.t, 1.3), 0.06]), head: [0.09, 0, 0.1], shrug: 0.22, face: 'unsure', gaze: [[0, 'down'], [1.1, 'question'], [2.2, 'aside']] }),
  } },
  wrong_answer: { dur: 2.8, variants: {
    freeze: (c) => ({ chest: [-0.03 * ramp(c.t, 0, 0.15) + 0.07 * ramp(c.t, 1.0, 1.6), 0, 0], head: [-0.05 * ramp(c.t, 0, 0.15) + 0.13 * ramp(c.t, 1.0, 1.6), 0, 0.05], shrug: 0.4 * bump(c.t, 0, 1.0), face: [[0, 'stunned'], [1.05, 'crestfallen']], gaze: [[0, 'question'], [1.5, 'down']] }),
    droop: (c) => ({ spine: [0.09 * ramp(c.t, 0.3, 0.9), 0, 0], chest: [0.05 * ramp(c.t, 0.3, 0.9), 0, 0], head: [0.1 * ramp(c.t, 0.3, 0.9), 0, 0.09], face: [[0, 'stunned'], [0.55, 'crestfallen']], gaze: [[0, 'question'], [0.7, 'down'], [2.2, 'question']] }),
    halt: (c) => ({ A: nudge('halt', [0.02 * osc(c.t, 2.1) * (1 - ramp(c.t, 0.9, 1.4)), 0, 0]), chest: [-0.05 * bump(c.t, 0, 0.8), 0, 0], head: [0.02, 0.08 * osc(c.t, 1.2) * (1 - ramp(c.t, 0.9, 1.4)), 0.06], face: [[0, 'stunned'], [0.8, 'crestfallen']], gaze: 'question' }),
  } },
  embarrassed: { dur: 3, variants: {
    cheek: (c) => ({ A: H('cheekPalm'), head: [0.07, 0.06, 0.13], spine: [0.03, 0.02, 0], shrug: 0.3, face: 'bashful', gaze: [[0, 'down'], [1.3, 'aside'], [2.2, 'camera']], chest: [0.01 * osc(c.t, 0.9), 0, 0] }),
    both: (c) => ({ A: H('cheekPalm'), B: H('cheekPalm'), head: [0.08, 0.05 * osc(c.t, 0.9) * (1 - ramp(c.t, 1.1, 1.6)), 0.04], spine: [0.04, 0, 0], shrug: 0.25, face: 'bashful', gaze: [[0, 'down'], [2.0, 'camera']] }),
    cough: (c) => ({ A: H('lips'), head: [0.04 + 0.05 * (bump(c.t, 0.5, 0.25) + bump(c.t, 0.85, 0.25)), 0.16, -0.03], chest: [0.02 * (bump(c.t, 0.5, 0.25) + bump(c.t, 0.85, 0.25)), 0.03, 0], face: 'abashed', gaze: [[0, 'aside'], [2.0, 'camera']] }),
    turn: () => ({ chest: [0, 0.07, 0], head: [0.08, 0.17, -0.05], face: 'abashed', gaze: [[0, 'aside'], [1.9, 'down']] }),
  } },
  impressed: { dur: 2.8, variants: {
    nod: (c) => ({ head: [0.09 * (bump(c.t, 0.5, 0.5) + 0.8 * bump(c.t, 1.1, 0.5)) - 0.02, 0, -0.05], chest: [-0.03, 0, 0], face: [[0, 'surprisedSoft'], [0.7, 'knowing']], gaze: 'partner' }),
    clap: (c) => { const o = 0.045 * Math.abs(osc(c.t, 1.55)) * (1 - ramp(c.t, 1.9, 2.3)); return { A: nudge('clasp', [o, 0, 0]), B: nudge('clasp', [o, 0, 0]), chest: [-0.04, 0, 0], head: [-0.03, 0, 0.09], face: [[0, 'amazed'], [0.8, 'delight']], gaze: 'partner' }; },
    chin: (c) => ({ A: H('chin'), B: H('across'), head: [0.06 * (bump(c.t, 0.7, 0.45) + bump(c.t, 1.3, 0.45)), 0, -0.06], face: 'knowing', gaze: [[0, 'partner'], [1.9, 'question']] }),
  } },
  teasing: { dur: 3, variants: {
    lean: (c) => ({ spine: [0.03, -0.03, -0.05], head: [0.03, -0.03, -0.13 - 0.02 * osc(c.t, 0.8)], face: 'smug', gaze: [[0, 'partner'], [2.1, 'camera']] }),
    finger: (c) => ({ A: nudge('indexUp', [0.03 * osc(c.t, 1.3) * (1 - ramp(c.t, 1.3, 1.8)), -0.02, 0]), head: [0.0, -0.02, -0.12], chest: [-0.03, 0, 0], face: 'smug', gaze: [[0, 'partner'], [2.0, 'camera']] }),
    giggle: (c) => ({ A: H('lips'), shrug: 0.25 * Math.abs(osc(c.t, 1.6)) * (1 - ramp(c.t, 1.2, 1.7)), head: [0.05, 0, 0.12], face: 'giggle', gaze: [[0, 'partner'], [1.9, 'camera']] }),
  } },
  celebrate: { dur: 3, variants: {
    fists: (c) => { const b = bump(c.t, 0.25, 0.36) + 0.8 * bump(c.t, 0.68, 0.34); return { A: nudge('fist', [0.02, 0.1 + 0.07 * b, 0]), B: nudge('fist', [0.02, 0.08 + 0.06 * b, 0]), hipY: 0.028 * b, chest: [-0.07, 0, 0], head: [-0.06, 0, 0.07], face: 'joy', gaze: [[0, 'camera'], [1.4, 'partner']] }; },
    clap: (c) => { const o = 0.055 * Math.abs(osc(c.t, 1.8)) * (1 - ramp(c.t, 2.2, 2.6)); return { A: nudge('clasp', [o, 0.03, 0]), B: nudge('clasp', [o, 0.03, 0]), hipY: 0.014 * Math.abs(osc(c.t, 0.9)), head: [-0.04, 0, 0.08 * osc(c.t, 0.45)], chest: [-0.05, 0, 0], face: 'joy', gaze: [[0, 'partner'], [1.5, 'camera']] }; },
    fist: (c) => ({ A: nudge('fist', [0, 0.06 - 0.14 * bump(c.t, 0.35, 0.5), 0]), head: [0.07 * bump(c.t, 0.35, 0.5) - 0.03, 0, -0.04], chest: [-0.05, 0, 0], face: [[0, 'determined'], [0.6, 'delight']], gaze: 'camera' }),
    smile: (c) => ({ chest: [-0.04, 0, 0], head: [0.05 * bump(c.t, 0.4, 0.6) - 0.02, 0, -0.07], face: 'delight', gaze: [[0, 'partner'], [1.5, 'camera']] }),
  } },
  waiting: { dur: 4, variants: {
    sway: (c) => ({ hipX: 0.018 * osc(c.t, 0.28), spine: [0, 0, 0.025 * osc(c.t, 0.28)], head: [0, 0, -0.06 * osc(c.t, 0.28, 0.5)], face: 'soft', gaze: [[0, 'camera'], [1.5, 'question'], [3.0, 'camera']] }),
    behind: (c) => ({ chest: [-0.04, 0.03, 0], hipX: 0.012, head: [-0.02, 0.05, 0.07 + 0.02 * osc(c.t, 0.4)], face: 'soft', gaze: [[0, 'question'], [2.0, 'camera']] }),
    tap: (c) => ({ A: H('chin', { shape: SHAPE.chin.map((v, i) => (i === 1 ? v - 0.12 * Math.max(0, osc(c.t, 1.6)) : v)) }), B: H('across'), head: [0, 0, -0.07], face: 'cool', gaze: [[0, 'camera'], [2.2, 'partner'], [3.2, 'camera']] }),
  } },
  explaining: { dur: 4, talk: true, variants: {
    offer: (c) => ({ A: nudge('offer', [0.05 * bump(c.t, 0.5, 0.9) + 0.03 * bump(c.t, 1.9, 0.9), 0.05 * bump(c.t, 0.5, 0.7) + 0.04 * bump(c.t, 1.9, 0.7), 0.02]), head: [0.03 * bump(c.t, 0.6, 0.5) + 0.03 * bump(c.t, 2.0, 0.5), 0.03 * osc(c.t, 0.35), 0.05], face: 'warm', gaze: [[0, 'camera'], [1.7, 'question'], [2.7, 'camera']] }),
    finger: (c) => ({ A: nudge('indexUp', [0, 0.03 * bump(c.t, 0.6, 0.4) + 0.03 * bump(c.t, 1.6, 0.4), 0.02]), head: [0.04 * bump(c.t, 0.6, 0.45) + 0.04 * bump(c.t, 1.6, 0.45), 0, -0.04], face: 'warm', gaze: [[0, 'camera'], [2.2, 'question'], [3.2, 'camera']] }),
    present: (c) => ({ A: nudge('present', [0.02 * osc(c.t, 0.4), 0.02 * osc(c.t, 0.6), 0]), chest: [0, 0.05, 0], head: [-0.02, 0.05, 0.05], face: 'warm', gaze: [[0, 'question'], [1.4, 'camera'], [3.0, 'question']] }),
    both: (c) => ({ A: nudge('offer', [0.06 * bump(c.t, 0.4, 0.8), 0.05 * bump(c.t, 0.4, 0.8), 0]), B: nudge('offer', [0.06 * bump(c.t, 0.55, 0.8), 0.04 * bump(c.t, 0.55, 0.8), 0]), head: [0.03 * bump(c.t, 0.6, 0.5), 0, 0.07], face: 'warm', gaze: [[0, 'camera'], [2.0, 'question'], [3.0, 'camera']] }),
  } },
  looking_at_partner: { dur: 2.5, variants: {
    glance: () => ({ head: [0, 0, 0.03], face: 'curious', gaze: [[0, 'partner'], [1.8, 'question']] }),
    amused: (c) => ({ head: [0.02, 0, -0.08], spine: [0, -0.03, 0], face: [[0, 'surprisedSoft'], [0.6, 'amused']], gaze: [[0, 'partner'], [2.1, 'camera']], chest: [-0.01 * osc(c.t, 0.5), 0, 0] }),
    warm: () => ({ head: [0.02, 0, 0.09], chest: [0, -0.04, 0], face: 'warm', gaze: 'partner' }),
  } },
  looking_at_question: { dur: 3, variants: {
    read: (c) => ({ head: [-0.01, 0.03 * osc(c.t, 0.3), 0.04], face: 'attentive', gaze: 'question', scan: 1 }),
    lean: () => ({ spine: [0.06, 0, 0], head: [-0.03, 0, -0.06], face: 'attentive', gaze: 'question', scan: 1 }),
  } },
  looking_at_camera: { dur: 2.5, variants: {
    soft: (c) => ({ head: [0.03 * bump(c.t, 0.5, 0.6), 0, 0.05], face: 'soft', gaze: 'camera' }),
    bright: (c) => ({ head: [0, 0, 0.11], hipY: 0.008 * bump(c.t, 0.2, 0.5), chest: [-0.03, 0, 0], face: 'bright', gaze: 'camera' }),
    cool: () => ({ chest: [-0.04, 0.03, 0], head: [-0.04, 0.02, -0.06], face: 'cool', gaze: 'camera' }),
  } },
};
export const PRESET_NAMES = Object.keys(PRESETS);
