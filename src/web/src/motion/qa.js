// idol-motion-qa: per-frame violation log -> aggregated timestamp ranges, severity, suggestions, pass/fail.
const SUGGEST = {
  nonFinitePose: (v) => `pose contains NaN/inf at ${(v.regions || [])[0]}: check the interaction/IK inputs for 0/0 (blocking, never auto-fixed)`,
  penetration: (v) => `members overlap (${v.regions.join(' vs ')}): declare the contact in an interaction, adjust spacing/blocking, or let the guard push the limb out (fix on)`,
  contactTooDeep: (v) => `declared contact ${v.regions.join('/')} is inside the partner: move the contact anchor out by ~${Math.round((v.value - v.tol) * 100 + 1)} cm`,
  selfPenetration: (v) => `own ${v.regions.join(' vs ')}: lift the hand target off the body / reauthor the gesture`,
  hairPenetration: () => 'hair inside partner: link partner colliders (automatic with fix) or widen the head gap / tilt heads apart',
  footSink: () => 'foot below the support: use ground:"stage" with the surface, or place the step on a tread centre',
  footFloat: () => 'planted foot above the support: check the ground provider for the segment and pelvis fit (fitPelvis)',
  footSlide: () => 'planted foot skating: drive the root from the foot plan (FootPlan steps) instead of moving the root directly',
  limbInStep: () => 'leg inside a step: use the stairs move (tread centres) or a step-aware ground provider',
  contactError: (v) => `contact target missed (${v.what}): bring the members closer or reduce reach; check the anchor`,
  gazeError: () => 'look target is not the partner\'s eyes: use eyeContact/stairGaze (targets the eye midpoint)',
  gazeStrain: () => 'eyes beyond a natural range: give more of the turn to head/neck (share) or face the partner',
  faceClearance: () => 'faces too close: tilt heads to opposite sides (faceToFace) or open the gap by 2-3 cm',
  angVel: () => 'bone snaps between frames: lengthen the blend / add an anticipation key (cuts are exempt)',
  anatomy: (v) => `${v.metric} out of range at ${v.joint}: let the guard soft-limit it, change the elbow pole, or use a simpler gesture`,
};
export function suggest(v) { const f = SUGGEST[v.type] || SUGGEST.anatomy; return f(v); }

const r3 = (x) => (typeof x === 'number' ? Math.round(x * 1000) / 1000 : x);
export class QAReport {
  constructor(fps = 30) { this.fps = fps; this.frames = 0; this.open = new Map(); this.ranges = []; this.log = []; this.resolvedCount = 0; this.evaluated = []; }
  key(v) { return [v.type, v.metric || '', (v.ids || []).join('+'), (v.regions || [v.joint || '']).join('|'), v.what || ''].join(' '); }
  // violations: final unresolved ones; resolved: detected before correction and gone after
  add(t, frame, violations, resolved, ctx) {
    this.frames++;
    const seen = new Set();
    for (const [v0, isRes] of [...violations.map((v) => [v, false]), ...resolved.map((v) => [v, true])]) {
      // a non-finite measurement means the pose itself is broken (NaN bones): always blocking, never resolved
      const v = Number.isFinite(v0.value) ? v0 : { ...v0, sev: 'block', nonFinite: true };
      if (!Number.isFinite(v0.value) && isRes) continue;
      const k = this.key(v) + (isRes ? ' #fixed' : '');
      seen.add(k);
      let R = this.open.get(k);
      if (!R || frame - R.lastFrame > 3) { // gaps of <= 2 frames stay one range
        if (R) this.ranges.push(R);
        R = { key: k, type: v.type, metric: v.metric, ids: v.ids || [v.id].filter(Boolean), regions: v.regions || (v.joint ? [v.joint] : []), what: v.what,
          t0: t, t1: t, f0: frame, f1: frame, lastFrame: frame, frames: 0, sev: v.sev, worst: v.value, worstT: t, tol: v.tol, unit: v.unit || (v.metric ? 'deg' : ''),
          resolved: isRes, context: ctx(v), swept: v.swept ? 1 : 0, suggestion: suggest(v) };
        this.open.set(k, R);
      }
      R.t1 = t; R.f1 = frame; R.lastFrame = frame; R.frames++;
      if (v.sev === 'block') R.sev = 'block';
      if (!Number.isFinite(v.value) || Math.abs(v.value) > Math.abs(R.worst)) { R.worst = v.value; R.worstT = t; R.tol = v.tol; }
      if (v.swept) R.swept++;
      this.log.push({ t: r3(t), f: frame, type: v.type, metric: v.metric, ids: v.ids, regions: v.regions || v.joint, value: r3(v.value), tol: r3(v.tol), sev: v.sev, resolved: isRes });
    }
    for (const [k, R] of this.open) if (!seen.has(k) && frame - R.lastFrame > 3) { this.ranges.push(R); this.open.delete(k); }
  }
  finish(meta = {}) {
    for (const R of this.open.values()) this.ranges.push(R);
    this.open.clear();
    const rs = this.ranges.map(({ lastFrame, key, ...R }) => ({ ...R, worst: r3(R.worst), tol: r3(R.tol), t0: r3(R.t0), t1: r3(R.t1 + 1 / this.fps), worstT: r3(R.worstT) }))
      .sort((a, b) => a.t0 - b.t0);
    const unresolved = rs.filter((r) => !r.resolved), blocking = unresolved.filter((r) => r.sev === 'block');
    return {
      pass: blocking.length === 0, frames: this.frames, ...meta,
      counts: { blockingRanges: blocking.length, warningRanges: unresolved.length - blocking.length, resolvedRanges: rs.length - unresolved.length,
        violationFrames: new Set(this.log.filter((l) => !l.resolved).map((l) => l.f)).size },
      ranges: rs,
    };
  }
}

// Concise text summary for agents: pass/fail line + actionable ranges (blocking first), capped.
export function summarize(rep, max = 12) {
  const fmt = (t) => { const m = Math.floor(t / 60), s = (t - m * 60).toFixed(2).padStart(5, '0'); return `${m}:${s}`; };
  const c = rep.counts;
  const lines = [`MOTION QA ${rep.pass ? 'PASS' : 'FAIL'}: ${c.blockingRanges} blocking, ${c.warningRanges} warning, ${c.resolvedRanges} auto-fixed ranges; ${rep.frames} frames${rep.fix === false ? ' (fix off)' : ''}`];
  const un = rep.ranges.filter((r) => !r.resolved).sort((a, b) => (a.sev === b.sev ? a.t0 - b.t0 : a.sev === 'block' ? -1 : 1));
  for (const r of un.slice(0, max)) {
    const v = r.unit === 'm' ? `${(r.worst * 100).toFixed(1)}cm>${(r.tol * 100).toFixed(1)}` : `${typeof r.worst === 'number' ? r.worst.toFixed(1) : r.worst}${r.unit === 'deg' ? '°' : r.unit}>${r.tol}`;
    lines.push(`${r.sev === 'block' ? 'BLOCK' : 'warn '} ${fmt(r.t0)}-${fmt(r.t1)} ${r.ids.join('+')} ${r.metric || r.type} ${r.regions.join('/')}${r.what ? ' ' + r.what : ''} ${v} [${r.context}] -> ${r.suggestion}`);
  }
  if (un.length > max) lines.push(`... ${un.length - max} more ranges in the report`);
  return lines.join('\n');
}
