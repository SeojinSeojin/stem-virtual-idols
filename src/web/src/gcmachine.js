// The garbage collector as a real machine: a street-sweeper sized robot that scans crystals (mark) and draws the
// unreachable ones into its glass hopper (sweep). It has no state of its own. Every frame is computed from the song
// time, the shot's `gc` block and gcgraph.stateAt, so the machine can never disagree with the board.
//   shot.gc = { path: [[t, x, z, yaw], ...], pads: [[slot, x, z], ...], scale, asleep, scan: 'gem', p: {portrait overrides} }
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { stateAt, viewTime, SWEEPS } from './gcgraph.mjs';

const V = (...v) => new T.Vector3(...v);
const ss = (a, b, x) => T.MathUtils.smoothstep(x, a, b);
const GOLD = 0xffc75a, MINT = 0x6fe8c4, ROSE = 0xff8fae, DIM = 0xa79bc4;

function label(text, { w = 256, h = 128, size = 84, fg = '#fff5ed', bg = null } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, h, 22); g.fill(); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg;
  const lines = [].concat(text);
  lines.forEach((l, i) => { const s = Array.isArray(size) ? size[i] : size; g.font = `800 ${s}px Pretendard, sans-serif`; g.fillText(l, w / 2, h * (i + 0.5) / lines.length + s * 0.04, w - 20); });
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function collector(scene) {
  const root = new T.Group(); scene.add(root);
  const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.08, ...o });
  const enamel = std(0xf6e8d8), plum = std(0x4a3350), brass = std(0xd9b073, { metalness: 0.45, roughness: 0.3 }), rubber = std(0x2b2233, { roughness: 0.85 });
  const glass = new T.MeshPhysicalMaterial({ color: 0xcfe9f2, transparent: true, opacity: 0.24, roughness: 0.08, depthWrite: false, side: T.DoubleSide });
  const lensMat = new T.MeshBasicMaterial({ color: GOLD }), beaconMat = new T.MeshBasicMaterial({ color: MINT });
  const bot = new T.Group(); root.add(bot);
  const add = (geo, mat, x, y, z, parent = bot) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

  // chassis: forward is +z, like the performers
  add(new RoundedBoxGeometry(0.54, 0.26, 0.74, 5, 0.09), enamel, 0, 0.32, -0.04);
  add(new RoundedBoxGeometry(0.58, 0.1, 0.78, 4, 0.045), plum, 0, 0.18, -0.04);
  add(new RoundedBoxGeometry(0.55, 0.018, 0.75, 2, 0.008), brass, 0, 0.245, -0.04);
  // glass hopper with brass bands
  add(new T.CylinderGeometry(0.2, 0.2, 0.34, 40, 1, true), glass, 0, 0.62, -0.14);
  for (const y of [0.45, 0.79]) { const b = add(new T.TorusGeometry(0.2, 0.014, 10, 48), brass, 0, y, -0.14); b.rotation.x = Math.PI / 2; }
  add(new T.SphereGeometry(0.2, 32, 12, 0, 7, 0, Math.PI / 2), enamel, 0, 0.79, -0.14).scale.y = 0.5;
  add(new T.CylinderGeometry(0.035, 0.045, 0.05, 20), beaconMat, 0, 0.91, -0.14);
  // scanner head on a short neck
  add(new T.CylinderGeometry(0.03, 0.04, 0.12, 16), brass, 0, 0.48, 0.2);
  const head = new T.Group(); head.position.set(0, 0.6, 0.2); bot.add(head);
  add(new RoundedBoxGeometry(0.26, 0.17, 0.16, 5, 0.07), enamel, 0, 0, 0, head);
  const rim = add(new T.TorusGeometry(0.06, 0.013, 12, 40), brass, 0, 0, 0.083, head);
  add(new T.CircleGeometry(0.056, 40), std(0x20162b), 0, 0, 0.082, head);
  const lens = add(new T.CircleGeometry(0.038, 40), lensMat, 0, 0, 0.0845, head);
  add(new T.CircleGeometry(0.011, 20), new T.MeshBasicMaterial({ color: 0xffffff }), -0.014, 0.014, 0.086, head);
  // intake mouth, hose, side brushes
  add(new RoundedBoxGeometry(0.48, 0.09, 0.14, 4, 0.035), plum, 0, 0.075, 0.41);
  add(new RoundedBoxGeometry(0.42, 0.028, 0.02, 2, 0.008), rubber, 0, 0.055, 0.482);
  for (const sg of [-1, 1]) {
    const path = new T.CatmullRomCurve3([V(sg * 0.17, 0.6, -0.1), V(sg * 0.3, 0.56, 0.06), V(sg * 0.29, 0.3, 0.32), V(sg * 0.17, 0.11, 0.4)]);
    add(new T.TubeGeometry(path, 40, 0.032, 14), rubber, 0, 0, 0);
    for (let i = 1; i < 12; i++) { const p = path.getPoint(i / 12), r = add(new T.TorusGeometry(0.033, 0.005, 6, 20), brass, p.x, p.y, p.z); r.lookAt(p.clone().add(path.getTangent(i / 12))); }
  }
  const brushes = [-1, 1].map((sg) => {
    const g = new T.Group(); g.position.set(sg * 0.27, 0.035, 0.4); bot.add(g);
    add(new T.CylinderGeometry(0.045, 0.045, 0.03, 20), brass, 0, 0.025, 0, g);
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, m = add(new T.BoxGeometry(0.075, 0.008, 0.012), beaconMat, Math.cos(a) * 0.075, 0, Math.sin(a) * 0.075, g); m.rotation.y = -a; m.rotation.z = 0; }
    return g;
  });
  const wheels = [];
  for (const sg of [-1, 1]) for (const z of [-0.29, 0.2]) {
    const g = new T.Group(); g.position.set(sg * 0.285, 0.105, z); bot.add(g);
    const tyre = add(new T.CylinderGeometry(0.105, 0.105, 0.07, 32), rubber, 0, 0, 0, g); tyre.rotation.z = Math.PI / 2;
    for (let i = 0; i < 3; i++) { const m = add(new T.BoxGeometry(0.076, 0.014, 0.13), brass, 0, 0, 0, g); m.rotation.x = i * Math.PI / 3; }
    wheels.push(g);
  }
  // nameplates on both sides, status plate on the front
  const plate = new T.MeshBasicMaterial({ map: label(['GC', 'GARBAGE COLLECTOR'], { w: 512, h: 200, size: [104, 42], fg: '#4a3350', bg: '#ffd98a' }), transparent: true });
  for (const sg of [-1, 1]) { const m = add(new T.PlaneGeometry(0.42, 0.164), plate, sg * 0.2715, 0.345, -0.05); m.rotation.y = sg * Math.PI / 2; }
  const status = Object.fromEntries(['MARK', 'SWEEP', 'READY', 'KEEP'].map((k, i) => [k, label(k, { w: 320, h: 110, size: 78, fg: ['#ffd178', '#8bf3d3', '#e8def5', '#ff97b2'][i], bg: '#20162b' })]));
  const statusMat = new T.MeshBasicMaterial({ map: status.READY, transparent: true });
  add(new T.PlaneGeometry(0.26, 0.09), statusMat, 0, 0.345, 0.3315);

  // crystals: what the hopper holds, and the heap pads on the floor
  const jewel = new T.OctahedronGeometry(1);
  const gemMat = (c) => new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.28, flatShading: true });
  const collected = Array.from({ length: 4 }, (_, i) => { const m = add(jewel, gemMat(DIM), 0.085 * Math.cos(i * 2.2), 0.51 + 0.05 * (i % 2), -0.14 + 0.085 * Math.sin(i * 2.2)); m.scale.set(0.045, 0.065, 0.045); return m; });
  const names = {};
  const pads = Array.from({ length: 6 }, () => {
    const g = new T.Group(); root.add(g);
    add(new T.CylinderGeometry(0.15, 0.165, 0.028, 40), plum, 0, 0.014, 0, g);
    const ring = add(new T.TorusGeometry(0.15, 0.009, 10, 48), new T.MeshBasicMaterial({ color: MINT }), 0, 0.03, 0, g); ring.rotation.x = Math.PI / 2;
    const gem = new T.Mesh(jewel, gemMat(DIM)); root.add(gem);
    const tag = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthTest: false, fog: false })); tag.renderOrder = 5; root.add(tag);
    return { g, ring, gem, tag };
  });
  const beam = new T.Mesh(new T.CylinderGeometry(0.02, 0.13, 1, 32, 1, true), new T.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.3, depthWrite: false, side: T.DoubleSide, fog: false })); root.add(beam);

  const pathAt = (P, t) => {
    if (t <= P[0][0]) return P[0].slice(1);
    for (let i = 1; i < P.length; i++) if (t < P[i][0]) { const u = ss(P[i - 1][0], P[i][0], t); return [1, 2, 3].map((k) => T.MathUtils.lerp(P[i - 1][k], P[i][k], u)); }
    return P.at(-1).slice(1);
  };
  const travelled = (P, t) => { let d = 0, a = pathAt(P, P[0][0]); for (let i = 1; i <= 24; i++) { const b = pathAt(P, P[0][0] + (t - P[0][0]) * i / 24); d += (b[0] - a[0]) * Math.sin(b[2]) + (b[1] - a[1]) * Math.cos(b[2]); a = b; } return d; };

  return {
    // carried: world position of the crystal in BOMI's hand (scanned when gc.scan === 'gem')
    update(t, shot, { portrait, hide, carried }) {
      root.visible = !!(shot && shot.gc) && !hide; // hidden in coverage scans: mint parts would count as green pixels
      if (!root.visible) return;
      const gc = { ...shot.gc, ...(portrait ? shot.gc.p : {}) }, vt = viewTime(t), h = stateAt(vt), k = gc.scale || 1;
      bot.visible = !!gc.path;
      if (gc.path) { const [x, z, yaw] = pathAt(gc.path, t); bot.position.set(x, 0, z); bot.rotation.y = yaw; bot.scale.setScalar(k); for (const w of wheels) w.rotation.x = travelled(gc.path, t) / (0.105 * k); }
      root.updateMatrixWorld(true);
      const sweep = SWEEPS.find((s) => vt >= s.t - 0.75 && vt < s.t + 0.9), sucking = sweep && vt >= sweep.t - 0.45 && vt < sweep.t + 0.6;
      const mouth = bot.localToWorld(V(0, 0.07, 0.47));
      let aim = null;
      pads.forEach((p, i) => {
        const at = (gc.pads || []).find((q) => q[0] === i);
        p.g.visible = p.gem.visible = p.tag.visible = !!at; if (!at) return;
        const id = h.slots[i], done = h.marked.includes(id), swept = SWEEPS.find((s) => s.ids[i] && vt >= s.t && vt < s.t + 0.45);
        const s = k * 0.95, home = V(at[1], 0.2 * s + 0.012 * Math.sin(t * 1.9 + i), at[2]);
        p.g.position.set(at[1], 0, at[2]); p.g.scale.setScalar(s);
        const color = !id && !swept ? MINT : done ? GOLD : id === 'L' && h.unneeded ? ROSE : DIM;
        p.ring.material.color.set(color); p.gem.material.color.set(color); p.gem.material.emissive.set(color);
        p.gem.visible = !!id || !!swept; p.gem.position.copy(home); p.gem.rotation.y = t * 0.9 + i;
        let size = s;
        if (swept) { const u = (vt - swept.t) / 0.45, e = u * u; p.gem.position.lerp(mouth, e); p.gem.position.y += 0.1 * Math.sin(Math.PI * u); size *= 1 - 0.75 * e; p.gem.rotation.y += 9 * e; }
        else if (sucking && id && sweep.ids[i]) p.gem.position.x += 0.008 * Math.sin(t * 70 + i); // trembles before it is drawn in
        p.gem.scale.set(0.075, 0.115, 0.075).multiplyScalar(size);
        const text = id ? (done ? '✓ ' + id : id) : swept ? '' : 'FREE';
        p.tag.visible = !!text;
        if (text) { const key = text + color; p.tag.material.map = names[key] = names[key] || label(text, { fg: '#' + new T.Color(color === DIM ? 0xfff5ed : color).getHexString(), bg: 'rgba(28,18,40,0.82)' }); p.tag.position.set(at[1], 0.43 * s, at[2]); p.tag.scale.set(0.25 * s, 0.125 * s, 1); }
        if (h.pulse && h.pulse[1] === id) aim = home;
      });
      if (gc.scan === 'gem' && carried) aim = carried.clone();
      // scanner: turn the head toward the target; the beam only exists while something is being visited
      const eye = head.getWorldPosition(V()), look = aim || (sucking && gc.pads ? V(...(([, x, z]) => [x, 0.1, z])(gc.pads.find((q) => sweep.ids[q[0]]) || gc.pads[0])) : null);
      head.rotation.set(0, 0, 0);
      if (look && gc.path) { const l = bot.worldToLocal(look.clone()).sub(head.position); head.rotation.set(T.MathUtils.clamp(Math.atan2(-l.y, Math.hypot(l.x, l.z)), -0.5, 0.75), T.MathUtils.clamp(Math.atan2(l.x, l.z), -1.9, 1.9), 0, 'YXZ'); }
      else head.rotation.y = 0.18 * Math.sin(t * 1.3);
      head.updateMatrixWorld(true);
      const on = aim && gc.path && !gc.asleep;
      beam.visible = !!on;
      if (on) {
        const a = lens.getWorldPosition(V()), d = aim.clone().sub(a), len = d.length();
        beam.position.copy(a).addScaledVector(d, 0.5); beam.quaternion.setFromUnitVectors(V(0, -1, 0), d.normalize()); beam.scale.set(k, len, k);
        beam.material.color.set(gc.scan === 'gem' ? ROSE : GOLD); beam.material.opacity = 0.26 + 0.06 * Math.sin(t * 11);
      }
      const mode = gc.asleep ? 'READY' : gc.scan === 'gem' ? 'KEEP' : sweep ? 'SWEEP' : aim ? 'MARK' : 'READY';
      statusMat.map = status[mode];
      const tone = { MARK: GOLD, SWEEP: MINT, KEEP: ROSE, READY: DIM }[mode];
      lensMat.color.set(tone); beaconMat.color.set(tone === DIM ? 0xe8def5 : tone);
      rim.scale.setScalar(1);
      brushes.forEach((b, i) => { b.rotation.y = (i ? 1 : -1) * t * (mode === 'SWEEP' ? 13 : 2.2); });
      const held = t >= 23.56 + 0.45 ? 4 : t >= 4.45 ? 2 : 0; // P, Q, then X, Y
      collected.forEach((m, i) => { m.visible = i < held; m.rotation.y = t * 0.5 + i; });
    },
  };
}
