// Authored one-shot actions for the duet. Local seconds match the apparatus cues.
const clamp = (value) => Math.min(1, Math.max(0, value));
const ease = (u) => {
  const x = clamp(u);
  return x * x * (3 - 2 * x);
};
const ramp = (t, start, end) => ease((t - start) / (end - start));
const mix = (a, b, u) => a.map((value, i) => value + (b[i] - value) * u);
const open = [.25, .10, .16, .22, .28];
const soft = [.37, .28, .40, .49, .56];
const point = [.70, 0, 1, 1, 1];

export function applyPVActing(pose, cue, t) {
  const { action, side = 1, start = 0, hit = .43, hold = .76, end = 1.3 } = cue;
  const arrive = ramp(t, start, hit);
  const release = ramp(t, hold, end);
  const amount = arrive * (1 - release);
  const nearHand = side === 1 ? 'hl' : 'hr';
  const nearFingers = side === 1 ? 'hsL' : 'hsR';
  const hand = (target, fingers, weight = amount) => {
    pose[nearHand] = mix(pose[nearHand], [side * target[0], target[1], target[2]], weight);
    pose[nearFingers] = mix(pose[nearFingers], fingers, weight);
  };

  if (action === 'inspect') {
    pose.spine = [.19 * amount, side * .20 * amount, -side * .045 * amount];
    pose.chest = [.06 * amount, side * .10 * amount, 0];
    pose.head = [.15 * amount, side * .35 * amount, side * .042 * amount];
    pose.hipY -= .026 * amount;
    pose.hipX += side * .033 * amount;
  } else if (action === 'recoil') {
    const ready = ramp(t, start - .38, start) * (1 - arrive);
    pose.spine = [.16 * ready - .18 * amount, side * (.20 * ready + .19 * amount), side * .035 * amount];
    pose.chest = [.045 * ready - .14 * amount, side * .12 * amount, 0];
    pose.head = [.18 * ready - .12 * amount, side * (.36 * ready + .25 * amount), -side * .06 * amount];
    pose.hipY += .030 * amount - .022 * ready;
    pose.hipX -= side * .045 * amount;
    hand([.34, -.49, .39], open);
  } else if (action === 'offer' || action === 'guide') {
    const trace = ramp(t, hit, hold);
    const handHeight = action === 'guide' ? -.49 + .27 * trace : -.33;
    hand([.26, handHeight, .53], open);
    pose.spine = [.06 * amount, side * .22 * amount, 0];
    pose.head = [(action === 'guide' ? .14 - .28 * trace : .09) * amount, side * .33 * amount, 0];
    pose.hipX += side * .028 * amount;
  } else if (action === 'collar') {
    hand([-.05, -.25 - .11 * ramp(t, hit, hold), .33], soft);
    pose.chest = [.045 * amount, side * .12 * amount, 0];
    pose.head = [.15 * amount, side * .13 * amount, -side * .08 * amount];
  } else if (action === 'acknowledge') {
    const nod = ramp(t, hit, hit + .17) * (1 - ramp(t, hit + .17, hit + .44));
    pose.spine = [0, side * .17 * amount, 0];
    pose.neck = [0, side * .15 * amount, 0];
    pose.head = [.16 * nod, side * .56 * amount, -side * .09 * amount];
  } else if (action === 'lensPoint') {
    if (t <= start - .25 || t >= end) return pose;
    const anticipate = ramp(t, start - .25, start) * (1 - arrive);
    hand([.16, -.44, .36], soft, anticipate);
    hand([.05, -.14, .88], point);
    pose.lensPoint = { side: side === 1 ? "L" : "R", amount };
    const turn = side * amount;
    pose.hipY -= .025 * anticipate;
    pose.hipX -= .04 * turn;
    pose.spine = [.07 * amount, -.08 * turn, .025 * turn];
    pose.chest = [-.03 * amount, -.11 * turn, .032 * turn];
    pose.head = [-.045 * amount, .07 * turn, -.04 * turn];
    pose.wrist = .045 + .055 * (1 - amount);
  } else if (action === 'work') {
    pose.spine = [.16 * amount, side * .11 * amount, 0];
    pose.chest = [.035 * amount, side * .10 * amount, 0];
    pose.head = [.18 * amount, side * .23 * amount, 0];
    pose.hipY -= .026 * amount;
    pose.hipX += side * .028 * amount;
  }
  return pose;
}

// Shoulder-relative wrist targets. A vertical stem and cupped hand for P,
// two peace signs, parallel forearms, an arch, a diagonal kick-out and a T.
const peace = [.72, 0, 0, 1, 1];
const cup = [.5, .36, .42, .5, .55];
const letters = [
  [[-.104, .018, .54], [.16, -.21, .49], cup, point],
  [[.19, .16, .44], [-.19, .16, .44], peace, peace],
  [[-.22, .025, .58], [.22, -.22, .58], open, open],
  [[-.042, -.10, .49], [.042, -.10, .49], cup, cup],
  [[.26, -.44, .54], [.18, -.13, .51], point, point],
  [[-.16, -.07, .58], [.16, -.32, .49], open, point],
];

// Formula rap uses short, held silhouettes. Each pose has two wrist targets,
// two finger shapes and two elbow guides, in the same order as the chant.
const downL = [-.12, -.95, -.12], downR = [.12, -.95, -.12];
const flatL = [1, .02, -.12], flatR = [-1, .02, -.12];
const formulaShapes = {
  Q: [[-.12, -.24, .55], [.12, .01, .55], cup, cup, flatL, flatR],
  m: [[.07, -.33, .55], [-.07, -.33, .55], cup, cup, [.8,.24,-.1], [-.8,.24,-.1]],
  c: [[-.12, .01, .52], [.09, -.33, .57], cup, open, flatL, flatR],
  delta: [[-.116, -.11, .53], [.116, -.11, .53], point, point, [.52,-.83,-.14], [-.52,-.83,-.14]],
  T: [...letters[5], flatL, downR],
  W: [[-.085, .02, .49], [.085, .02, .49], peace, peace, downL, downR],
  P: [...letters[0], [.64,-.22,-.12], downR],
  V: [...letters[1], downL, downR],
  // Owner 2026-12-15 additions. U: parallel upright forearms, palms facing.
  U: [[-.035, -.10, .47], [.035, -.10, .47], open, open, downL, downR],
  equals: [...letters[2], flatL, flatR],
  // One forearm across the chest; the other hand drops to the hip.
  minus: [[-.21, -.09, .58], [-.03, -.46, .50], open, soft, flatL, downR],
  over: [[-.22, .03, .58], [-.03, -.46, .50], open, soft, flatL, downR],
  // Level ring of both arms in front of the chest.
  zero: [[-.15, -.02, .52], [.15, -.02, .52], cup, cup, [.75, -.55, -.15], [-.75, -.55, -.15]],
};

// Steps that include "rest" enter from and return to the groove.
function softFormula(pose, steps, t) {
  const signs = steps.filter(([, symbol]) => symbol !== 'rest');
  let active = steps[0][1] === 'rest' ? 0 : 1;
  let shape = formulaShapes[signs[0][1]];
  let resting = active === 0;
  for (const [i, [hit, symbol]] of steps.entries()) {
    if (symbol === 'rest') {
      if (i > 0) active *= 1 - ramp(t, hit - .05, hit + .30);
      resting = true;
      continue;
    }
    if (resting) active += (1 - active) * ramp(t, hit - .32, hit - .02);
    resting = false;
    const u = ramp(t, hit - .155, hit);
    shape = shape.map((part, j) => mix(part, formulaShapes[symbol][j], u));
  }
  for (const [i, key] of ['hl', 'hr', 'hsL', 'hsR', 'pl', 'pr'].entries()) {
    pose[key] = mix(pose[key], shape[i], active);
  }
  // Entering or leaving a sign, lead the wrists and elbows forward so the
  // straight blend to a hanging arm never swings the upper arm backward.
  const arc = Math.sin(Math.PI * active);
  pose.hl = [pose.hl[0], pose.hl[1], pose.hl[2] + .22 * arc];
  pose.hr = [pose.hr[0], pose.hr[1], pose.hr[2] + .22 * arc];
  pose.pl = [pose.pl[0], pose.pl[1], pose.pl[2] + .35 * arc];
  pose.pr = [pose.pr[0], pose.pr[1], pose.pr[2] + .35 * arc];
  for (const [hit, symbol] of signs) {
    // A small knee accent lands each sign.
    const dip = ramp(t, hit - .14, hit) * (1 - ramp(t, hit, hit + .2));
    pose.hipY -= (symbol === 'delta' ? .04 : .022) * dip * active;
  }
}

function formulaDance(pose, steps, t) {
  if (steps.some(([, symbol]) => symbol === 'rest')) return softFormula(pose, steps, t);
  const [first, sign] = steps[0];
  const weight = ramp(t, first - .26, first);
  let shape = formulaShapes[sign];
  for (const [hit, symbol] of steps.slice(1)) {
    const u = ramp(t, hit - .155, hit);
    shape = shape.map((part, i) => mix(part, formulaShapes[symbol][i], u));
  }
  // Keep the forearms in front of the chest during the T-to-W pickup.
  const ready = [[.04, -.47, .54], [-.04, -.47, .54], soft, soft, downL, downR];
  for (const [i, key] of ['hl', 'hr', 'hsL', 'hsR', 'pl', 'pr'].entries()) {
    pose[key] = mix(ready[i], shape[i], weight);
  }
  const delta = steps.find(([, symbol]) => symbol === 'delta')[0];
  const dip = ramp(t, delta - .18, delta) * (1 - ramp(t, delta, delta + .23));
  pose.hipY -= .045 * dip;
  pose.head[0] += .085 * dip;
}

// Full-body answer to the finger chant. The torso is the upright stroke.
// Gather before opening the arms and recover the diagonal into a level T.
function bodyChant(pose, t, seg) {
  const [p, v, equals, n, r, tee] = seg.pvLetters;
  const arch = [-.235, .83, .19], stem = [.01, .93, .21];
  const wide = [.65, .70, .20], bar = [.94, .02, .22];
  const mirror = ([x,y,z]) => [-x,y,z];
  const outside = [.88, -.18, -.28], high = [.9, .34, -.28];
  // arrival, left/right targets, elbow guides, knee drop, lean
  const keys = [
    [p, arch, mirror(stem), high, mirror(outside), .02, -.06],
    [v - .22, arch, mirror(stem), high, mirror(outside), .09, -.09],
    [v + .07, wide, mirror(wide), outside, mirror(outside), 0, 0],
    [equals + .035, ...letters[2].slice(0, 2), flatL, flatR, .105, 0],
    [n + .04, arch, mirror(arch), high, mirror(high), .055, 0],
    [r + .025, arch, mirror(stem), high, mirror(outside), .075, -.15],
    [tee + .05, bar, mirror(bar), outside, mirror(outside), .01, 0],
  ];
  let [, l, h, pl, pr, drop, lean] = keys[0];
  for (const [hit, a, b, c, d, y, z] of keys.slice(1)) {
    const u = ramp(t, hit - .275, hit);
    l = mix(l, a, u);
    h = mix(h, b, u);
    pl = mix(pl, c, u);
    pr = mix(pr, d, u);
    drop += (y - drop) * u;
    lean += (z - lean) * u;
  }
  // Fold back in before the cut to the much closer duet marks.
  const fold = ramp(t, seg.t1 - .25, seg.t1);
  pose.hl = mix(l, [.04, -.35, .57], fold);
  pose.hr = mix(h, [-.04, -.35, .57], fold);
  pose.pl = mix(pl, downL, fold);
  pose.pr = mix(pr, downR, fold);
  pose.hsL = pose.hsR = open;
  pose.hipY -= drop;
  pose.spine[2] += lean * seg.pvBody;
  pose.head[2] -= lean * seg.pvBody * .6;
}

export function dancePV(pose, { t, b, seg }) {
  // Pose defaults share their neutral arrays across characters and frames.
  pose.spine = pose.spine.slice();
  pose.chest = pose.chest.slice();
  pose.head = pose.head.slice();
  const chant = seg.pvLetters;
  // The half-time sway runs across cuts. Add a quick rebound on alternate
  // backbeats and settle only in the last half-second of the outro.
  const phase = Math.PI * b;
  const weight = seg.pvGroove * (1 - ramp(t, 56.7, 57.2));
  const strength = weight * (.92 + .08 * Math.cos(phase * .5));
  const swing = Math.cos(phase) * strength;
  const follow = Math.cos(phase - .48) * strength;
  const pulse = (.5 + .5 * Math.cos(2 * phase)) * weight;
  pose.hipX += .087 * swing;
  pose.hipY -= .043 * pulse + .012 * weight;
  pose.hipRot = [.025 * pulse, .19 * swing, -.115 * swing];
  pose.spine[1] -= .146 * follow;
  pose.spine[2] += .172 * follow;
  pose.chest[2] += .043 * follow;
  pose.head[0] += .054 * pulse;
  pose.head[2] -= .074 * Math.cos(phase - .8) * strength;
  if (seg.pvBody) return bodyChant(pose, t, seg);
  if (seg.pvFormula) formulaDance(pose, seg.pvFormula, t);
  const definitions = seg.pvDefinitions;
  if (!chant && !definitions) return;

  // Each key is [arrival, letter shape]. Keep the same silhouettes on the
  // Korean definitions, with a second T accent on the final sung syllable.
  const keys = [];
  if (chant) {
    const [p, v, equals, n, r, end] = chant;
    // Only the opening needs anticipation for the very short equals syllable.
    const barsAt = n - equals < .25 ? equals - .27 : equals + .03;
    keys.push([p, 0], [v + .04, 1], [barsAt, 2], [n + .08, 3], [r + .03, 4], [end + .04, 5]);
  }
  if (definitions) {
    const [p, v, n, temp, tee] = definitions;
    keys.push([p + .11, 0], [Math.min(v + .02, n - .17), 1], [n + .07, 3], [temp + .09, 5]);
    const accent = ramp(t, tee - .26, tee) * (1 - ramp(t, tee, tee + .26));
    pose.hipY -= .036 * accent;
    pose.chest[0] -= .065 * accent;
  }
  // Turn the forearm across the chest by lifting the elbow, keeping wrists neutral.
  const bars = [[.68, 0], [0, 0], [1, 1], [.44, .44], [0, 0], [1, 0]];
  let [left, right] = bars[0];
  let shape = letters[0];
  for (let i = 1; i < keys.length; i++) {
    const [hit, index] = keys[i];
    const u = ramp(t, hit - (index === 2 ? .32 : .19), hit);
    [left, right] = mix([left, right], bars[index], u);
    shape = shape.map((a, j) => mix(a, letters[index][j], u));
  }
  // Keep the T through the cut. The segment blend carries it straight into P.
  const armWeight = !definitions ? 1 : chant ? 1 - ramp(t, 5.87, 6.46)
    : 1 - ramp(t, seg.t1 - .29, seg.t1);
  for (const [i, key] of ['hl', 'hr', 'hsL', 'hsR'].entries()) {
    pose[key] = mix(pose[key], shape[i], armWeight);
  }
  const pole = (s, bar) => mix([-.12 * s, -.95, -.12], [s, .02, -.12], bar);
  pose.pl = mix(pose.pl, pole(1, left), armWeight);
  pose.pr = mix(pose.pr, pole(-1, right), armWeight);
}

// Applied after shot blending so planted feet and wrist orientation share one clock.
export function accentLyric(pose, { t, seg }, cue) {
  const { side, rise, peak, sweep, reverse, finish, two, run } = cue;
  const reach = (s, target, fingers, pole, w) => {
    const left = s > 0;
    const hand = left ? 'hl' : 'hr', elbow = left ? 'pl' : 'pr', curl = left ? 'hsL' : 'hsR';
    pose[hand] = mix(pose[hand], [s * target[0], target[1], target[2]], w);
    // A straight blend from a hanging arm to the cheek or overhead can
    // pass through the shoulder. Lead the wrist forward on the way up/down.
    const arc = Math.sin(Math.PI * w);
    pose[hand][2] += arc * (target[1] > 0 ? .42 : .105);
    pose[elbow] = mix(pose[elbow], [s * pole[0], pole[1], pole[2]], w);
    pose[elbow][2] += .42 * arc;
    pose[curl] = mix(pose[curl], fingers, w);
  };
  if (rise) {
    const up = ramp(t, rise - .32, rise + .05) * (1 - ramp(t, peak - .05, peak + .34));
    reach(-side, [.24, .92, .26], point, [.6, -.4, -.6], up);
    pose.hipY -= .052 * Math.sin(Math.PI * up);
    pose.spine = mix(pose.spine, [-.04, side * .08, -side * .085], up);
    pose.head = mix(pose.head, [-.18, -side * .16, 0], up);

    const level = ramp(t, sweep - .33, sweep) * (1 - ramp(t, finish - .16, seg.t1));
    const cut = 2 * (ramp(t, sweep, reverse) - ramp(t, reverse, finish)) - 1;
    const x = .04 + .31 * cut;
    reach(side, [x, -.16, Math.sqrt(.88 - x*x)], [0, 0, 0, 0, 0], [.92, -.39, -.2], level);
    pose.flatHand = { side: side > 0 ? 'L' : 'R', level };
    pose.hipX += side * .047 * cut * level;
    pose.chest = mix(pose.chest, [0, side * .18 * cut, 0], level);
  } else if (two) {
    const hit = ramp(t, two - .29, two + .035) * (1 - ramp(t, finish - .10, Math.min(seg.t1, finish + .25)));
    const s = cue.outside ? -side : side;
    pose.cheekV = { side: s > 0 ? 'L' : 'R', hit };
    reach(s, [.03, .04, .39], peace, [.28, -.95, -.24], hit);
    pose.head = mix(pose.head, [.03, 0, -s * .105], hit);
    pose.spine = mix(pose.spine, [0, 0, s * .06], hit);
    pose.hipX -= s * .048 * hit;
    pose.hipY -= .038 * Math.sin(Math.PI * hit);
  } else if (run) {
    // Alternating high knees with the opposite hand driving forward. With a
    // rate the run continues across the cut into the 3/2 k_B T close-up.
    const begin = cue.from ?? seg.t0;
    const weight = cue.rate
      ? ramp(t, begin, Math.max(begin + .05, run - .06)) * (1 - ramp(t, finish - .15, finish))
      : ramp(t, seg.t0, run - .06) * (1 - ramp(t, finish - .15, seg.t1));
    const step = cue.rate ? cue.rate * Math.max(0, t - (run - .15))
      : 3 * clamp((t - (run - .15)) / (finish - run + .15));
    const stride = side * Math.sin(Math.PI * step);
    const lift = stride * stride;
    for (const s of [1, -1]) {
      const foot = pose.feet[s > 0 ? 'L' : 'R'];
      if (stride * s > 0) {
        foot[1] += .265 * lift;
        foot[2] += .15 * lift;
        foot[3] += .28 * lift;
      }
      const pump = -s * stride;
      reach(s, [.10, -.37 + .29 * pump, .46 + .19 * pump], [.65,.76,.80,.84,.88], [.46,-.7,-.25], weight);
    }
    pose.hipX -= .061 * stride * weight;
    pose.hipY -= (.064 - .055 * lift) * weight;
    pose.spine = [.19 * weight, .18 * stride * weight, .06 * stride * weight];
    pose.head = [-.12 * weight, -.12 * stride * weight, 0];
  }
}
