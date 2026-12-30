// LET ME GO: the performers are the objects. A marker above each head names the object she stands for, cords are the
// references (Root post -> wrist -> wrist, or fingertip -> partner when they point at each other), and in the last verse
// unreleased objects pour out of the cache and pile up. Everything is a pure function of song time and gcgraph.
//   shot.gc.tie = { who: {seol: 'A', bomi: 'B'}, root: [x, z], point: bool, save: t }, shot.gc.wind = t0
import * as T from 'three';
import { stateAt, viewTime, SWEEPS, ROOT_CUT } from './gcgraph.mjs';
import { label } from './gcmachine.js';

const V = (...v) => new T.Vector3(...v);
const ss = (a, b, x) => T.MathUtils.smoothstep(x, a, b);
const GOLD = 0xffb52e, ICE = 0xd9efff, GREY = 0x6d7278, LEAK = 0x9fd4ff;
const SNAP = 2.42, LEAK_FROM = 32.7, LEAK_TO = 38.6, N = 520;
const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

export function stage(scene) {
  const root = new T.Group(); scene.add(root);
  const add = (geo, mat, parent = root) => { const m = new T.Mesh(geo, mat); parent.add(m); return m; };
  const basic = (o) => new T.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, ...o });
  const jewel = new T.OctahedronGeometry(1);

  // ---- Root: a brass mooring post with a lit orb
  const post = new T.Group(); root.add(post);
  const brass = new T.MeshStandardMaterial({ color: 0xd9b073, metalness: 0.5, roughness: 0.3 }), iron = new T.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.5 });
  const cyl = (r0, r1, h, y, m) => { const c = add(new T.CylinderGeometry(r0, r1, h, 40), m, post); c.position.y = y; return c; };
  cyl(0.17, 0.2, 0.08, 0.04, iron); cyl(0.045, 0.06, 1.0, 0.56, brass); cyl(0.1, 0.06, 0.07, 1.08, brass);
  const orb = add(new T.SphereGeometry(0.105, 32, 20), new T.MeshBasicMaterial({ color: 0xffd27a, fog: false }), post); orb.position.y = 1.2;
  const sign = add(new T.PlaneGeometry(0.36, 0.135), basic({ map: label('ROOT', { w: 384, h: 144, size: 104, fg: '#17181b', bg: '#ffd27a' }) }), post); sign.position.set(0, 0.8, 0.075);

  // ---- markers above the heads
  const maps = {}, markers = ['seol', 'bomi'].map((id) => {
    const gem = add(jewel, new T.MeshStandardMaterial({ flatShading: true })), tag = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthTest: false, fog: false }));
    tag.renderOrder = 6; root.add(tag); return { id, gem, tag };
  });

  // ---- cords: a bright core and a soft sheath, rebuilt every frame
  const cords = Array.from({ length: 4 }, () => [0.0085, 0.022].map((r, i) => { const m = add(new T.BufferGeometry(), basic()); m.userData = { r, i }; m.frustumCulled = false; return m; }));
  const cones = cords.map(() => add(new T.ConeGeometry(0.035, 0.09, 20), basic())), beads = cords.map(() => add(new T.SphereGeometry(0.03, 16, 12), basic({ color: 0xffffff })));
  const cuffs = Array.from({ length: 4 }, () => add(new T.TorusGeometry(0.036, 0.0075, 10, 32), basic()));
  const strand = (n, pts, color, alpha = 1) => cords[n].forEach((m) => {
    m.geometry.dispose(); m.geometry = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, m.userData.r, 8);
    m.material.color.set(color).multiplyScalar(m.userData.i ? 1 : 1.3); m.material.opacity = alpha * (m.userData.i ? 0.28 : 1); m.visible = alpha > 0.01;
  });
  const hang = (p, q, sag, n = 9) => Array.from({ length: n }, (_, i) => { const u = i / (n - 1), v = p.clone().lerp(q, u); v.y -= 4 * sag * u * (1 - u); return v; });
  const snap = (n, p, q, age, color) => { // two loose ends spring back and fade
    const mid = p.clone().lerp(q, 0.5), k = 1 - Math.exp(-age * 9), fade = 1 - ss(0.25, 0.6, age);
    [p, q].forEach((w, i) => { const tip = mid.clone().lerp(w, 0.7 * k); tip.y -= 0.22 * k; tip.z += 0.05 * Math.sin(age * 30) * (1 - k); strand(n + i, hang(w, tip, 0.05 * k + 0.02), color, fade); });
  };

  // ---- wind into the intake
  const streaks = Array.from({ length: 46 }, () => add(new T.BoxGeometry(1, 1, 1), basic({ color: 0xdff7ff, blending: T.AdditiveBlending })));
  const shards = Array.from({ length: 14 }, () => add(jewel, new T.MeshStandardMaterial({ color: GREY, flatShading: true })));

  // ---- the leak: objects nobody can free fall out of the cache shelves and stay
  const leak = new T.Group(); root.add(leak);
  const heapMat = new T.MeshStandardMaterial({ color: 0xffffff, flatShading: true, emissive: 0x2a7dff, emissiveIntensity: 0.2 });
  const pile = new T.InstancedMesh(jewel, heapMat, N); pile.frustumCulled = false; leak.add(pile);
  const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i <= 180; i++) { const a = i / 180 * Math.PI * 2, r = 196 + 26 * Math.sin(a * 3 + 1) + 17 * Math.sin(a * 7) + 9 * Math.sin(a * 13 + 2); g.lineTo(256 + r * Math.cos(a), 256 + r * Math.sin(a)); } g.fill(); return new T.CanvasTexture(c); })();
  const pools = [[-1.5, -2.2, 1.9], [1.5, -2.2, 1.9], [0, -1.7, 2.4]].map(([x, z, r], i) => { const m = add(new T.PlaneGeometry(1, 1), new T.MeshStandardMaterial({ color: 0x1c6fd6, emissive: 0x0a3c86, roughness: 0.1, metalness: 0.1, map: blob, transparent: true, depthWrite: false }), leak); m.rotation.x = -Math.PI / 2; m.rotation.z = i * 2; m.position.set(x, 0.006 + 0.001 * i, z); m.userData.r = r; return m; });
  const drips = Array.from({ length: 18 }, (_, i) => { const m = add(new T.CylinderGeometry(1, 1, 1, 10), new T.MeshStandardMaterial({ color: 0x3b9bff, emissive: 0x1252a8, roughness: 0.12 }), leak); m.userData = { x: (i % 2 ? 1 : -1) * (0.85 + 1.25 * rnd(i, 1)), y: 0.34 + 0.51 * Math.floor(1 + 4 * rnd(i, 2)), t: LEAK_FROM + 2.6 * rnd(i, 3) }; return m; });
  const clear = [[0, 0.02], [-1.25, 0.02]]; // BOMI's two marks: nothing lands on her feet
  const items = Array.from({ length: N }, (_, i) => {
    const side = i % 2 ? 1 : -1, from = V(side * (0.95 + 1.1 * rnd(i, 4)), 0.6 + 0.51 * Math.floor(5 * rnd(i, 5)), -2.5);
    let x = side * 2.7 * Math.pow(rnd(i, 6), 0.75), z = -2.25 + 2.65 * Math.pow(rnd(i, 7), 1.35);
    for (const [cx, cz] of clear) { const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz) || 1; if (d < 0.36) { x = cx + dx / d * 0.4; z = cz + dz / d * 0.4; } }
    const at = LEAK_FROM + (LEAK_TO - LEAK_FROM) * Math.pow((i + 0.5) / N, 0.62), s = 0.75 + 0.5 * rnd(i, 8);
    return { from, x, z, at, s, y: 0.05 + 0.42 * (i / N) * Math.exp(-(z + 2.25) * 1.15) * rnd(i, 9), spin: [6 * rnd(i, 10), 6 * rnd(i, 11), 6 * rnd(i, 12)] };
  });
  const M = new T.Matrix4(), Q = new T.Quaternion(), C = new T.Color(), HOT = new T.Color(LEAK), WASTE = new T.Color(0x47617f);
  const flow = (t) => {
    items.forEach((o, i) => {
      const a = t - o.at, u = Math.min(1, a / 0.8), p = o.from.clone().lerp(V(o.x, o.y, o.z), u); p.y += 0.75 * u * (1 - u);
      if (u < 1) Q.setFromEuler(new T.Euler(o.spin[0] + a * 5, o.spin[1] + a * 4, o.spin[2])); else Q.setFromEuler(new T.Euler(1.2 + 0.4 * Math.sin(o.spin[0]), o.spin[1], 0));
      const s = a < 0 ? 0 : o.s * Math.min(1, a / 0.1); pile.setMatrixAt(i, M.compose(p, Q, V(0.048 * s, 0.078 * s, 0.048 * s))); pile.setColorAt(i, C.copy(HOT).lerp(WASTE, ss(0.7, 2.2, a)));
    });
    pile.instanceMatrix.needsUpdate = true; pile.instanceColor.needsUpdate = true;
    pools.forEach((m, i) => { const k = ss(LEAK_FROM + 0.4 * i, LEAK_TO + 0.8, t); m.scale.setScalar(0.01 + m.userData.r * 2 * Math.sqrt(k)); m.material.opacity = 0.86 * ss(0, 0.04, k); m.visible = k > 0; });
    drips.forEach((m) => { const { x, y, t: t0 } = m.userData, k = T.MathUtils.clamp((t - t0) / 0.9, 0, 1), len = y * k * k; m.visible = k > 0; const r = 0.011 + 0.003 * Math.sin(t * 7 + x * 9); m.scale.set(r, Math.max(0.001, len), r); m.position.set(x, y - len / 2, -2.5); });
  };

  // ---- bound: the references she cannot drop. Each cord is pulled tight around whatever is at that height (a convex hull of body
  // and arms, so it bridges gaps like a real rope), and is held by lines from the cache shelves.
  const RED = 0xff4a5c, ropes = Array.from({ length: 10 }, () => add(new T.BufferGeometry(), new T.MeshStandardMaterial({ color: 0xd9263c, emissive: RED, emissiveIntensity: 0.55, roughness: 0.4 })));
  ropes.forEach((m) => { m.frustumCulled = false; });
  const tube = (m, pts, r, closed = false) => { m.visible = true; m.geometry.dispose(); m.geometry = new T.TubeGeometry(new T.CatmullRomCurve3(pts, closed, 'centripetal'), closed ? 160 : 24, r, 8, closed); };
  // the floor under the fallen performer: a cool pool of light and the shadow of her body
  const disc = (stops) => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), k = g.createRadialGradient(128, 128, 0, 128, 128, 128); stops.forEach(([o, a]) => k.addColorStop(o, `rgba(255,255,255,${a})`)); g.fillStyle = k; g.fillRect(0, 0, 256, 256); return new T.CanvasTexture(c); };
  const rest = add(new T.PlaneGeometry(3.4, 2.6), basic({ map: disc([[0, 0.9], [0.45, 0.4], [1, 0]]), color: 0x3a3c40, opacity: 0.6 })), under = add(new T.PlaneGeometry(1.75, 0.72), basic({ map: disc([[0, 1], [0.5, 0.75], [1, 0]]), color: 0x000000, opacity: 0.85 }));
  rest.rotation.x = under.rotation.x = -Math.PI / 2; rest.renderOrder = 1; under.renderOrder = 2;
  const bind = (idol, t) => {
    const w = (n) => idol.b(n).getWorldPosition(V()), H = w('hips'), Ch = w('chest'), Nk = w('neck');
    const bones = [['hips', 'spine', 0.125], ['spine', 'chest', 0.105], ['chest', 'neck', 0.118]].map(([a, b, r]) => [w(a), w(b), r]);
    for (const s of ['left', 'right']) bones.push([w(s + 'UpperArm'), w(s + 'LowerArm'), 0.05], [w(s + 'LowerArm'), w(s + 'Hand'), 0.042]);
    [[0.78, 0.05, 0], [0.55, -0.07, 1.1], [0.34, 0.06, 2.3]].forEach(([k, tilt, ph], i) => {
      const y0 = H.y + (Nk.y - H.y) * k, plane = (x, z) => y0 + tilt * (x - H.x) + 0.12 * tilt * (z - H.z), disks = [];
      for (const [a, b, r] of bones) for (let j = 0; j <= 14; j++) { const p = a.clone().lerp(b, j / 14), d = Math.abs(p.y - plane(p.x, p.z)); if (d < r) disks.push([p.x, p.z, Math.sqrt(r * r - d * d) * 0.35 + r * 0.65]); }
      if (!disks.length) return;
      const hull = []; for (let j = 0; j < 72; j++) { const a = j / 72 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); let best = null, m = -1e9; for (const d of disks) { const v = d[0] * c + d[1] * s + d[2]; if (v > m) { m = v; best = d; } } const x = best[0] + (best[2] + 0.012) * c, z = best[1] + (best[2] + 0.012) * s, q = hull.at(-1); if (!q || Math.hypot(q.x - x, q.z - z) > 0.012) hull.push(V(x, plane(x, z), z)); }
      tube(ropes[i], hull, 0.0085, true);
      for (const side of [-1, 1]) { // taut lines to the shelves, trembling as she pulls
        const from = hull.reduce((m, p) => (p.x * side > m.x * side ? p : m)), to = V(side * (1.05 + 0.32 * ((i * 2 + (side > 0 ? 1 : 0)) % 3)), 0.75 + 0.51 * ((i + (side > 0 ? 1 : 0)) % 4), -2.45);
        const n = ropes[4 + i * 2 + (side > 0 ? 1 : 0)], pts = Array.from({ length: 7 }, (_, j) => { const u = j / 6, p = from.clone().lerp(to, u); p.y += Math.sin(Math.PI * u) * 0.006 * Math.sin(t * 46 + ph + j); return p; });
        tube(n, pts, 0.007);
      }
    });
  };

  return {
    // -> { aim, suck }: what the collector looks at and whether it is drawing something in
    update(t, shot, { idols, portrait, hide, mouth }) {
      const gc = shot.gc ? { ...shot.gc, ...(portrait ? shot.gc.p : {}) } : {}, tie = gc.tie, vt = viewTime(t), h = stateAt(vt);
      const bone = (id, n) => idols[id].b(n).getWorldPosition(V()), wrist = (id, s) => bone(id, s + 'Hand');
      [...cords.flat(), ...cones, ...beads, ...cuffs, ...streaks, ...shards].forEach((m) => { m.visible = false; });
      markers.forEach((m) => { m.gem.visible = m.tag.visible = false; });
      const out = {}; let nc = 0;
      const cuff = (id, s, color) => { const m = cuffs[nc++], w = wrist(id, s), e = bone(id, s + 'LowerArm'); m.visible = true; m.material.color.set(color).multiplyScalar(1.2); m.position.copy(w).lerp(e, 0.06); m.quaternion.setFromUnitVectors(V(0, 0, 1), w.sub(e).normalize()); };
      const bead = (n, pts, u, s = 1) => { const c = new T.CatmullRomCurve3(pts); beads[n].visible = true; beads[n].position.copy(c.getPoint(u)); beads[n].scale.setScalar(s); };

      if (t < 2.8) { // opening: slack while they walk side by side, taut just before it gives
        const p = wrist('seol', 'left'), q = wrist('bomi', 'right'); cuff('seol', 'left', GOLD); cuff('bomi', 'right', GOLD);
        if (t < SNAP) { const pts = hang(p, q, 0.13 * (1 - ss(2.1, SNAP - 0.04, t))); strand(0, pts, GOLD); bead(0, pts, (t * 0.8) % 1); }
        else snap(0, p, q, t - SNAP, GOLD);
      }

      post.visible = !!(tie && tie.root);
      if (tie) {
        const ids = Object.keys(tie.who), of = Object.fromEntries(ids.map((k) => [tie.who[k], k]));
        if (tie.root) { post.position.set(tie.root[0], 0, tie.root[1]); orb.scale.setScalar(1 + 0.05 * Math.sin(t * 3)); }
        const top = tie.root && V(tie.root[0], 1.2, tie.root[1]), live = new Set(h.trace().map((e) => e[1]));
        const lit = (x) => (tie.save ? (x === tie.who.bomi ? t >= tie.save : true) : h.marked.includes(x));
        let n = 0;
        for (const [a, b] of h.edges) {
          if (!of[b] || (a === 'Root' ? !top : !of[a])) continue;
          let p, q, sag = 0.1;
          const on = lit(b) || (a === 'Root' && live.has(b)), color = on ? GOLD : live.has(b) ? ICE : GREY;
          if (a !== 'Root' && tie.point) { // pointer: out of the index finger, into the partner's chest
            const s = of[a] === 'seol' ? 'left' : 'right', c = bone(of[b], 'chest'), tip = bone(of[a], s + 'IndexDistal'), d = c.clone().sub(tip).setY(0).normalize();
            p = tip.addScaledVector(d, 0.03); q = c.addScaledVector(d, -0.2); q.y += of[a] === 'seol' ? 0.05 : -0.03; sag = 0;
          } else { p = a === 'Root' ? top.clone() : wrist(of[a], 'left'); q = wrist(of[b], 'right'); if (a !== 'Root') cuff(of[a], 'left', color); cuff(of[b], 'right', color); }
          const len = p.distanceTo(q); sag = Math.min(sag, len * 0.2); if (tie.save && t < tie.save) sag *= 0.2;
          const pts = hang(p, q, sag); strand(n, pts, color);
          if (tie.point && a !== 'Root') { const d = q.clone().sub(p).normalize(); cones[n].visible = true; cones[n].material.color.set(color); cones[n].position.copy(q); cones[n].quaternion.setFromUnitVectors(V(0, 1, 0), d); }
          const pulse = h.pulse && h.pulse[0] === a && h.pulse[1] === b && !tie.save;
          if (tie.save) { const u = T.MathUtils.clamp((t - tie.save + (a === 'Root' ? 0.8 : 0.4)) / 0.4, 0, 1); if (u > 0 && u < 1) bead(n, pts, u, 1.7); }
          else if (pulse) bead(n, pts, h.pulse[2], 1.7);
          else if (live.has(b)) bead(n, pts, (t * 0.8) % 1, 0.8);
          n++;
        }
        const age = t - ROOT_CUT;
        if (top && of.X && age >= 0 && age < 0.65) snap(2, top, wrist(of.X, 'right'), age, GOLD);
        ids.forEach((id, i) => {
          const m = markers[i], x = tie.who[id], done = lit(x), alive = live.has(x), color = done ? GOLD : alive ? ICE : GREY;
          const swept = SWEEPS.find((s) => Object.values(s.ids).includes(x)), u = swept ? (t - swept.t) / 0.62 : -1; if (u >= 1) return;
          const home = bone(id, 'head'); home.y += 0.4 + 0.012 * Math.sin(t * 2 + i); let size = 1;
          const doneAt = tie.save && x === tie.who.bomi ? tie.save : null; if (doneAt && t > doneAt) size += 0.6 * Math.exp(-(t - doneAt) * 6);
          if (gc.wind && mouth && !done || swept && t > swept.t - 0.5) { const w = 0.02; home.x += w * Math.sin(t * 61 + i); home.y += w * 0.6 * Math.sin(t * 47 + i); }
          if (u > 0 && mouth) { const e = u * u; home.lerp(mouth, e); home.y += 0.25 * Math.sin(Math.PI * u) * (1 - u); size *= 1 - 0.75 * e; }
          m.gem.visible = m.tag.visible = true; m.gem.position.copy(home); m.gem.rotation.y = t * 1.1 + i + (u > 0 ? 12 * u * u : 0); m.gem.scale.set(0.088, 0.138, 0.088).multiplyScalar(size);
          m.gem.material.color.set(color); m.gem.material.emissive.set(color); m.gem.material.emissiveIntensity = done ? 0.55 : alive ? 0.4 : 0.05;
          const text = (done ? '✓ ' : '') + x, key = text + color;
          m.tag.material.map = maps[key] = maps[key] || label(text, { fg: done ? '#ffd27a' : alive ? '#ffffff' : '#b9bdc4', bg: 'rgba(8,8,10,0.86)' });
          m.tag.position.copy(home); m.tag.scale.set(0.23 * size, 0.115 * size, 1);
          if (h.pulse && h.pulse[1] === x || (swept && t > swept.t - 0.5) || (tie.save && !done)) out.aim = home.clone();
          if (swept && t > swept.t - 0.6) out.suck = true;
        });
      }

      const from = gc.wind; // the draught: visible lines converge on the intake, unlabelled scraps go with them
      if (from !== undefined && mouth && t >= from && t < (gc.windEnd ?? 99) && !hide) {
        out.suck = true;
        streaks.forEach((m, i) => { const u = (t * (1.2 + 0.5 * rnd(i, 1)) + rnd(i, 2)) % 1, a = rnd(i, 3) * Math.PI * 2, src = V(mouth.x + (gc.windDir ?? -1) * (1.5 + 1.1 * rnd(i, 4)), 0.95 + 0.85 * Math.sin(a), mouth.z + 0.75 * Math.cos(a)), e = u * u; const p = src.clone().lerp(mouth, e), d = mouth.clone().sub(src).normalize(); m.visible = true; m.position.copy(p); m.quaternion.setFromUnitVectors(V(1, 0, 0), d); m.scale.set(0.1 + 0.34 * u, 0.005, 0.005); m.material.opacity = 0.75 * Math.sin(Math.PI * u) * ss(from, from + 0.25, t); });
        if (gc.scraps) shards.forEach((m, i) => { const u = (t * 0.75 + rnd(i, 5)) % 1, src = V(mouth.x + (gc.windDir ?? -1) * (1.2 + 1.2 * rnd(i, 6)), 0.3 + 1.7 * rnd(i, 7), mouth.z - 0.9 + 0.7 * rnd(i, 8)); m.visible = true; m.position.copy(src.lerp(mouth, u * u)); m.rotation.set(t * 5 + i, t * 4, 0); m.scale.set(0.04, 0.065, 0.04).multiplyScalar(1 - 0.6 * u * u); });
      }
      rest.visible = under.visible = false; ropes.forEach((m) => { m.visible = false; }); if (shot.bind && !hide) bind(idols[shot.bind], t);
      if (shot.fallen && !hide) { // what is left of the cord from the opening, still on her wrist
        const p = wrist(shot.fallen, 'left'), e = bone(shot.fallen, 'leftLowerArm'), n = bone(shot.fallen, 'neck'); cuff(shot.fallen, 'left', GOLD);
const wr = p.clone().lerp(e, 0.06).add(V(0.01, 0, 0.036)), sway = 0.012 * Math.sin(t * 2.4); // plumb: a hand's length of cord hanging beside the raised forearm
        strand(0, [wr, V(wr.x + 0.004, wr.y - 0.035, wr.z + 0.012), V(wr.x + 0.006 + sway * 0.4, wr.y - 0.08, wr.z + 0.013), V(wr.x + 0.004 + sway, wr.y - 0.125, wr.z + 0.011)], GOLD); cords[0].forEach((m) => { m.visible = !m.userData.i; });
        rest.visible = true; rest.position.set(n.x + 0.1, 0.007, 0); under.visible = true; under.position.set(n.x + 0.28, 0.009, 0.02);
      }
      leak.visible = t >= LEAK_FROM && shot.set === 'archive'; if (leak.visible) flow(t);
      if (hide) root.visible = false; else root.visible = true;
      return out;
    },
  };
}
