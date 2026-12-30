// The garbage collector as a real machine: a street-sweeper sized robot that scans crystals (mark) and draws the
// unreachable ones into its glass hopper (sweep). It has no state of its own. Every frame is computed from the song
// time, the shot's `gc` block and gcgraph.stateAt, so the machine can never disagree with the board.
//   shot.gc = { path: [[t, x, z, yaw], ...], pads: [[slot, x, z], ...], scale, scan: 'gem', heap: [x, z], p: {portrait overrides} }
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { stateAt, viewTime, SWEEPS, BIRTH } from './gcgraph.mjs';

const V = (...v) => new T.Vector3(...v);
const ss = (a, b, x) => T.MathUtils.smoothstep(x, a, b);
const GOLD = 0xffc75a, MINT = 0x6fe8c4, ROSE = 0xff4b52, DIM = 0xaeb6bf;

export function label(text, { w = 256, h = 128, size = 84, fg = '#fff5ed', bg = null } = {}) {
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
  const enamel = std(0xf6e8d8), plum = std(0x2a2c30), brass = std(0xd9b073, { metalness: 0.45, roughness: 0.3 }), rubber = std(0x17181b, { roughness: 0.85 });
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
  add(new T.CircleGeometry(0.056, 40), std(0x0b0b0d), 0, 0, 0.082, head);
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
  const plate = new T.MeshBasicMaterial({ map: label(['GC', 'GARBAGE COLLECTOR'], { w: 512, h: 200, size: [104, 42], fg: '#17181b', bg: '#ffd98a' }), transparent: true });
  for (const sg of [-1, 1]) { const m = add(new T.PlaneGeometry(0.42, 0.164), plate, sg * 0.2715, 0.345, -0.05); m.rotation.y = sg * Math.PI / 2; }
  const status = Object.fromEntries(['MARK', 'SWEEP', 'READY', 'KEEP'].map((k, i) => [k, label(k, { w: 320, h: 110, size: 78, fg: ['#ffd178', '#8bf3d3', '#e8ebef', '#ff6d6d'][i], bg: '#0b0b0d' })]));
  const statusMat = new T.MeshBasicMaterial({ map: status.READY, transparent: true });
  add(new T.PlaneGeometry(0.26, 0.09), statusMat, 0, 0.345, 0.3315);

  // crystals: what the hopper holds, and the heap pads on the floor
  const jewel = new T.OctahedronGeometry(1);
  const gemMat = (c) => new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.28, flatShading: true });
  const collected = Array.from({ length: 4 }, (_, i) => { const m = add(jewel, gemMat(DIM), 0.085 * Math.cos(i * 2.2), 0.51 + 0.05 * (i % 2), -0.14 + 0.085 * Math.sin(i * 2.2)); m.scale.set(0.06, 0.09, 0.06); return m; });
  const names = {};
  const pads = Array.from({ length: 6 }, () => {
    const g = new T.Group(); root.add(g);
    add(new T.CylinderGeometry(0.15, 0.165, 0.028, 40), plum, 0, 0.014, 0, g);
    const ring = add(new T.TorusGeometry(0.15, 0.009, 10, 48), new T.MeshBasicMaterial({ color: MINT }), 0, 0.03, 0, g); ring.rotation.x = Math.PI / 2;
    const gem = new T.Mesh(jewel, gemMat(DIM)); root.add(gem);
    const tag = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthTest: false, fog: false })); tag.renderOrder = 5; root.add(tag);
    const ghost = new T.Mesh(jewel, new T.MeshBasicMaterial({ color: MINT, wireframe: true, transparent: true, opacity: 0.7, fog: false })); root.add(ghost);
    return { g, ring, gem, tag, ghost };
  });
  // the heap as a place: a bed of empty slots that object A grows out of
  const heap = new T.Group(); root.add(heap);
  const TOP = 0.13, bedMat = std(0x1d1f22, { roughness: 0.6 });
  add(new RoundedBoxGeometry(1.0, 0.12, 0.66, 5, 0.05), enamel, 0, 0.06, 0, heap);
  add(new RoundedBoxGeometry(0.93, 0.02, 0.59, 3, 0.01), bedMat, 0, 0.12, 0, heap);
  add(new RoundedBoxGeometry(0.95, 0.01, 0.61, 2, 0.005), brass, 0, 0.12, 0, heap);
  add(new T.PlaneGeometry(0.3, 0.085), new T.MeshBasicMaterial({ map: label('HEAP', { w: 360, h: 102, size: 82, fg: '#17181b', bg: '#ffd98a' }), transparent: true }), 0, 0.05, 0.337, heap);
  const slots = [[0, 0.06], [-0.32, 0.13], [0.32, 0.13], [-0.32, -0.15], [0, -0.19], [0.32, -0.15]].map(([x, z], i) => {
    const m = add(new T.TorusGeometry(i ? 0.09 : 0.125, 0.007, 10, 48), new T.MeshBasicMaterial({ color: MINT }), x, TOP, z, heap); m.rotation.x = Math.PI / 2; return m;
  });
  const born = add(jewel, gemMat(0xbfe3ff), 0, 0, 0.06, heap);
  const glow = (o) => new T.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false, ...o });
  const shaftMap = (() => { const c = document.createElement('canvas'); c.width = 8; c.height = 128; const g = c.getContext('2d'), d = g.createLinearGradient(0, 0, 0, 128); d.addColorStop(0, '#ffffff00'); d.addColorStop(1, '#ffffffff'); g.fillStyle = d; g.fillRect(0, 0, 8, 128); return new T.CanvasTexture(c); })();
  const shaft = add(new T.CylinderGeometry(0.2, 0.115, 0.8, 40, 1, true), glow({ map: shaftMap }), 0, TOP + 0.4, 0.06, heap);
  const wave = add(new T.RingGeometry(0.93, 1, 64), glow(), 0, TOP + 0.012, 0.06, heap); wave.rotation.x = -Math.PI / 2;
  const chips = Array.from({ length: 26 }, (_, i) => add(jewel, i % 3 ? gemMat(0xbfe3ff) : gemMat(GOLD), 0, 0, 0, heap));
  const bornTag = new T.Sprite(new T.SpriteMaterial({ map: label('A', { bg: 'rgba(8,8,10,0.86)' }), transparent: true, depthTest: false, fog: false })); bornTag.renderOrder = 5; heap.add(bornTag);
  // t is song time: chips lift out of the heap and spiral in, the crystal pushes up through its slot
  const grow = (t) => {
    const u = T.MathUtils.clamp((t - BIRTH.from) / (BIRTH.t - BIRTH.from), 0, 1), k = ss(0.12, 1, u), after = t - BIRTH.t;
    const pop = after > 0 ? 1 + 0.16 * Math.exp(-after * 6) * Math.cos(after * 14) : 1, size = 2.5 * (0.25 + 0.75 * k) * pop;
    const rest = TOP + 0.33 + 0.5 * ss(-0.1, 0.75, after) + (after > 0 ? 0.012 * Math.sin(after * 2.2) : 0); // then it floats up between them
    born.visible = u > 0.05; born.scale.set(0.075, 0.115, 0.075).multiplyScalar(size); born.position.y = T.MathUtils.lerp(TOP - 0.22, rest, k);
    born.rotation.y = 5.5 * k * k + t * 0.5; born.material.emissiveIntensity = 0.3 + 0.75 * Math.sin(Math.PI * Math.min(1, u)) + (after > 0 ? 0.7 * Math.exp(-after * 4) : 0);
    slots[0].material.color.set(u > 0 ? (after >= 0 ? 0xbfe3ff : 0xfff0c9) : MINT);
    shaft.material.opacity = 0.5 * ss(0, 0.25, u) * (after > 0 ? Math.exp(-after * 2.4) : 1); shaft.visible = shaft.material.opacity > 0.01;
    wave.visible = after >= 0 && after < 0.6; wave.scale.setScalar(0.13 + 0.75 * Math.sqrt(Math.max(0, after))); wave.material.opacity = 0.8 * (1 - after / 0.6);
    chips.forEach((m, i) => {
      const s = (i * 0.618) % 1, v = T.MathUtils.clamp((u - 0.5 * s) / 0.48, 0, 1); m.visible = v > 0 && v < 1; if (!m.visible) return;
      const a = i * 2.4 + v * 3.6, r = (0.2 + 0.24 * ((i * 0.37) % 1)) * (1 - v * v);
      m.position.set(Math.cos(a) * r, TOP + 0.02 + 0.42 * Math.sin(v * Math.PI * 0.72), 0.06 + Math.sin(a) * r * 0.62);
      m.scale.set(0.013, 0.021, 0.013).multiplyScalar(0.5 + Math.sin(Math.PI * v)); m.rotation.set(v * 5, v * 7 + i, 0);
    });
    const show = ss(0, 0.2, after); bornTag.visible = show > 0; bornTag.position.set(0, rest, 0.08); bornTag.scale.set(0.3 * show, 0.15 * show, 1);
  };
  const beam = new T.Mesh(new T.CylinderGeometry(0.02, 0.13, 1, 32, 1, true), new T.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.3, depthWrite: false, side: T.DoubleSide, fog: false })); root.add(beam);

  const pathAt = (P, t) => {
    if (t <= P[0][0]) return P[0].slice(1);
    for (let i = 1; i < P.length; i++) if (t < P[i][0]) { const u = ss(P[i - 1][0], P[i][0], t); return [1, 2, 3].map((k) => T.MathUtils.lerp(P[i - 1][k], P[i][k], u)); }
    return P.at(-1).slice(1);
  };
  const travelled = (P, t) => { let d = 0, a = pathAt(P, P[0][0]); for (let i = 1; i <= 24; i++) { const b = pathAt(P, P[0][0] + (t - P[0][0]) * i / 24); d += (b[0] - a[0]) * Math.sin(b[2]) + (b[1] - a[1]) * Math.cos(b[2]); a = b; } return d; };

  return {
    // where the intake is for this shot, or null when the machine is not in it
    mouthAt(t, shot, portrait) {
      const gc = shot && shot.gc ? { ...shot.gc, ...(portrait ? shot.gc.p : {}) } : {}; if (!gc.path) return null;
      const [x, z, yaw] = pathAt(gc.path, t), k = gc.scale || 1; return V(x + 0.47 * k * Math.sin(yaw), 0.09 * k, z + 0.47 * k * Math.cos(yaw));
    },
    // act: aim and suction decided by gcstage; carried: world position of the crystal in BOMI's hand (scanned when gc.scan === 'gem')
    update(t, shot, { portrait, hide, carried, act = {} }) {
      root.visible = !!(shot && shot.gc) && !hide; // hidden in coverage scans: mint parts would count as green pixels
      if (!root.visible) return;
      const gc = { ...shot.gc, ...(portrait ? shot.gc.p : {}) }, vt = viewTime(t), h = stateAt(vt), k = gc.scale || 1;
      heap.visible = !!gc.heap;
      if (gc.heap) { heap.position.set(gc.heap[0], 0, gc.heap[1]); heap.scale.setScalar(1.12); grow(t); }
      bot.visible = !!gc.path;
      if (gc.path) { const [x, z, yaw] = pathAt(gc.path, t); bot.position.set(x, 0, z); bot.rotation.y = yaw; bot.scale.setScalar(k); for (const w of wheels) w.rotation.x = travelled(gc.path, t) / (0.105 * k); }
      root.updateMatrixWorld(true);
      const sweep = SWEEPS.find((s) => vt >= s.t - 0.75 && vt < s.t + 0.9), sucking = act.suck || sweep && vt >= sweep.t - 0.45 && vt < sweep.t + 0.6;
      const mouth = bot.localToWorld(V(0, 0.07, 0.47));
      let aim = act.aim || null;
      pads.forEach((p, i) => {
        const at = (gc.pads || []).find((q) => q[0] === i);
        p.g.visible = p.gem.visible = p.tag.visible = !!at; p.ghost.visible = false; if (!at) return;
        const float = at[3]; p.g.visible = !float; // [slot, x, z, y]: the slot hangs in the air at height y
        const id = h.slots[i], done = h.marked.includes(id), swept = SWEEPS.find((s) => s.ids[i] && vt >= s.t && vt < s.t + 0.45);
        const s = gc.gem || 2, home = V(at[1], (float || 0.03 + 0.118 * s) + 0.014 * Math.sin(t * 1.9 + i), at[2]);
        p.g.position.set(at[1], 0, at[2]); p.g.scale.set(0.56 * s, 1, 0.56 * s);
        const color = !id && !swept ? MINT : done ? GOLD : id === 'L' && h.unneeded ? ROSE : DIM;
        p.ring.material.color.set(color); p.gem.material.color.set(color); p.gem.material.emissive.set(color);
        p.gem.visible = !!id || !!swept; p.gem.position.copy(home); p.gem.rotation.y = t * 0.9 + i;
        let size = s;
        if (swept) { const u = (vt - swept.t) / 0.45, e = u * u; p.gem.position.lerp(mouth, e); p.gem.position.y += 0.1 * Math.sin(Math.PI * u); size *= 1 - 0.82 * e; p.gem.rotation.y += 9 * e; }
        else if (sucking && id && sweep && sweep.ids[i]) p.gem.position.x += 0.014 * Math.sin(t * 70 + i); // trembles before it is drawn in
        const fresh = { C: 29.25, D: 29.85 }[id]; if (fresh) size *= ss(0, 0.16, t - fresh) * (1 + 0.5 * Math.exp(-(t - fresh) * 6));
        p.gem.scale.set(0.075, 0.115, 0.075).multiplyScalar(size);
        if (float && !id && !swept) { p.ghost.visible = true; p.ghost.position.copy(home); p.ghost.rotation.y = t * 0.5; p.ghost.scale.set(0.075, 0.115, 0.075).multiplyScalar(s); }
        const text = id ? (done ? '✓ ' + id : id) : swept ? '' : 'FREE';
        p.tag.visible = !!text;
        if (text) { const key = text + color; p.tag.material.map = names[key] = names[key] || label(text, { fg: '#' + new T.Color(color === DIM ? 0xfff5ed : color).getHexString(), bg: 'rgba(8,8,10,0.86)' }); p.tag.position.set(at[1], id || float ? home.y : 0.11, at[2] + 0.02); p.tag.scale.set(0.15 * s, 0.075 * s, 1); }
        if (h.pulse && h.pulse[1] === id) aim = home;
      });
      if (gc.scan === 'gem' && carried) aim = carried.clone();
      // scanner: turn the head toward the target; the beam only exists while something is being visited
      const eye = head.getWorldPosition(V()), look = aim || (sucking && sweep && gc.pads ? V(...(([, x, z]) => [x, 0.1, z])(gc.pads.find((q) => sweep.ids[q[0]]) || gc.pads[0])) : null);
      head.rotation.set(0, 0, 0);
      if (look && gc.path) { const l = bot.worldToLocal(look.clone()).sub(head.position); head.rotation.set(T.MathUtils.clamp(Math.atan2(-l.y, Math.hypot(l.x, l.z)), -0.5, 0.75), T.MathUtils.clamp(Math.atan2(l.x, l.z), -1.9, 1.9), 0, 'YXZ'); }
      else head.rotation.y = 0.18 * Math.sin(t * 1.3);
      head.updateMatrixWorld(true);
      const on = aim && gc.path;
      beam.visible = !!on;
      if (on) {
        const a = lens.getWorldPosition(V()), d = aim.clone().sub(a), len = d.length();
        beam.position.copy(a).addScaledVector(d, 0.5); beam.quaternion.setFromUnitVectors(V(0, -1, 0), d.normalize()); beam.scale.set(k * (act.aim ? 0.6 : 1), len, k * (act.aim ? 0.6 : 1));
        beam.material.color.set(gc.scan === 'gem' ? ROSE : act.suck ? 0xdff7ff : GOLD); beam.material.opacity = (act.suck ? 0.12 : 0.24) + 0.06 * Math.sin(t * 11);
      }
      const mode = gc.scan === 'gem' ? 'KEEP' : sweep || act.suck ? 'SWEEP' : aim ? 'MARK' : 'READY';
      statusMat.map = status[mode];
      const tone = { MARK: GOLD, SWEEP: MINT, KEEP: ROSE, READY: DIM }[mode];
      lensMat.color.set(tone); beaconMat.color.set(tone === DIM ? 0xe8ebef : tone);
      rim.scale.setScalar(1);
      brushes.forEach((b, i) => { b.rotation.y = (i ? 1 : -1) * t * (mode === 'SWEEP' ? 13 : 2.2); });
      const held = t >= 23.56 + 0.45 ? 4 : t >= 4.45 ? 2 : 0; // P, Q, then X, Y
      collected.forEach((m, i) => { m.visible = i < held; m.rotation.y = t * 0.5 + i; });
    },
  };
}
