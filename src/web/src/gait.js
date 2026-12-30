// Continuous walking for choreography segments (opt-in moves 'travel' and 'pivot').
// The older walk/goto moves derive the root from the feet, so the body stops between steps. Here the body follows an
// arc-length path at a steady speed, and each foot is planted on that path and stays fixed (position and yaw) until its
// next swing. Everything is a pure function of time: seeking to a frame equals playing up to it.
//   travel: { path: [[x,z],...], rollIn, rollOut, endYaw, cadence }   the first path point defaults to the current position
//           rollIn/rollOut: already moving at the segment start / still moving at its end (cut into or out of a walk)
//           roll: 0..1 how far the foot tips at heel strike and toe-off (1 = released songs; about 0.3 keeps the sole planted)
//   pivot:  { yawTo }   turn on the spot with small alternating steps
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const lerp = (a, b, u) => a + (b - a) * u;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function roundPath(pts, it = 4) { // cut corners (keeps the ends), about 0.55 m radius
  const R = 0.62, P = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const ra = Math.min(R, la / 2) / la, rc = Math.min(R, lc / 2) / lc, p = [lerp(b[0], a[0], ra), lerp(b[1], a[1], ra)], q = [lerp(b[0], c[0], rc), lerp(b[1], c[1], rc)];
    for (let k = 0; k <= 10; k++) { const u = k / 10, v = 1 - u; P.push([v * v * p[0] + 2 * u * v * b[0] + u * u * q[0], v * v * p[1] + 2 * u * v * b[1] + u * u * q[1]]); }
  }
  P.push(pts[pts.length - 1]); return P;
}
export class PathCurve {
  constructor(pts) { this.p = roundPath(pts); this.d = [0]; for (let i = 1; i < this.p.length; i++) this.d.push(this.d[i - 1] + Math.hypot(this.p[i][0] - this.p[i - 1][0], this.p[i][1] - this.p[i - 1][1])); this.len = this.d[this.d.length - 1]; }
  at(s) { // extrapolates along the end tangents
    const { p, d } = this; let i = 1; while (i < p.length - 1 && d[i] < s) i++;
    const u = (s - d[i - 1]) / Math.max(1e-6, d[i] - d[i - 1]); return [lerp(p[i - 1][0], p[i][0], u), lerp(p[i - 1][1], p[i][1], u)];
  }
  yaw(s) { const a = this.at(s - 0.22), b = this.at(s + 0.3); return Math.atan2(b[0] - a[0], b[1] - a[1]); }
}

export function planTravel(s, P, stc, beat) {
  const pts = s.path.map((q) => q.slice()); if (!s.at && !s.rollIn) pts.unshift(P.cur.pos.slice());
  const C = new PathCurve(pts), T = s.t1 - s.t0, n = Math.max(1, Math.round(T / (s.cadence || beat))), h = T / n;
  const acc = 1.3 * h, a0 = s.rollIn ? 0 : acc, a1 = s.rollOut ? 0 : acc, t1 = s.rollOut ? T : T - 0.7 * h; // arrive a little early so the last foot can close
  const v = C.len / (t1 - a0 / 2 - a1 / 2);
  const arc = (t) => { const x = t - s.t0; if (x < 0) return s.rollIn ? v * x : 0; if (x > t1) return s.rollOut ? C.len + v * (x - t1) : C.len;
    if (x < a0) return v * x * x / (2 * a0); if (x > t1 - a1) { const y = t1 - x; return C.len - v * y * y / (2 * a1 || 1); } return v * (x - a0 / 2); };
  const y0 = s.rollIn ? null : P.cur.yaw, yEnd = s.endYaw;
  const yaw = (t) => { const q = arc(t); let y = C.yaw(q);
    if (y0 !== null) y = y0 + wrap(y - y0) * smooth((t - s.t0) / (1.6 * h));
    if (yEnd !== undefined) y = y + wrap(yEnd - y) * smooth((t - (s.t1 - 1.8 * h)) / (1.7 * h)); return y; };
  const ev = [], sw = 0.74 * h, first = s.first === 'L' ? 1 : 0; // even k = first foot
  const w = stc * 0.8;
  const plant = (k) => { const tk = s.t0 + k * h, q = arc(tk + h * 0.5), y = s.rollIn || k > 0 ? yaw(tk + h * 0.35) : P.cur.yaw, side = (k + first) & 1 ? 'L' : 'R';
    const c = C.at(q), sg = side === 'L' ? 1 : -1, ww = lerp(stc, w, Math.min(1, (arc(tk + h) - arc(tk)) / 0.3)); return { k, tk, side, yaw: y, p: [c[0] + Math.cos(y) * ww * sg, c[1] - Math.sin(y) * ww * sg] }; };
  const prev = { L: null, R: null };
  if (!s.rollIn) for (const side of ['L', 'R']) prev[side] = { p: P.cur[side].slice(), yaw: P.cur.yaw };
  else for (const k of [-2, -1]) { const q = plant(k); prev[q.side] = q; }
  for (let k = s.rollIn ? 0 : 1; k <= n + (s.rollOut ? 2 : 0); k++) {
    const q = plant(k); if (!s.rollOut && k >= n - 1) q.yaw = yaw(s.t1), q.p = (() => { const c = C.at(C.len), sg = q.side === 'L' ? 1 : -1; return [c[0] + Math.cos(q.yaw) * stc * sg, c[1] - Math.sin(q.yaw) * stc * sg]; })();
    const f = prev[q.side], dist = Math.hypot(q.p[0] - f.p[0], q.p[1] - f.p[1]);
    ev.push({ side: q.side, t0: q.tk - sw, t1: q.tk, from: f.p, to: q.p, y0: f.yaw, y1: f.yaw + wrap(q.yaw - f.yaw), lift: 0.035 + 0.05 * Math.min(1, dist / 0.8), roll: Math.min(1, dist / 0.7) * (s.roll ?? 1) });
    prev[q.side] = q;
  }
  const info = { kind: 'travel', t0: s.t0, rollIn: !!s.rollIn, ev, init: prev0(s, P, plant), root: (t) => C.at(arc(t)), yaw, h, speed: v, stride: v * h, amp: (t) => Math.min(1, (arc(t + 0.05) - arc(t - 0.05)) / 0.1 / Math.max(0.1, v)) * Math.min(1, v * h / 0.5),
    phase: (t) => Math.cos(Math.PI * ((t - s.t0) / h + first)), end: C.at(C.len), endYaw: yaw(s.t1), len: C.len };
  return info;
}
function prev0(s, P, plant) { if (!s.rollIn) return { L: { p: P.cur.L.slice(), yaw: P.cur.yaw }, R: { p: P.cur.R.slice(), yaw: P.cur.yaw } }; const a = plant(-2), b = plant(-1); return { [a.side]: a, [b.side]: b }; }

export function planPivot(s, P, stc) {
  const y0 = P.cur.yaw, d = s.dir ? (() => { let q = wrap(s.yawTo - y0); if (Math.sign(q) !== Math.sign(s.dir)) q += Math.sign(s.dir) * 2 * Math.PI; return q; })() : wrap(s.yawTo - y0);
  const c = P.cur.pos.slice(), T = s.t1 - s.t0, n = Math.max(2, Math.ceil(Math.abs(d) / 0.62) + 1), h = T / n;
  const yaw = (t) => y0 + d * smooth((t - s.t0) / (T * 0.96)), ev = [], prev = { L: { p: P.cur.L.slice(), yaw: y0 }, R: { p: P.cur.R.slice(), yaw: y0 } };
  const init = { L: { ...prev.L }, R: { ...prev.R } };
  let side = d > 0 ? 'L' : 'R'; // the foot on the turning side opens first
  for (let k = 0; k < n; k++) {
    const a = s.t0 + k * h, b = a + h * 0.85, y = k >= n - 2 ? y0 + d : y0 + d * smooth((b + h * 0.6 - s.t0) / (T * 0.96)), sg = side === 'L' ? 1 : -1;
    const p = [c[0] + Math.cos(y) * stc * sg, c[1] - Math.sin(y) * stc * sg];
    ev.push({ side, t0: a, t1: b, from: prev[side].p, to: p, y0: prev[side].yaw, y1: y, lift: 0.045, roll: 0.25 }); prev[side] = { p, yaw: y }; side = side === 'L' ? 'R' : 'L';
  }
  return { kind: 'pivot', ev, init, root: () => c, yaw, h, speed: 0, stride: 0, amp: () => 0.12, phase: (t) => Math.cos(Math.PI * (t - s.t0) / h), end: c, endYaw: y0 + d };
}

// push the plan's steps into the shared FootPlan (footstep effects, following segments)
export function commit(info, P) {
  // cut into a walk: the segment's own teleport event sits at t0, so state both feet again just after it
  if (info.rollIn) for (const sd of ['L', 'R']) { let q = info.init[sd].p; for (const e of info.ev) if (e.side === sd && e.t1 <= info.t0 + 1e-6) q = e.to; P.events.push({ t0: info.t0 + 5e-4, t1: info.t0 + 1e-3, side: sd, from: q, to: q, lift: 0 }); }
  for (const e of info.ev) if (!info.rollIn || e.t1 > info.t0 + 1e-6) P.events.push({ t0: e.t0, t1: e.t1, side: e.side, from: e.from, to: e.to, lift: e.lift });
  P.events.sort((a, b) => a.t0 - b.t0);
  for (const sd of ['L', 'R']) { const l = info.ev.filter((e) => e.side === sd).pop(); P.cur[sd] = (l ? l.to : info.init[sd].p).slice(); }
  P.cur.pos = info.end.slice();
}
const BALL = 0.125; // ankle to ball of the foot
export function footState(info, side, t) {
  let cur = info.init[side], next = null, last = null;
  for (const e of info.ev) { if (e.side !== side) continue; if (t >= e.t1) { last = e; cur = { p: e.to, yaw: e.y1 }; } else { next = e; break; } }
  if (next && t >= next.t0) {
    const u = (t - next.t0) / (next.t1 - next.t0), k = u * u * (3 - 2 * u) * 0.75 + u * 0.25;
    const pitch = next.roll * (u < 0.45 ? lerp(-0.62, 0.05, smooth(u / 0.45)) : lerp(0.05, 0.24, smooth((u - 0.45) / 0.5)));
    return { p: [lerp(next.from[0], next.to[0], k), lerp(next.from[1], next.to[1], k)], y: Math.sin(Math.PI * Math.min(1, u * 1.02)) ** 0.9 * next.lift + (pitch < 0 ? Math.sin(-pitch) * BALL * (1 - u) : 0), pitch, yaw: lerp(next.y0, next.y1, smooth(u)), swing: u };
  }
  let pitch = 0; const h = info.h;
  if (next) { const u = 1 - (next.t0 - t) / (0.34 * h); if (u > 0) pitch = -0.62 * next.roll * u * u; }      // heel rises before the foot leaves
  if (last && t - last.t1 < 0.16 * h) pitch = 0.24 * last.roll * (1 - (t - last.t1) / (0.16 * h));            // heel strike, foot rolls flat
  return { p: cur.p, y: pitch < 0 ? Math.sin(-pitch) * BALL : 0, pitch, yaw: cur.yaw, swing: -1 };
}
export function lowerGait(info, t, leg) {
  const root = info.root(t), yaw = info.yaw(t), a = info.amp(t), L = footState(info, 'L', t), R = footState(info, 'R', t);
  const S = info.stride * a, D = leg - Math.sqrt(Math.max(0.2, leg * leg - (0.55 * S) ** 2)) + 0.02 * a; // hips lowest at heel strike, highest at mid-stance
  const c2 = info.kind === 'travel' ? 0.5 + 0.5 * Math.cos(2 * Math.PI * ((t - info.t0) / info.h - 0.12)) : 0.5;
  const drop = D * (0.45 + 0.55 * c2);
  const g = info.phase(t), st = (L.swing >= 0 ? -1 : 0) + (R.swing >= 0 ? 1 : 0); // weight over the standing leg
  return { root, rootY: 0, yaw, hipX: 0.018 * Math.sin(Math.PI * Math.max(L.swing, R.swing, 0)) * st, drop, swingL: L.swing, swingR: R.swing, gait: g * a, gaitAmp: a,
    feet: { L: [L.p[0], L.y, L.p[1], L.pitch, wrap(L.yaw - yaw)], R: [R.p[0], R.y, R.p[1], R.pitch, wrap(R.yaw - yaw)] } };
}
