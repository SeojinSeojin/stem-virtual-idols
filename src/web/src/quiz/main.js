// Quiz Lab page: window.QUIZ, driven frame by frame by scripts/quiz.mjs (no wall clock anywhere).
import * as THREE from 'three';
import { loadIdol } from '../character.js';
import { MotionSystem } from '../motion/system.js';
import { summarize } from '../motion/qa.js';
import { eyes } from '../motion/contact.js';
import { Performer } from './perform.js';
import { Stage, THEMES } from './stage.js';
import { compile, finishClips } from './compile.js';
import { Board } from './board.js';
import { SpeedBoard } from './speed.js';
import { PRESETS } from './presets.js';
import { Hash, recorder, idolDigest } from './digest.js';
import { PERSONA } from './persona.js';

const S = {};
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const j = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };

// cfg: { spec } for an episode, or { lab: {members:[{id,outfit}], clips:{id:[...]}, duration, theme, label} } for the reaction lab
async function init(cfg) {
  S.cfg = cfg; S.W = cfg.width; S.H = cfg.height;
  for (const w of [500, 600, 700, 800]) await document.fonts.load(`${w} 40px Pretendard`);
  const roster = (await j('/assets/cast.json')).members;
  S.ep = cfg.spec ? compile(cfg.spec) : labEpisode(cfg.lab);
  const members = S.ep.spec.cast.members, theme = THEMES[S.ep.spec.theme] || THEMES.violet;
  S.stage = new Stage({ W: S.W, H: S.H, theme, seed: S.ep.spec.seed || 7, msaa: cfg.msaa ?? 8 });
  S.motion = new MotionSystem({ motion: { fix: true, selfContacts: [] } }, { fps: cfg.fps || 30, ease: 0.16 });
  S.idols = {}; S.actors = {};
  for (const [i, m] of members.entries()) {
    const M = roster[m.id], file = m.outfit ? M.outfits[m.outfit] : M.vrm; if (!file) throw new Error(`quiz: ${m.id} has no outfit "${m.outfit}"`);
    const idol = await loadIdol('/' + file, { id: m.id, seed: 11 + i * 17, female: M.gender === 'female', debugShorts: false });
    idol.character = m.id; idol.outfit = m.outfit || 'default'; S.motion.attach(idol);
    const side = members.length === 1 ? 0 : i ? 1 : -1, gap = S.ep.spec.cast.gap ?? members.reduce((s, q) => s + (roster[q.id].gender === 'female' ? 0.13 : 0.155), 0);
    const stage = { side, pos: [side * gap, 0], yaw: -side * (S.ep.spec.cast.turn ?? 11) * Math.PI / 180, seed: 1009 * (i + 1) + (S.ep.spec.seed || 7), lead: m.lead, tuck: M.gender === 'female' ? 0.02 : 0.1 };
    S.idols[m.id] = idol; S.actors[m.id] = new Performer(idol, m.id, S.ep.clips[m.id], stage);
    S.stage.scene.add(idol.root); S.stage.polish(idol);
    if (S.ep.rounds) idol.vrm.scene.traverse((o) => { if (o.isMesh) for (const x of [o.material].flat()) if (x.isOutline) x.polygonOffset = false; }); // the outline shell must stay behind the cloth, or armpit folds show dark slits (speed format only: the approved mystery masters keep their exact pixels)
  }
  // the tallest idol sets the framing; a shorter partner stands on a hidden step so the eye lines stay within 7 cm
  const tallest = Math.max(...Object.values(S.idols).map((i) => i.marks.eyeY)), steps = [];
  for (const a of Object.values(S.actors)) { a.stage.lift = Math.max(0, tallest - a.idol.marks.eyeY - 0.07); steps.push([a.stage.pos[0], a.stage.lift]); }
  S.motion.surfaces = { boxes: [], heightAt: (x) => steps.reduce((m, s) => (Math.abs(s[0] - x) < Math.abs(m[0] - x) ? s : m))[1] };
  const L = cfg.lab || {}, alone = members.length === 1;
  S.view = { eyeY: tallest, eyeAt: L.eyeAt ?? 0.652, metresWide: L.metresWide ?? (alone ? 0.96 : 1.12) };
  S.out = document.createElement('canvas'); S.out.width = S.W; S.out.height = S.H; S.ctx = S.out.getContext('2d', { willReadFrequently: true });
  document.body.appendChild(S.out);
  S.board = cfg.spec ? new (S.ep.rounds ? SpeedBoard : Board)(S.ep, theme, roster) : null;
  if (cfg.ws) { S.ws = new WebSocket(cfg.ws); S.ws.binaryType = 'arraybuffer'; await new Promise((ok, no) => { S.ws.onopen = ok; S.ws.onerror = no; }); }
  const gl = S.stage.renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
  return { gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown', duration: S.ep.duration, clips: S.ep.clips };
}
function labEpisode(lab) {
  const clips = Object.fromEntries(lab.members.map((m) => [m.id, finishClips(m.id, lab.clips[m.id], lab.duration)]));
  return { spec: { cast: { members: lab.members, gap: lab.gap, turn: lab.turn }, theme: lab.theme || 'studio', seed: lab.seed }, duration: lab.duration, clips, lines: lab.lines || [], phases: {} };
}

function camera(t) {
  // a slow 3% push while viewers think, released at the reveal; never lower than the eye line
  const P = S.ep.phases, v = S.view; let push = 0;
  if (P.think) push = 0.035 * smooth((t - P.think[0]) / Math.max(1, P.suspense[1] - P.think[0])) * (1 - smooth((t - P.reveal[0]) / 0.7));
  S.stage.frameCamera({ ...v, push });
}
function context(id) {
  const idol = S.idols[id], a = S.actors[id], st = a.stage;
  const at = (i, act) => new THREE.Vector3(act.stage.pos[0], i.marks.eyeY + (act.stage.lift || 0), act.stage.pos[1] + 0.06);
  const other = Object.keys(S.idols).find((k) => k !== id);
  return { eye: at(idol, a), rootInv: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), st.yaw).invert(), camera: S.stage.camera.position,
    partnerEye: other ? at(S.idols[other], S.actors[other]) : null, talk };
}
// 0..1 envelope while a member has a line on screen (explaining clips talk through captions of the board as well)
function talk(id, t) {
  for (const l of S.ep.lines) if (l.who === id && t >= l.t0 && t < l.t1) { const d = Math.min(l.t1 - l.t0, 0.35 + l.text.length * 0.05); return smooth((t - l.t0) / 0.12) * (1 - smooth((t - l.t0 - d) / 0.15)); }
  const a = S.actors[id], c = a.clips[a.clipIndex(t)];
  if (PRESETS[c.r].talk && !S.ep.lines.some((l) => t >= l.t0 && t < l.t1)) return smooth((t - c.t0 - 0.3) / 0.2) * (1 - smooth((t - c.t0 - c.dur + 0.4) / 0.2)) * (Math.sin(t * 1.9) > -0.72 ? 1 : 0);
  return 0;
}

let lastT = null;
async function frame(t, opts = {}) {
  const dt = lastT === null ? 1 / 30 : Math.min(0.1, Math.max(0, t - lastT)) || 1 / 30; lastT = t;
  camera(t);
  const poses = {}, ctx = {};
  for (const id of Object.keys(S.idols)) { ctx[id] = context(id); poses[id] = S.actors[id].pose(t, ctx[id]); }
  S.motion.frame(t, dt, poses, S.idols, { beforeGaze: (id, pose) => S.actors[id].setEyes(pose, t, ctx[id]) });
  if (S.probe) probeFrame(t);
  if (opts.digest) { // fingerprint of everything visible in this frame, without rendering it
    const h = new Hash(); for (const i of Object.values(S.idols)) idolDigest(i, h);
    if (S.board) { S.rec = S.rec || document.createElement('canvas').getContext('2d'); S.board.draw(recorder(S.rec, h), S.W, S.H, t, speakers()); }
    h.add(S.stage.camera.position.toArray().map((x) => Math.round(x * 1e4)).join()); return h.hex();
  }
  if (opts.warm) return;
  S.stage.update(t);
  const g = S.ctx; g.clearRect(0, 0, S.W, S.H); g.drawImage(S.stage.render(), 0, 0);
  if (g.getImageData(4, 4, 1, 1).data[3] !== 255) throw new Error(`quiz: backdrop missing at t=${t}`); // a broken GPU upload must stop the render, not ship
  if (S.board) S.board.draw(g, S.W, S.H, t, speakers());
  if (S.ws) { const img = g.getImageData(0, 0, S.W, S.H); while (S.ws.bufferedAmount > 64 * 1024 * 1024) await new Promise((r) => setTimeout(r, 2)); S.ws.send(img.data.buffer); }
}
// screen position (0..1) of each head top, for caption tails
function speakers() {
  const o = {};
  for (const [id, i] of Object.entries(S.idols)) { const p = eyes(i); p.y += 0.17; p.project(S.stage.camera); o[id] = [(p.x + 1) / 2, (1 - p.y) / 2]; }
  return o;
}

// ---------------- face and eye checks (the motion guard covers bones, not morphs or eye darts) ----------------
const HITCH_BONES = ['spine', 'chest', 'neck', 'head', 'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm', 'leftHand', 'rightHand'];
function probeStart() { S.probe = { prev: {}, rows: [], max: {} }; }
function probeFrame(t) {
  for (const [id, idol] of Object.entries(S.idols)) {
    const f = idol.face.last || {}, le = idol.b('leftEye').getWorldQuaternion(new THREE.Quaternion()), hd = idol.b('head').getWorldQuaternion(new THREE.Quaternion());
    const eye = new THREE.Vector3(0, 0, 1).applyQuaternion(hd.clone().invert().multiply(le)), p = S.probe.prev[id], M = S.probe.max[id] || (S.probe.max[id] = { lid: 0, mouth: 0, brow: 0, dMorph: 0, eyeStep: 0, flicker: 0, lidGap: 0, minGap: 9 });
    const lidL = (f.EYE_Joy || 0) + (f.EYE_Joy_L || 0) + (f.EYE_Close || 0) + (f.EYE_Sorrow || 0) + (f.EYE_Angry || 0), lidR = lidL - (f.EYE_Joy_L || 0) + (f.EYE_Joy_R || 0);
    const mouth = Object.entries(f).filter(([k]) => /^MTH/.test(k)).reduce((s, [, v]) => s + v, 0), brow = Object.entries(f).filter(([k]) => /^BRW/.test(k)).reduce((s, [, v]) => s + v, 0);
    M.lid = Math.max(M.lid, lidL, lidR); M.lidGap = Math.max(M.lidGap, Math.abs(lidL - lidR)); M.mouth = Math.max(M.mouth, mouth); M.brow = Math.max(M.brow, brow);
    // hitch: a bone that jumps for one frame while it is otherwise nearly still (well below the guard's speed limit, but visible)
    const H = S.probe.hitch || (S.probe.hitch = {}), hb = H[id] || (H[id] = {});
    for (const n of HITCH_BONES) { const b = idol.b(n); if (!b) continue; const q = b.getWorldQuaternion(new THREE.Quaternion()), h = hb[n] || (hb[n] = { v: [] }); if (h.q) h.v.push(h.q.angleTo(q) * 57.3); h.q = q; const v = h.v, k = v.length; if (k >= 5) { const d = v[k - 3] - Math.max(v[k - 5], v[k - 4], v[k - 2], v[k - 1]); if (d > (M.hitch || 0)) { M.hitch = d; S.probe.hitchAt = { ...S.probe.hitchAt, [id]: `${n} @${(t - 2 / 30).toFixed(2)}` }; } if (d > 1) (S.probe.hitches || (S.probe.hitches = [])).push(`${id} ${n} ${d.toFixed(1)}deg @${(t - 2 / 30).toFixed(2)}`); } }
    if (p) {
      for (const k of Object.keys(f)) if (!/Close|MTH_[AIUEO]$/.test(k) && !(k === 'EYE_Surprised' && (f.EYE_Close > 0.02 || p.f.EYE_Close > 0.02))) { /* wide eyes yield to the lid inside a blink */ const d = Math.abs(f[k] - (p.f[k] || 0)); if (d > M.dMorph) { M.dMorph = d; S.probe.where = { ...S.probe.where, [id]: `${k} @${t.toFixed(2)}` }; } }
      const step = eye.angleTo(p.eye) * 57.3, dir = eye.clone().sub(p.eye); M.eyeStep = Math.max(M.eyeStep, step);
      if (p.dir && step > 0.8 && p.step > 0.8 && dir.dot(p.dir) < 0) M.flicker++; // two large opposite eye moves in consecutive frames
      S.probe.prev[id] = { f: { ...f }, eye, dir, step };
    } else S.probe.prev[id] = { f: { ...f }, eye, step: 0 };
    for (const [k, v] of Object.entries(M)) if (!Number.isFinite(v)) throw new Error(`quiz probe: ${k} is not finite at ${t}`);
  }
}
// pose of every idol as plain numbers (scripts/quiz.mjs compares a continuous run with a fresh start at a chunk join)
function poseState() {
  const o = {};
  for (const [id, i] of Object.entries(S.idols)) { const c = S.motion.state[id]?.corr; o[id] = { bones: Object.fromEntries(Object.keys(i.h.humanBones).filter((n) => i.b(n)).map((n) => [n, i.b(n).getWorldQuaternion(new THREE.Quaternion()).toArray()])), corr: c && { L: c.L.toArray(), R: c.R.toArray(), pL: c.pL?.toArray(), pR: c.pR?.toArray() } }; }
  return o;
}
function motionStart() { S.motion.record = true; S.motion.frameNo = 0; S.motion.report = new S.motion.report.constructor(S.cfg.fps || 30); probeStart(); }
function motionReport(meta = {}) { const rep = S.motion.report.finish({ fix: true, ...meta }); return { report: rep, summary: summarize(rep, 40), face: S.probe.max, where: S.probe.where, hitches: S.probe.hitches || [], hitchAt: S.probe.hitchAt || {} }; }
// swap the lab timeline without reloading models
function setLab(lab) {
  S.cfg.lab = lab; S.ep = labEpisode({ ...lab, members: S.ep.spec.cast.members });
  for (const [id, a] of Object.entries(S.actors)) S.actors[id] = new Performer(S.idols[id], id, S.ep.clips[id], a.stage);
}
function snapshot(type = 'image/jpeg', q = 0.93) { return S.out.toDataURL(type, q); }
window.QUIZ = { init, frame, snapshot, motionStart, motionReport, setLab, poseState, S, PRESETS, PERSONA, compile };
