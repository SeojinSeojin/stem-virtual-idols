// Action-driven effects. Components:
//   FootstepGlow/GroundRipple  — from FootPlan landing events (stateless: age = t - landing time)
//   GestureTrail/HandSparkle   — from real hand positions (short deterministic history; renders warm up first)
//   SlideParticles             — foot trails while sliding
//   SignalTransfer             — receiving-hand flash when a gradient orb arrives
//   Expression accents         — star glint (discovery / wink), "?" (thinking), surprise marks (wobble)
import * as THREE from 'three';
import { FACES } from './face.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

function tex(draw, size = 128) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  draw(cv.getContext('2d'), size);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const T = {
  ring: () => tex((g, s) => { g.strokeStyle = '#fff'; g.lineWidth = s * 0.06; g.shadowColor = '#fff'; g.shadowBlur = s * 0.08; g.beginPath(); g.arc(s / 2, s / 2, s * 0.4, 0, 7); g.stroke(); }),
  disc: () => tex((g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); }),
  star: () => tex((g, s) => { g.translate(s / 2, s / 2); g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = s * 0.1;
    for (const [w, l] of [[0.05, 0.48], [0.03, 0.3]]) for (let k = 0; k < 4; k++) { g.save(); g.rotate((k * Math.PI) / 2 + (l < 0.4 ? Math.PI / 4 : 0)); g.beginPath(); g.moveTo(0, -s * l); g.lineTo(s * w, 0); g.lineTo(0, s * l); g.lineTo(-s * w, 0); g.fill(); g.restore(); } }),
  q: () => tex((g, s) => { g.font = `800 ${s * 0.8}px Pretendard, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.shadowColor = '#7fd8ff'; g.shadowBlur = s * 0.15; g.fillText('?', s / 2, s * 0.55); }),
  marks: () => tex((g, s) => { g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = s * 0.07; g.shadowColor = '#fff'; g.shadowBlur = s * 0.08;
    for (const a of [-0.6, 0, 0.6]) { g.beginPath(); g.moveTo(s / 2 + Math.sin(a) * s * 0.18, s * 0.85 - Math.cos(a) * s * 0.18); g.lineTo(s / 2 + Math.sin(a) * s * 0.45, s * 0.85 - Math.cos(a) * s * 0.45); g.stroke(); } }),
};

function sprite(map, color) {
  return new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
}

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.tx = { ring: T.ring(), disc: T.disc(), star: T.star(), q: T.q(), marks: T.marks() };
    this.pool = { ring: [], disc: [], spr: [] };
    this.used = { ring: 0, disc: 0, spr: 0 };
    this.hist = {}; // key -> [{p, t}]
    this.trailMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }));
    this.trailMesh.frustumCulled = false;
    scene.add(this.trailMesh);
    this.hits = []; // gesture climax events {t, p, col}
    this.speedPrev = {};
  }
  begin() { this.used = { ring: 0, disc: 0, spr: 0 }; }
  end() {
    for (const k of ['ring', 'disc', 'spr']) this.pool[k].forEach((m, i) => { m.visible = i < this.used[k]; });
  }
  _ground(kind) {
    const i = this.used[kind]++;
    let m = this.pool[kind][i];
    if (!m) {
      if (kind === 'spr') m = sprite(this.tx.star, '#fff');
      else {
        m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: kind === 'ring' ? this.tx.ring : this.tx.disc, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
        m.rotation.x = -Math.PI / 2;
      }
      this.scene.add(m); this.pool[kind].push(m);
    }
    return m;
  }
  ripple(p, age, strength, color) {
    const life = 0.9 + strength * 0.6;
    if (age < 0 || age > life) return;
    const u = age / life;
    const r = this._ground('ring');
    r.position.set(p.x, p.y + 0.02, p.z); r.scale.setScalar(0.25 + (0.9 + strength * 1.4) * (1 - Math.pow(1 - u, 2.2)));
    r.material.color.copy(color).multiplyScalar(1.4 * (1 - u) * (0.5 + strength));
    const d = this._ground('disc');
    d.position.set(p.x, p.y + 0.015, p.z); d.scale.setScalar(0.42 + strength * 0.2);
    d.material.color.copy(color).multiplyScalar(1.2 * Math.pow(1 - u, 1.5) * (0.4 + strength));
  }
  accent(kind, p, age, life, color, size = 0.12) {
    if (age < 0 || age > life) return;
    const u = age / life;
    const s = this._ground('spr');
    s.material.map = this.tx[kind]; s.material.needsUpdate = false;
    s.position.copy(p).add(V(0, u * (kind === 'q' ? 0.12 : 0.03), 0));
    const pop = kind === 'star' ? Math.sin(Math.min(1, u * 1.3) * Math.PI) : Math.min(1, u * 5) * (1 - Math.pow(u, 4));
    s.scale.setScalar(size * (0.4 + 0.8 * pop));
    s.material.rotation = kind === 'star' ? u * 1.2 : 0;
    s.material.color.copy(color).multiplyScalar(1.3 * pop);
  }

  // -------- per-frame driver --------
  // idols: {id: Idol}, t, dt, info: {sb, mood, grounds, orbs, envPause}
  update(t, idols, ctx) {
    this.begin();
    const cyan = new THREE.Color('#5fe3ff'), mag = new THREE.Color('#ff5fa2'), gold = new THREE.Color('#ffd27a'), white = new THREE.Color('#ffffff');
    const strips = [];
    for (const [id, idol] of Object.entries(idols)) {
      const ch = idol.choreo, P = ch.plan;
      // footsteps: landing events within the last ~1.6 s
      for (const e of (this.noStepRipples ? [] : P.events)) {   // storyboard stepRipples: false turns the footstep rings off
        if (e.t1 - e.t0 < 0.01) continue; // teleports
        const age = t - e.t1;
        if (age < 0 || age > 1.6) continue;
        const seg = ch.segs[ch.segAt(e.t1)];
        const back = /backprop|backwalk|backwave/.test(seg.move);
        const strength = clamp(e.lift / 0.12) * 0.6 + clamp(Math.hypot(e.to[0] - e.from[0], e.to[1] - e.from[1]) / 0.6) * 0.4;
        const gy = ch.ground(seg, e.to[0], e.to[1]);
        this.ripple(V(e.to[0], gy, e.to[1]), age, strength, back ? mag : seg.move === 'leap' ? gold : cyan);
      }
      // hand trails from real positions
      const seg = ch.segs[ch.segAt(t)];
      const keys = [['L', idol.b('leftHand')], ['R', idol.b('rightHand')]];
      if (seg.move === 'slide') keys.push(['FL', idol.b('leftFoot')], ['FR', idol.b('rightFoot')]);
      for (const [k, bone] of keys) {
        const key = id + k;
        const p = bone.getWorldPosition(V());
        let h = (this.hist[key] = (this.hist[key] || []).filter((x) => t - x.t < 0.45 && x.t < t + 1e-6));
        // a cut that relocates the member (new set / new mark) is a teleport, not motion: drop the history so the
        // trail does not draw a streak from the old position to the new one (and no false 'fast stop' glint)
        if (h.length && p.distanceTo(h[h.length - 1].p) > 0.35) { h = this.hist[key] = []; this.speedPrev[key] = 0; }
        h.push({ p, t });
        if (h.length < 3) continue;
        const v = p.distanceTo(h[h.length - 2].p) / Math.max(1e-3, t - h[h.length - 2].t);
        // gesture climax: fast motion that stops sharply -> glint
        const prev = this.speedPrev[key] || 0;
        if (prev > 2.6 && v < prev * 0.45 && !k.startsWith('F')) this.hits.push({ t, p: p.clone().add(V(0, 0.13, 0)), col: seg.move === 'teach' || seg.move === 'point' ? gold : white });
        this.speedPrev[key] = v;
        const col = k.startsWith('F') ? gold : (/backprop|backwave/.test(seg.move) ? mag : seg.move === 'spin' ? gold : cyan);
        // never smear light across faces in close shots: hand trails fade out when the hand is near the lens
        const near = ctx.camera ? clamp((p.distanceTo(ctx.camera.position) - 1.6) / 1.2) : 1;
        strips.push({ h, col, amp: (k.startsWith('F') ? clamp(v / 4) : clamp((v - 1.0) / 3)) * (k.startsWith('F') ? 1 : near), w: k.startsWith('F') ? 0.05 : 0.035 });
      }
      // expression accents
      const lt = t - seg.t0;
      const head = idol.b('head').getWorldPosition(V());
      const yaw = idol.root.rotation.y, side = V(Math.cos(yaw), 0, -Math.sin(yaw));
      if (seg.move === 'think' || seg.move === 'confused') this.accent('q', head.clone().add(V(0, 0.32, 0)).add(side.clone().multiplyScalar(0.18)), lt - 0.35, Math.min(1.6, seg.t1 - seg.t0 - 0.2), new THREE.Color('#9fe8ff'), 0.16);
      if (seg.move === 'eureka') this.accent('star', head.clone().add(V(0, 0.28, 0)).add(side.clone().multiplyScalar(0.22)), lt - 0.15, 0.9, gold, 0.3);
      if (seg.move === 'wobble' || seg.move === 'stumble') this.accent('marks', head.clone().add(V(0, 0.3, 0)), lt, 0.7, white, 0.22);
      // eye sparkle (v6, replaces the wink star): a tiny glint beside the temple when a sparkle face starts
      const fsteps = typeof seg.face === 'string' ? [[0, seg.face]] : Array.isArray(seg.face) ? seg.face : [];
      for (const [ft, fn] of fsteps) {
        const sp = (FACES[fn] || {}).sparkle || 0;
        if (sp > 0) this.accent('star', head.clone().add(V(0, 0.1, 0)).add(side.clone().multiplyScalar(0.13)).add(V(Math.sin(yaw) * 0.09, 0, Math.cos(yaw) * 0.09)), lt - ft - 0.12, 0.6, white, 0.025 + 0.015 * sp);
      }
    }
    // gesture glints (keep recent)
    this.hits = this.hits.filter((x) => t - x.t < 0.7 && x.t <= t + 1e-6);
    for (const hgl of this.hits) { const nearCam = ctx.camera ? clamp((hgl.p.distanceTo(ctx.camera.position) - 1.2) / 2.0) : 1; if (nearCam > 0.05) this.accent('star', hgl.p, t - hgl.t, 0.6, hgl.col, 0.1 * nearCam); }
    // signal transfer: receiving hand flashes when an orb pass ends
    for (const o of ctx.orbs || []) {
      if (o.from === undefined || typeof o.to !== 'string') continue;
      const age = t - o.t1;
      if (age < 0 || age > 0.6) continue;
      const idol = idols[o.to];
      const p = idol.b('rightHand').getWorldPosition(V()).add(idol.b('leftHand').getWorldPosition(V())).multiplyScalar(0.5);
      this.accent('star', p.add(V(0, 0.14, 0)), age, 0.6, mag, 0.3); // floats just above the receiving palm
    }
    this.buildStrips(strips, ctx.camera);
    this.end();
  }

  buildStrips(strips, camera) {
    const pos = [], col = [], idx = [];
    let base = 0;
    for (const s of strips) {
      if (s.amp < 0.03) continue;
      const n = s.h.length;
      for (let i = 0; i < n; i++) {
        const p = s.h[i].p, q = s.h[Math.min(n - 1, i + 1)].p, o = s.h[Math.max(0, i - 1)].p;
        const dir = q.clone().sub(o);
        if (dir.lengthSq() < 1e-10) dir.set(0, 1, 0); else dir.normalize();
        const toCam = camera.position.clone().sub(p).normalize();
        const side = dir.clone().cross(toCam);
        if (!(side.lengthSq() > 1e-10)) side.set(1, 0, 0); else side.normalize();
        side.multiplyScalar(s.w * (i / n));
        const a = Math.pow(i / (n - 1), 1.6) * s.amp;
        pos.push(p.x + side.x, p.y + side.y, p.z + side.z, p.x - side.x, p.y - side.y, p.z - side.z);
        for (let k = 0; k < 2; k++) col.push(s.col.r * a * 1.6, s.col.g * a * 1.6, s.col.b * a * 1.6);
        if (i < n - 1) idx.push(base + i * 2, base + i * 2 + 1, base + i * 2 + 2, base + i * 2 + 1, base + i * 2 + 3, base + i * 2 + 2);
      }
      base += n * 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    this.trailMesh.geometry.dispose();
    this.trailMesh.geometry = g;
  }
}
