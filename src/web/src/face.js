// Face rig (v6): drives the VRoid face morph targets directly instead of the five VRM presets.
//
// Why: the presets are whole-face combos. Stacking them (Joy already closes the eyes into arcs, then
// Blink_L closes one eye again) pushed eyelid vertices past closed, so one eye seemed to vanish (the
// "creepy wink"). Here brows, eyes and mouth are separate channels, and every frame passes through an
// eyelid budget: the total closure of each eye never exceeds 1, blinks shrink when the eyes are already
// smiling, and one eye can never be closed much more than the other (no hard wink, ever).
//
// Inputs (pose.expr): legacy keys (happy, relaxed, surprised, sad, angry, blink, aa/ih/ou/ee/oh) and the
// direct channels below. Named faces (FACES) expand into channels in choreo.evalMove so they blend
// between segments like any other pose key. The rig also smooths channels over time (no expression pops).

// direct channels -> VRoid morph suffix
export const CH = {
  brwJoy: 'BRW_Joy', brwFun: 'BRW_Fun', brwUp: 'BRW_Surprised', brwSad: 'BRW_Sorrow', brwAngry: 'BRW_Angry',
  eyeJoy: 'EYE_Joy', eyeJoyL: 'EYE_Joy_L', eyeJoyR: 'EYE_Joy_R', eyeWide: 'EYE_Surprised', eyeSad: 'EYE_Sorrow', eyeAngry: 'EYE_Angry',
  winkL: 'EYE_Close_L', winkR: 'EYE_Close_R', eyeClose: 'EYE_Close', mthFun: 'MTH_Fun', mthJoy: 'MTH_Joy', mthUp: 'MTH_Up', mthDown: 'MTH_Down', mthSad: 'MTH_Sorrow',
  mthO: 'MTH_Surprised', mthA: 'MTH_A', mthI: 'MTH_I', mthU: 'MTH_U', mthE: 'MTH_E', mthOh: 'MTH_O',
};

// Named expressions. tilt = extra head rotation [x(nod down +), y, z(tilt)], applied by choreo.
// Values were tuned on close-up stills of both models (output/01-backpropagation/qa/faces_v6*.jpg).
export const FACES = {
  neutral: {},
  soft: { brwFun: 0.35, eyeJoy: 0.18, mthFun: 0.42 },                         // soft happy smile
  smile: { brwJoy: 0.45, eyeJoy: 0.3, mthFun: 0.55, mthJoy: 0.12 },           // bright smile, eyes still open
  laugh: { brwJoy: 0.6, eyeJoy: 0.62, mthJoy: 0.55 },                          // brief big laugh (eyes arcs, not shut)
  curious: { brwUp: 0.38, eyeWide: 0.18, mthFun: 0.18, tilt: [0.02, 0, 0.12] },
  thoughtful: { brwSad: 0.28, brwAngry: 0.12, eyeJoy: 0.12, mthDown: 0.12, tilt: [-0.04, 0, -0.1] },
  excited: { brwJoy: 0.6, eyeWide: 0.22, mthJoy: 0.5, mthFun: 0.2, sparkle: 0.6 },
  surprised: { brwUp: 0.85, eyeWide: 0.7, mthO: 0.35 },
  flustered: { brwSad: 0.55, eyeJoy: 0.32, mthFun: 0.2, mthO: 0.12, tilt: [0.05, 0, 0.08] },
  shy: { brwSad: 0.32, eyeJoy: 0.34, mthFun: 0.45, tilt: [0.08, 0, 0.12] },
  playful: { brwFun: 0.45, eyeJoyL: 0.42, eyeJoyR: 0.14, mthFun: 0.6, sparkle: 0.5, tilt: [0, 0, 0.1] }, // replaces the wink
  determined: { brwAngry: 0.42, eyeAngry: 0.16, mthFun: 0.14, tilt: [-0.06, 0, 0] },
  proud: { brwFun: 0.3, brwAngry: 0.12, eyeJoy: 0.24, mthFun: 0.55, tilt: [-0.08, 0, 0.04] },
  relieved: { brwSad: 0.25, eyeJoy: 0.42, mthFun: 0.55, tilt: [0.03, 0, 0.06] },
  amazed: { brwUp: 0.7, eyeWide: 0.5, mthJoy: 0.25, mthO: 0.15, sparkle: 0.8, tilt: [-0.06, 0, 0] },
  aha: { brwUp: 0.6, eyeWide: 0.42, mthJoy: 0.45, sparkle: 0.7 },
  worried: { brwSad: 0.6, eyeSad: 0.25, mthSad: 0.25 },
  pout: { brwSad: 0.38, brwAngry: 0.1, mthU: 0.35, tilt: [0.02, 0, -0.08] },   // cute "hmph" after a stumble
  bright: { brwJoy: 0.35, eyeWide: 0.12, mthFun: 0.55, sparkle: 1.0, tilt: [0, 0, 0.14] }, // ending fairy: bright eyes, no wink
  cool: { brwFun: 0.25, brwAngry: 0.1, eyeJoy: 0.2, mthFun: 0.35, tilt: [-0.03, 0, -0.06] },
  warm: { brwFun: 0.4, eyeJoy: 0.3, mthFun: 0.58 },                            // eye-contact smile toward a member
  // Differentiate Me (duet intimacy). Small, soft values: shyness reads from the lowered gaze and head tilt.
  flirt: { brwFun: 0.5, brwUp: 0.12, eyeJoy: 0.26, mthFun: 0.62, mthUp: 0.12, sparkle: 0.7, tilt: [0.04, 0.1, 0.16] },   // 끼: playful, chin down, head tilt
  wink: { winkR: 1.0, brwFun: 0.5, eyeJoy: 0.22, mthFun: 0.7, sparkle: 0.9, tilt: [0.04, 0.12, 0.18] },                 // right-eye wink (char right)
  winkL: { winkL: 1.0, brwFun: 0.5, eyeJoy: 0.22, mthFun: 0.7, sparkle: 0.9, tilt: [0.04, -0.12, -0.18] },
  giggle: { brwJoy: 0.4, eyeJoy: 0.55, mthFun: 0.5, mthJoy: 0.35, sparkle: 0.5, tilt: [0.08, 0, 0.12] },
  bashful: { brwSad: 0.36, eyeJoy: 0.4, mthFun: 0.38, tilt: [0.12, 0, 0.1] },  // eyes lowered, small embarrassed smile
  tender: { brwFun: 0.3, brwSad: 0.12, eyeJoy: 0.22, mthFun: 0.4 },           // quiet affection, eyes open on the partner
  longing: { brwSad: 0.4, brwUp: 0.12, eyeJoy: 0.08, mthFun: 0.12, mthDown: 0.05 }, // wistful, a little hesitant
  breath: { brwUp: 0.22, eyeWide: 0.1, mthA: 0.1, mthO: 0.05, tilt: [-0.03, 0, 0] }, // soft inhale before meeting the gaze
  flutter: { brwUp: 0.3, brwFun: 0.2, eyeWide: 0.16, mthFun: 0.35, sparkle: 0.45 },  // surprised closeness, then a smile
};

// expand a named face (or a timeline [[t, name], ...] evaluated at local time lt) into channels + tilt
export function faceAt(spec, lt, xf = 0.22) {
  if (!spec) return null;
  if (typeof spec === 'string') return FACES[spec] || FACES.neutral;
  let i = 0;
  for (let k = 0; k < spec.length; k++) if (spec[k][0] <= lt) i = k;
  const a = FACES[spec[i][1]] || {}, nb = spec[i + 1];
  if (!nb) return a;
  const u = Math.max(0, Math.min(1, (lt - (nb[0] - xf)) / xf));
  if (u <= 0) return a;
  const b = FACES[nb[1]] || {}, o = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (k === 'tilt') { const ta = a.tilt || [0, 0, 0], tb = b.tilt || [0, 0, 0]; o.tilt = ta.map((v, j) => v + (tb[j] - v) * u); }
    else o[k] = (a[k] || 0) + ((b[k] || 0) - (a[k] || 0)) * u;
  }
  return o;
}

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export class FaceRig {
  constructor(vrm) {
    this.binds = []; // [{mesh, idx: {suffix: index}}]
    this.extra = [];
    vrm.scene.traverse((o) => {
      if (!o.isMesh || !o.morphTargetDictionary) return;
      const idx = {};
      const names = o.userData.morphNames || [];
      for (const [key, i] of Object.entries(o.morphTargetDictionary)) {
        const name = names[i] || key;
        const m = name.match(/Fcl_(.+)$/); if (m) idx[m[1]] = i;
        if (/EyeExtra_On$/.test(name)) this.extra.push([o, i]);
      }
      if (Object.keys(idx).length) this.binds.push({ mesh: o, idx });
    });
    this.ok = this.binds.length > 0;
    this.cur = {}; // smoothed channel values
    this.sparkle = 0;
  }

  // legacy preset keys -> channels (softened so the eyes stay readable)
  static resolve(e) {
    const o = {};
    const add = (k, v) => { if (v) o[k] = (o[k] || 0) + v; };
    const h = e.happy || 0, r = e.relaxed || 0, s = e.surprised || 0, sd = e.sad || 0, an = e.angry || 0;
    add('brwJoy', 0.55 * h); add('eyeJoy', 0.36 * h + 0.22 * Math.max(0, h - 0.75)); add('mthFun', 0.5 * h); add('mthJoy', 0.45 * Math.max(0, h - 0.45));
    add('brwFun', 0.45 * r); add('eyeJoy', 0.2 * r); add('mthFun', 0.4 * r);
    add('brwUp', 0.85 * s); add('eyeWide', 0.65 * s); add('mthO', 0.3 * s);
    add('brwSad', 0.7 * sd); add('eyeSad', 0.35 * sd); add('mthSad', 0.4 * sd);
    add('brwAngry', 0.6 * an); add('eyeAngry', 0.25 * an);
    // the old one-eye wink keys never close an eye any more: they become a soft asymmetric smile
    if (e.blinkLeft) { add('eyeJoyL', 0.4 * e.blinkLeft); add('eyeJoyR', 0.12 * e.blinkLeft); }
    if (e.blinkRight) { add('eyeJoyR', 0.4 * e.blinkRight); add('eyeJoyL', 0.12 * e.blinkRight); }
    add('eyeClose', e.blink || 0);
    // singing visemes
    add('mthA', e.aa); add('mthI', e.ih); add('mthU', e.ou); add('mthE', e.ee); add('mthOh', e.oh);
    for (const k of Object.keys(CH)) if (e[k] !== undefined && !['eyeClose'].includes(k)) add(k, e[k]);
    if (e.sparkle) o.sparkle = e.sparkle;
    return o;
  }

  update(expr, dt) {
    if (!this.ok) return;
    const tgt = FaceRig.resolve(expr || {});
    // smooth expressive channels (blink and visemes stay fast)
    const fast = new Set(['eyeClose', 'winkL', 'winkR', 'mthA', 'mthI', 'mthU', 'mthE', 'mthOh']);
    const a = 1 - Math.exp(-dt * 14), af = 1 - Math.exp(-dt * 40);
    for (const k of new Set([...Object.keys(CH), ...Object.keys(this.cur)])) {
      const v = clamp(tgt[k] || 0), c = this.cur[k] || 0;
      this.cur[k] = c + (v - c) * (fast.has(k) ? af : a);
    }
    const w = { ...this.cur };
    // --- mouth: visemes override smile shapes, so the smile relaxes while singing ---
    const open = clamp((w.mthA || 0) + (w.mthI || 0) + (w.mthU || 0) + (w.mthE || 0) + (w.mthOh || 0));
    for (const k of ['mthFun', 'mthJoy', 'mthO', 'mthSad', 'mthDown', 'mthUp']) w[k] = (w[k] || 0) * (1 - 0.65 * open);
    const ms = (w.mthFun || 0) + (w.mthJoy || 0) + (w.mthO || 0) + (w.mthSad || 0);
    if (ms > 0.85) for (const k of ['mthFun', 'mthJoy', 'mthO', 'mthSad']) w[k] = (w[k] || 0) * 0.85 / ms;
    // --- eyelid budget (the wink fix) ---
    const both = clamp(w.eyeJoy || 0);
    let jl = clamp(both + (w.eyeJoyL || 0)), jr = clamp(both + (w.eyeJoyR || 0));
    jl = Math.min(jl, 0.7); jr = Math.min(jr, 0.7);                       // happy arcs, never fully shut
    if (Math.abs(jl - jr) > 0.3) { const m = (jl + jr) / 2, sg = Math.sign(jl - jr); jl = m + sg * 0.15; jr = m - sg * 0.15; }
    // a real wink (owner 2026-12-16): one eye closes on its own Close_L/R shape and that eye's smile arc is removed
    // first, so the lid never stacks Joy + Close (the v6 collapse); the open eye keeps its smile
    const wl = clamp(w.winkL || 0), wr = clamp(w.winkR || 0);
    jl *= 1 - wl; jr *= 1 - wr;
    const shape = clamp((w.eyeSad || 0) * 0.6 + (w.eyeAngry || 0) * 0.6);
    const lidL = jl + shape, lidR = jr + shape, lid = Math.max(lidL, lidR);
    const blink = (w.eyeClose || 0) * clamp(1 - lid);                      // blink only fills what is left
    const wide = (w.eyeWide || 0) * (1 - (w.eyeClose || 0)) * clamp(1 - lid * 1.4);
    const sum = Math.max(1, lid + blink);
    // VRoid Joy_L/Joy_R are per eye; express the shared part through Joy so both lids match exactly
    const common = Math.min(jl, jr);
    const out = {
      EYE_Joy: common / sum, EYE_Joy_L: (jl - common) / sum, EYE_Joy_R: (jr - common) / sum, EYE_Close: blink / sum,
      EYE_Surprised: wide, EYE_Sorrow: (w.eyeSad || 0) * 0.6 / sum, EYE_Angry: (w.eyeAngry || 0) * 0.6 / sum,
    };
    if (wl > 0) out.EYE_Close_L = Math.max(0, wl * 0.96 - out.EYE_Close - out.EYE_Joy - out.EYE_Joy_L);
    if (wr > 0) out.EYE_Close_R = Math.max(0, wr * 0.96 - out.EYE_Close - out.EYE_Joy - out.EYE_Joy_R);
    for (const k of ['brwJoy', 'brwFun', 'brwUp', 'brwSad', 'brwAngry', 'mthFun', 'mthJoy', 'mthUp', 'mthDown', 'mthSad', 'mthO', 'mthA', 'mthI', 'mthU', 'mthE', 'mthOh']) out[CH[k]] = clamp(w[k] || 0);
    // brows: keep the combined displacement moderate (stacked brow shapes distort the forehead)
    const bs = out.BRW_Joy + out.BRW_Fun + out.BRW_Surprised + out.BRW_Sorrow + out.BRW_Angry;
    if (bs > 1) for (const k of ['BRW_Joy', 'BRW_Fun', 'BRW_Surprised', 'BRW_Sorrow', 'BRW_Angry']) out[k] /= bs;
    for (const { mesh, idx } of this.binds) {
      const inf = mesh.morphTargetInfluences;
      for (const [suf, i] of Object.entries(idx)) inf[i] = 0;
      for (const [suf, v] of Object.entries(out)) if (idx[suf] !== undefined) inf[idx[suf]] = v;
    }
    // eye sparkle (VRoid EyeExtra highlight), faded smoothly
    const sp = clamp(tgt.sparkle || 0);
    this.sparkle += (sp - this.sparkle) * a;
    // VRoid EyeExtra is a dark '>_<' overlay on these models (looks broken in close-ups): keep it off.
    // Sparkle is drawn as a small star glint by fx.js instead.
    for (const [m, i] of this.extra) m.morphTargetInfluences[i] = 0;
    this.last = out;
  }
}
