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
