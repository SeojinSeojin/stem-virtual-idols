// MotionSystem: the per-frame pipeline shared by the renderer and the motion validator.
//   authored pose -> (fix) pelvis fit + neck soft limit -> skeleton -> partner interactions (3 refinement passes)
//   -> measure -> (fix) collision/anatomy corrections -> wrist/finger soft limits -> finish (springs, gaze, face)
//   -> final measurement into the QA report.
// Songs opt into corrections with storyboard "motion": {"fix": true}; validation runs either way.
import * as THREE from 'three';
import { V, smooth } from './geom.js';
import { calibrateProxies, updateProxies } from './proxies.js';
import { calibrateAnatomy, measure, classify, angularVelocity, resetVelocity, correctWrists, correctFingers, correctNeckPose, correctSpinePose, LIMITS } from './anatomy.js';
import { checkPair, checkSelf, checkHair, recordSelfBaseline, snapshotProxies, planCorrections, rawOverlaps, linkPartnerColliders } from './collision.js';
import { Surfaces, calibrateSoles, checkFeet, fitPelvis } from './ground.js';
import { PRIMITIVES, phase, breathe, handInfo } from './contact.js';
import { QAReport } from './qa.js';

function clonePose(p) {
  const o = {};
  for (const [k, v] of Object.entries(p)) {
    if (Array.isArray(v)) o[k] = v.slice();
    else if (v && v.isVector3) o[k] = v.clone();
    else if (k === 'handWorld' || k === 'poleWorld') o[k] = Object.fromEntries(Object.entries(v || {}).map(([s, x]) => [s, x.clone()]));
    else if (k === 'handAim') o[k] = Object.fromEntries(Object.entries(v || {}).map(([s, x]) => [s, { ...x, fingers: x.fingers.clone(), palm: x.palm.clone() }]));
    else if (k === 'feet') o[k] = { L: v.L.slice(), R: v.R.slice() };
    else o[k] = v;
  }
  return o;
}
const QA_KEYS = ['qaArm', 'qaShoulder', 'qaFlexMax'];
function muted(idol, fn) { const s = QA_KEYS.map((k) => idol[k]); fn(); QA_KEYS.forEach((k, i) => { idol[k] = s[i]; }); }

export class MotionSystem {
  constructor(sb = {}, opts = {}) {
    const cfg = sb.motion || {};
    this.fix = opts.fix ?? cfg.fix ?? false;
    this.sweep = opts.sweep ?? 2;
    this.ease = opts.ease || 0; // opt-in (quiz close shots): corrections approach their target by this fraction per frame instead of at a capped speed
    this.surfaces = new Surfaces(sb.surfaces || []);
    this.interactions = (sb.interactions || []).filter((i) => PRIMITIVES[i.type]);
    this.cuts = (sb.shots || []).map((s) => s.t0).concat(cfg.cuts || []);
    this.selfContacts = cfg.selfContacts || [];
    this.report = new QAReport(opts.fps || 30);
    this.record = false; this.frameNo = 0; this.state = {}; this.prev = null; this.lastT = null;
    this.timing = { frames: 0, ms: 0 };
  }
  attach(idol, { soleFit = false } = {}) {
    calibrateProxies(idol); calibrateAnatomy(idol); calibrateSoles(idol);
    // some outfits have shoe soles above the model's own floor (BOMI v2_academy_b: 4 cm): stand on the soles instead
    const gap = Math.min(...Object.values(idol.soles).map((s) => s.minY)); if (soleFit && gap > 0.015 && gap < 0.1) idol.ankleH -= gap;
    updateProxies(idol); recordSelfBaseline(idol);
  }
  // partner spring colliders for every pair that interacts (hair/skirts slide over the partner, not through)
  async link(idols) {
    if (!this.fix) return 0;
    const pairs = new Set(this.interactions.map((s) => [s.a, s.b].sort().join('|')));
    let n = 0;
    for (const p of pairs) {
      const [a, b] = p.split('|');
      for (const A of idols.filter((i) => i.id === a)) for (const B of idols.filter((i) => i.id === b)) { n += await linkPartnerColliders(A, B); n += await linkPartnerColliders(B, A); }
    }
    return n;
  }
  activeAt(t) { return this.interactions.filter((s) => t >= s.t0 && t <= s.t1); }

  measureAll(t, idols, ids, contacts, opts) {
    const out = [];
    for (const id of ids) {
      const idol = idols[id];
      // a NaN/inf bone makes every distance test false: flag it explicitly as blocking
      const bad = (idol.proxies || []).find((p) => !Number.isFinite(p.a.x + p.a.y + p.a.z + p.b.x + p.b.y + p.b.z));
      if (bad) out.push({ type: 'nonFinitePose', ids: [id], regions: [bad.region], value: NaN, tol: 0, sev: 'block', unit: '' });
      for (const m of measure(idol, { fingers: opts.fingers !== false })) {
        const c = classify(m, LIMITS);
        if (c) out.push({ type: 'anatomy', ids: [id], joint: m.joint, metric: m.metric, value: m.value, unit: m.unit || 'deg', ...c });
      }
      out.push(...checkSelf(idol, this.selfContacts));
      if (opts.final) {
        for (const f of checkFeet(idol, this.surfaces, opts.poses[id].low, this.state[id] || (this.state[id] = {}))) out.push({ ...f, ids: [id] });
        if (!opts.cut) for (const m of angularVelocity(idol)) { const c = classify(m); if (c) out.push({ type: 'angVel', ids: [id], joint: m.joint, metric: 'angVel', value: m.value, unit: 'deg/f', ...c }); }
      }
    }
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const A = idols[ids[i]], B = idols[ids[j]];
      out.push(...checkPair(A, B, contacts, opts.final && !opts.cut ? this.prev : null, this.sweep));
      if (opts.final) out.push(...checkHair(A, B, contacts), ...checkHair(B, A, contacts));
    }
    if (opts.final) for (const s of opts.active) for (const m of PRIMITIVES[s.type].metrics(s, { idols, poses: opts.poses }, t)) {
      if (m.value <= m.tol) continue;
      out.push({ ...m, ids: m.id ? [m.id] : [s.a, s.b], regions: [s.type], sev: m.value > 2 * m.tol + 0.01 ? 'block' : 'warn', unit: m.unit || 'm', interaction: s.type });
    }
    return out;
  }

  // poses: {id: pose} from the choreography (mutated in place); idols: {id: Idol}. Steps springs once per idol.
  frame(t, dt, poses, idols, hooks = {}) {
    const t0 = performance.now();
    const ids = Object.keys(poses), fix = this.fix;
    const cut = this.lastT === null || t < this.lastT || t - this.lastT > 0.2 || this.cuts.some((c) => c > (this.lastT ?? -1) + 1e-6 && c <= t + 1e-6);
    this.lastT = t;
    if (cut) { for (const id of ids) { resetVelocity(idols[id]); this.state[id] = {}; } this.prev = null; }
    if (fix) for (const id of ids) { fitPelvis(idols[id], poses[id]); correctNeckPose(poses[id]); correctSpinePose(poses[id]); }
    for (const id of ids) muted(idols[id], () => idols[id].poseSkeleton(poses[id]));
    if (hooks.beforeGaze) for (const id of ids) hooks.beforeGaze(id, poses[id]);
    const active = this.activeAt(t);
    if (active.length) {
      for (const id of ids) updateProxies(idols[id]); // anchors read proxies: they must match this frame's skeleton
      const base = {};
      for (const id of ids) { base[id] = clonePose(poses[id]); base[id]._authWrist = { L: handInfo(idols[id], 'L').wrist, R: handInfo(idols[id], 'R').wrist }; }
      const wMax = {};
      for (const s of active) { const w = phase(s, t).w; for (const id of [s.a, s.b]) wMax[id] = Math.max(wMax[id] || 0, w); }
      let P = null, carry = {};
      for (let pass = 0; pass < 3; pass++) {
        P = {};
        for (const id of ids) { P[id] = clonePose(base[id]); P[id]._authWrist = base[id]._authWrist; if (carry[id]) P[id]._leanAcc = carry[id].slice(); }
        for (const s of active) if (idols[s.a] && idols[s.b]) PRIMITIVES[s.type].apply(s, { idols, poses: P }, t, pass);
        for (const id of ids) { breathe(P[id], t, wMax[id] || 0, id.length); carry[id] = P[id]._leanAcc; }
        if (fix) for (const id of ids) { fitPelvis(idols[id], P[id]); correctNeckPose(P[id]); correctSpinePose(P[id]); }
        for (const id of ids) { muted(idols[id], () => idols[id].poseSkeleton(P[id])); updateProxies(idols[id]); }
      }
      for (const id of ids) { for (const k of Object.keys(poses[id])) delete poses[id][k]; Object.assign(poses[id], P[id]); }
    }
    const contacts = active.flatMap((s) => PRIMITIVES[s.type].contacts(s, t)).concat(hooks.contacts || []);
    let resolvedPre = [];
    if (fix) {
      for (const id of ids) updateProxies(idols[id]);
      resolvedPre = this.measureAll(t, idols, ids, contacts, { fingers: false }); // for the "auto-fixed" record
      // wrist targets and elbow poles before correction, so the correction itself can be smoothed over time
      const base = {};
      for (const id of ids) base[id] = { L: poses[id].handWorld?.L?.clone() || handInfo(idols[id], 'L').wrist, R: poses[id].handWorld?.R?.clone() || handInfo(idols[id], 'R').wrist,
        pL: idols[id].poleFor(poses[id], 'L'), pR: idols[id].poleFor(poses[id], 'R'), hadL: !!poses[id].handWorld?.L, hadR: !!poses[id].handWorld?.R, hadPL: !!poses[id].poleWorld?.L, hadPR: !!poses[id].poleWorld?.R };
      for (let it = 0; it < 2; it++) {
        const edits = planCorrections(rawOverlaps(idols, ids, contacts), idols);
        // shoulder/elbow: steer the elbow pole toward the natural (down-out-back) pole, weighted continuously by how
        // far the uncorrected pose exceeds the comfortable range; past the hard limit, blend toward a simpler gesture
        for (const id of ids) for (const m of measure(idols[id], { fingers: false })) {
          const L = LIMITS[m.metric]; if (!L || !/shoulderBehind|shoulderTwist|elbowBackward/.test(m.metric)) continue;
          const v = m.metric === 'shoulderTwist' ? Math.abs(m.value) : m.value, hi = m.metric === 'shoulderTwist' ? L.hi : L.hi;
          const span = m.metric === 'elbowBackward' ? 0.3 : 20, w = smooth((v - (hi - span * 0.5)) / span);
          if (w <= 0) continue;
          const side = m.joint.slice(-1), e = edits[id] || (edits[id] = { hand: {}, pole: {}, poleW: {}, chest: [0, 0, 0], head: [0, 0, 0] });
          if (w > (e.poleW[side] || 0)) { e.pole[side] = idols[id].dirWorld([side === 'L' ? 0.6 : -0.6, -0.35, -0.7]); e.poleW[side] = w; }
          const fb = smooth((v - L.HI) / (m.metric === 'elbowBackward' ? 0.15 : 15));
          if (it === 1 && fb > 0 && !(poses[id].handWorld && poses[id].handWorld[side])) e.fallback = { ...(e.fallback || {}), [side]: fb };
        }
        let any = false;
        for (const [id, e] of Object.entries(edits)) {
          const p = poses[id], idol = idols[id];
          for (const [side, off] of Object.entries(e.hand)) {
            p.handWorld = p.handWorld || {};
            p.handWorld[side] = (p.handWorld[side] || handInfo(idol, side).wrist).clone().add(off); any = true;
          }
          for (const [side, pole] of Object.entries(e.pole)) {
            const cur = idol.poleFor(p, side), w = e.poleW[side] ?? 1;
            const q = new THREE.Quaternion().setFromUnitVectors(cur, pole.clone().normalize());
            p.poleWorld = { ...(p.poleWorld || {}), [side]: cur.clone().applyQuaternion(new THREE.Quaternion().slerp(q, w)) }; any = true;
          }
          if (e.chest.some((x) => x)) { p.chest = p.chest.map((x, i) => x + e.chest[i]); any = true; }
          if (e.head.some((x) => x)) { p.head = p.head.map((x, i) => x + e.head[i]); any = true; }
          for (const [side, fw] of Object.entries(e.fallback || {})) { // replace an unrepairable arm gesture with a simpler valid one
            const k = side === 'L' ? 'hl' : 'hr'; p[k] = p[k].map((x, i) => x + ([side === 'L' ? 0.2 : -0.2, -0.9, 0.12][i] - x) * 0.7 * fw);
            p.fallback = [...(p.fallback || []), side]; any = true;
          }
        }
        if (!any) break;
        for (const id of Object.keys(edits)) muted(idols[id], () => idols[id].poseSkeleton(poses[id]));
        for (const id of ids) updateProxies(idols[id]);
      }
      // temporal smoothing: a correction may grow by at most 2.5 cm (hand) / 9 deg (elbow pole) per frame and
      // decays at the same rate when no longer needed, so corrected limbs never snap (state resets at cuts)
      const MAXD = 0.025, MAXA = 9 * Math.PI / 180;
      let again = false;
      for (const id of ids) {
        const st = this.state[id] || (this.state[id] = {}), p = poses[id], b = base[id];
        st.corr = st.corr || { L: V(), R: V(), pL: null, pR: null };
        for (const side of ['L', 'R']) {
          const want = p.handWorld?.[side] && (p.handWorld[side] !== b[side]) ? p.handWorld[side].clone().sub(b[side]) : V();
          const prev = st.corr[side], d = want.clone().sub(prev), l = d.length();
          const next = this.ease ? prev.clone().addScaledVector(d, this.ease) : l > MAXD ? prev.clone().addScaledVector(d, MAXD / l) : want;
          st.corr[side] = next;
          if (next.lengthSq() > 1e-8 || b['had' + side]) {
            if (!b['had' + side] || p.handWorld[side].distanceTo(b[side].clone().add(next)) > 1e-5) again = true;
            p.handWorld = { ...(p.handWorld || {}), [side]: b[side].clone().add(next) };
          } else if (p.handWorld) delete p.handWorld[side];
          const wantP = idols[id].poleFor(p, side), prevP = st.corr['p' + side] || b['p' + side];
          const ang = prevP.angleTo(wantP);
          const nextP = this.ease || ang > MAXA ? prevP.clone().applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(prevP.clone().normalize(), wantP), this.ease || MAXA / ang)) : wantP;
          st.corr['p' + side] = nextP.angleTo(b['p' + side]) < 1e-3 ? null : nextP;
          if (ang > MAXA || (this.ease && ang > 1e-4)) { p.poleWorld = { ...(p.poleWorld || {}), [side]: nextP }; again = true; }
        }
      }
      if (again) for (const id of ids) muted(idols[id], () => idols[id].poseSkeleton(poses[id]));
    }
    for (const id of ids) {
      idols[id].poseSkeleton(poses[id]); // final solve (QA counters count once)
      if (fix) { correctWrists(idols[id], LIMITS, !!this.ease); correctFingers(idols[id]); }
    }
    // captured clips (pose.clip, set by main.js) replace the authored pose; they are measured by the same checks below
    for (const id of ids) { const c = poses[id].clip; if (c) { idols[id].applyMotion(c.sample, dt, c.place); poses[id].low = c.low; } else idols[id].finish(poses[id], dt); }
    for (const id of ids) updateProxies(idols[id]);
    const post = this.measureAll(t, idols, ids, contacts, { final: true, cut, poses, active });
    const k = (v) => [v.type, v.metric, (v.ids || []).join(), (v.regions || [v.joint]).join()].join('|');
    const postKeys = new Set(post.map(k));
    const resolved = resolvedPre.filter((v) => !postKeys.has(k(v)) && (v.sev === 'block' || v.sev === 'warn')).map((v) => ({ ...v, resolved: true }));
    this.last = { t, violations: post, resolved, active: active.map((s) => s.type), contacts };
    if (this.record) this.report.add(t, this.frameNo, post, resolved, (v) => this.context(v, t, idols, active));
    this.frameNo++;
    this.prev = Object.fromEntries(ids.map((id) => [id, snapshotProxies(idols[id])]));
    this.timing.frames++; this.timing.ms += performance.now() - t0;
    return this.last;
  }
  context(v, t, idols, active) {
    const segs = (v.ids || []).map((id) => { const c = idols[id] && idols[id].choreo; return c ? `${id}:${c.segs[c.segAt(t)].move}` : id; });
    return [...segs, ...active.map((s) => s.type)].join(',');
  }
}
export { V, THREE };
