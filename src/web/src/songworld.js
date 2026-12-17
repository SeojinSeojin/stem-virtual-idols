// Song worlds for the BOMI + SEOL releases (Next Token, Gradient Descent).
// One object per song (storyboard "world": "nexttoken" | "gradient") that owns
//   * the song's sets (props_nt.js / props_gd.js), shown by the shot's `set`
//   * `words`: glowing tokens, answer cards, labels and stamps that appear, travel between hands and positions,
//     rest in sentences, turn red (wrong) or gold (chosen); positions can be performers' hands
//   * `fixtures`: furniture placed for a time span exactly where the storyboard puts the performers (typewriter
//     desk, window seat, desks, rock, glass board ...)
//   * `swev`: song-specific timed events that drive the sets (lamp ignition, maze path states, ball steps ...)
//   * an optional ground function (terrain the feet stand on), registered as grounds.sw in main.js
// Everything is a pure function of time t (deterministic, frame-addressed).
import * as THREE from 'three';
import { buildNT } from './props_nt.js';
import { buildGD } from './props_gd.js';
import { buildRL } from './props_rl.js';
import { buildTrig } from './props_trig.js';
import { buildDeriv, stairHeight, ridgeHeight } from './props_deriv.js';
import { drawDerivCards } from './hud_deriv.js';
import { NT_PANELS } from './hud_nt.js';
import { GD_PANELS } from './hud_gd.js';
import { RL_PANELS } from './hud_rl.js';
import { TRIG_PANELS, drawTrigCards } from './hud_trig.js';

export const SONG_PANELS = { ...NT_PANELS, ...GD_PANELS, ...RL_PANELS, ...TRIG_PANELS };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const FONT = "Pretendard, 'Noto Sans CJK KR', 'DejaVu Sans', sans-serif";
export const SWCOL = { amber: '#ffc36a', gold: '#ffd77a', cyan: '#6fe8ff', violet: '#b49bff', silver: '#e6ecff', red: '#ff5a6e', teal: '#4fe0c0', coral: '#ff8f7a', emerald: '#4fdc9a', white: '#ffffff', magenta: '#ff5fa2' };

// ---------------- text textures (cached) ----------------
const texCache = new Map();
export function textTex(key, w, h, draw) {
  if (texCache.has(key)) return texCache.get(key);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  texCache.set(key, t); return t;
}
function measure(text, px, weight = 800) { const g = document.createElement('canvas').getContext('2d'); g.font = `${weight} ${px}px ${FONT}`; return g.measureText(text).width; }

// token tile: dark glass with a glowing rim and bright text (aspect follows the text)
function tokenTex(text, color) {
  const px = 92, tw = Math.max(150, measure(text, px) + 90), W = Math.ceil(tw), H = 150;
  return [textTex(`tok|${text}|${color}`, W, H, (g) => {
    g.fillStyle = 'rgba(14,10,34,0.82)'; g.beginPath(); g.roundRect(8, 8, W - 16, H - 16, 40); g.fill();
    g.strokeStyle = color; g.lineWidth = 8; g.shadowColor = color; g.shadowBlur = 22; g.stroke();
    g.shadowBlur = 14; g.shadowColor = color; g.fillStyle = '#fffaf0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 ${px}px ${FONT}`; g.fillText(text, W / 2, H / 2 + 4);
  }), W / H];
}
// paper card: cream card with a coloured header strip, title + up to 4 body lines
function cardTex(text, sub, color) {
  const W = 640, H = 820;
  return [textTex(`card|${text}|${sub}|${color}`, W, H, (g) => {
    g.fillStyle = '#fbf6ea'; g.beginPath(); g.roundRect(6, 6, W - 12, H - 12, 36); g.fill();
    g.fillStyle = color; g.beginPath(); g.roundRect(6, 6, W - 12, 150, [36, 36, 0, 0]); g.fill();
    g.strokeStyle = color; g.lineWidth = 10; g.beginPath(); g.roundRect(6, 6, W - 12, H - 12, 36); g.stroke();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 92px ${FONT}`; g.fillText(text, W / 2, 84);
    if (sub) {
      g.fillStyle = '#2a2440'; g.textAlign = 'left'; g.font = `600 46px ${FONT}`;
      const words = sub.split(' '); let line = '', y = 240;
      for (const wd of words) { const tl = line ? line + ' ' + wd : wd; if (g.measureText(tl).width > W - 90 && line) { g.fillText(line, 46, y); y += 70; line = wd; } else line = tl; }
      if (line) g.fillText(line, 46, y);
    }
  }), W / H];
}
function labelTex(text, color) {
  const px = 110, W = Math.ceil(measure(text, px) + 80), H = 170;
  return [textTex(`lab|${text}|${color}`, W, H, (g) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${px}px ${FONT}`;
    g.shadowColor = color; g.shadowBlur = 26; g.fillStyle = color; g.fillText(text, W / 2, H / 2);
    g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,0.92)'; g.fillText(text, W / 2, H / 2);
  }), W / H];
}
function stampTex(color) {
  return [textTex(`stamp|${color}`, 256, 256, (g) => {
    g.strokeStyle = color; g.lineWidth = 18; g.shadowColor = color; g.shadowBlur = 20;
    g.beginPath(); g.arc(128, 128, 100, 0, 7); g.stroke();
    g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.moveTo(78, 132); g.lineTo(116, 170); g.lineTo(182, 90); g.stroke();
  }), 1];
}
function crossTex(color) {
  return [textTex(`cross|${color}`, 256, 256, (g) => {
    g.strokeStyle = color; g.lineWidth = 30; g.lineCap = 'round'; g.shadowColor = color; g.shadowBlur = 24;
    g.beginPath(); g.moveTo(60, 60); g.lineTo(196, 196); g.moveTo(196, 60); g.lineTo(60, 196); g.stroke();
  }), 1];
}

// soft round sprite for glows
export const glowTex = textTex('glow', 128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });

// ---------------- word field: many small instanced token billboards (streams, lanterns, rising words) ----------------
// Words come from a vocabulary atlas (8 x 16 cells, 256 x 64 px each). Motions: 'spiral' (text streams around an
// axis), 'rise' (lanterns drifting up), 'sky' (slow drift in a shell). opacity uniform `amt`.
export class WordField {
  constructor(vocab, n, opt = {}) {
    const cols = 8, rows = Math.ceil(vocab.length / cols), CW = 256, CH = 64;
    const tex = textTex(`atlas|${vocab.join(',')}|${opt.color || ''}`, cols * CW, rows * CH, (g) => {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      vocab.forEach((wd, i) => {
        const x = (i % cols) * CW, y = Math.floor(i / cols) * CH;
        g.font = `800 40px ${FONT}`; g.shadowColor = opt.color || '#ffc36a'; g.shadowBlur = 12; g.fillStyle = '#fffaf0';
        g.fillText(wd, x + CW / 2, y + CH / 2 + 2, CW - 12);
      });
    });
    const geo = new THREE.InstancedBufferGeometry();
    const base = new THREE.PlaneGeometry(1, 0.25);
    geo.index = base.index; geo.attributes.position = base.attributes.position; geo.attributes.uv = base.attributes.uv;
    const seed = new Float32Array(n * 4), cell = new Float32Array(n * 2);
    let s = opt.seed || 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      seed.set([r(), r(), r(), r()], i * 4);
      const k = Math.floor(r() * vocab.length); cell.set([(k % cols) / cols, 1 - (Math.floor(k / cols) + 1) / rows], i * 2);
    }
    geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
    geo.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 2));
    geo.instanceCount = n;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, time: { value: 0 }, amt: { value: 1 }, color: { value: new THREE.Color(opt.color || '#ffc36a') }, cellSize: { value: new THREE.Vector2(1 / cols, 1 / rows) },
        mode: { value: { spiral: 0, rise: 1, sky: 2 }[opt.motion || 'rise'] }, R: { value: opt.radius || 6 }, Hgt: { value: opt.height || 12 }, size: { value: opt.size || 0.7 }, speed: { value: opt.speed || 1 }, R0: { value: opt.inner || 0 } },
      vertexShader: `attribute vec4 seed; attribute vec2 cell; uniform float time, mode, R, Hgt, size, speed, R0; varying vec2 vUv; varying float vA;
        void main(){ vUv = cell + uv * vec2(${(1 / cols).toFixed(6)}, ${(1 / rows).toFixed(6)});
          vec3 c; float a = 1.0;
          if (mode < 0.5) { float u = fract(seed.x + time * 0.035 * speed * (0.6 + seed.y)); float ang = seed.z * 6.2832 + u * 9.0 * (seed.w > 0.5 ? 1.0 : -1.0);
            float rr = mix(R0, R, 0.35 + 0.65 * seed.y); c = vec3(cos(ang) * rr, u * Hgt, sin(ang) * rr); a = sin(u * 3.1416); }
          else if (mode < 1.5) { float u = fract(seed.x + time * 0.03 * speed * (0.5 + seed.y)); float ang = seed.z * 6.2832; float rr = mix(R0, R, sqrt(seed.w));
            c = vec3(cos(ang) * rr + sin(time * 0.3 + seed.z * 9.0) * 0.4, u * Hgt, sin(ang) * rr); a = smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.75, 1.0, u)); }
          else { float ang = seed.z * 6.2832 + time * 0.01 * speed * (seed.y - 0.5); float el = 0.15 + seed.w * 0.9; float rr = R * (0.8 + 0.2 * seed.x);
            c = vec3(cos(ang) * cos(el) * rr, sin(el) * rr * 0.6 + Hgt * 0.2, sin(ang) * cos(el) * rr); a = 0.6 + 0.4 * sin(time * 1.3 + seed.x * 20.0); }
          vA = a; float sz = size * (0.6 + 0.8 * seed.y);
          vec4 mv = modelViewMatrix * vec4(c, 1.0); mv.xy += position.xy * sz; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; uniform float amt; uniform vec3 color; varying vec2 vUv; varying float vA;
        void main(){ vec4 t = texture2D(map, vUv); float a = t.a * vA * amt; if (a < 0.01) discard; gl_FragColor = vec4(mix(color, t.rgb, 0.6) * 1.6 * a, a); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    });
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false;
  }
  update(t, amt = 1) { this.mat.uniforms.time.value = t; this.mat.uniforms.amt.value = amt; this.mesh.visible = amt > 0.003; }
}

// ---------------- the song world ----------------
export class SongWorld {
  constructor(scene, sb) {
    this.scene = scene; this.sb = sb; this.world = sb.world;
    this.sets = {}; this.anim = []; this.root = new THREE.Group(); scene.add(this.root);
    this.envMap = {}; this.bloomMap = {}; this.fixtureKinds = {};
    this.active = null; this.ev = sb.swev || [];
    if (this.world === 'nexttoken') this.impl = buildNT(this);
    else if (this.world === 'gradient') this.impl = buildGD(this);
    else if (this.world === 'rl') this.impl = buildRL(this);
    else if (this.world === 'trig') this.impl = buildTrig(this);
    else if (this.world === 'deriv') this.impl = buildDeriv(this);
    for (const g of Object.values(this.sets)) { g.visible = false; this.root.add(g); }
    // words
    this.words = (sb.words || []).map((w) => ({ ...w, obj: null }));
    this.wordRoot = new THREE.Group(); scene.add(this.wordRoot);
    // fixtures
    this.fixtures = (sb.fixtures || []).map((f) => {
      const make = this.fixtureKinds[f.kind];
      if (!make) throw new Error(`songworld: unknown fixture kind ${f.kind}`);
      const obj = make(f); obj.visible = false; obj.position.set(...f.at); obj.rotation.y = f.yaw || 0; if (f.scale) obj.scale.setScalar(f.scale);
      scene.add(obj); return { ...f, obj };
    });
  }
  get enabled() { return !!this.impl; }
  owns(setName) { return !!this.sets[setName]; }
  envSet(setName) { return this.envMap[setName]; }
  // sets that reuse main.js's reflective stage floor instead of drawing their own ground
  stageFloor(setName) { return !!(this.floorMap && this.floorMap[setName]); }
  // song-specific 2-D overlay (math cards), drawn by main.js composite() under the subtitles
  drawHud(ctx, W, H, t, layout) { if (this.world === 'trig') drawTrigCards(ctx, W, H, t, this.sb.mcards, layout); else if (this.world === 'deriv') drawDerivCards(ctx, W, H, t, this.sb.mcards, layout, this.topMin || 0); }
  // staircase height independent of the active set (Differentiate Me; choreo ground 'stairs')
  ridgeAt(x, z) { return ridgeHeight(x, z); }
  stairsAt(x, z) { return this.world === 'deriv' ? stairHeight(x, z) : 0; }
  bloomThreshold(setName) { return this.bloomMap[setName]; }
  // terrain under the feet (world x, z) for the active set
  groundAt(x, z) { return this.impl && this.impl.ground ? this.impl.ground(this.active, x, z) : 0; }
  evAt(type, t) { return this.ev.filter((e) => e.type === type && t >= e.t0 && t < e.t1); }
  evLast(type, t) { let last = null; for (const e of this.ev) if (e.type === type && t >= e.t0) last = e; return last; }

  // positions: [x,y,z] | 'who:hands' | 'who:L' | 'who:R' | 'who:head' | 'who:chest' (+ optional offset [dx,dy,dz])
  pos(spec, idols, off) {
    let p;
    if (Array.isArray(spec)) p = V(...spec);
    else {
      const [who, part = 'hands'] = spec.split(':'); const idol = idols[who];
      if (!idol) return V();
      if (part === 'L' || part === 'R') p = idol.b(part === 'L' ? 'leftHand' : 'rightHand').getWorldPosition(V());
      else if (part === 'head') p = idol.b('head').getWorldPosition(V()).add(V(0, 0.32, 0));
      else if (part === 'chest') p = idol.b('chest').getWorldPosition(V()).add(V(Math.sin(idol.root.rotation.y) * 0.35, 0.05, Math.cos(idol.root.rotation.y) * 0.35));
      else { p = idol.b('leftHand').getWorldPosition(V()).add(idol.b('rightHand').getWorldPosition(V())).multiplyScalar(0.5); p.y += 0.08; }
    }
    if (off) p.add(V(...off));
    return p;
  }

  makeWord(w) {
    if (this.impl && this.impl.makeWord) { const g = this.impl.makeWord(w); if (g) { this.wordRoot.add(g); return g; } }
    const col = SWCOL[w.color] || w.color || SWCOL.amber;
    let tex, aspect, h = w.size || 0.16, additive = false;
    if (w.kind === 'card') { [tex, aspect] = cardTex(w.text, w.sub, col); h = w.size || 0.5; }
    else if (w.kind === 'label') { [tex, aspect] = labelTex(w.text, col); h = w.size || 0.3; additive = true; }
    else if (w.kind === 'stamp') { [tex, aspect] = stampTex(col); h = w.size || 0.3; additive = true; }
    else if (w.kind === 'cross') { [tex, aspect] = crossTex(col); h = w.size || 0.25; additive = true; }
    else { [tex, aspect] = tokenTex(w.text, col); }
    if (w.kind === 'ball') { // the glowing parameter ball θ (champagne gold)
      const g = new THREE.Group(); const r0 = w.size || 0.07;
      const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.3, roughness: 0.25, metalness: 0.3, transparent: true });
      g.add(new THREE.Mesh(new THREE.SphereGeometry(r0, 24, 16), mat));
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      halo.scale.setScalar(r0 * 3.6); g.add(halo); g.userData.halo = halo; g.userData.mat = mat; g.userData.base = new THREE.Color(1, 1, 1); g.userData.ball = true;
      this.wordRoot.add(g); return g;
    }
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(h * aspect, h), mat);
    const g = new THREE.Group(); g.add(m);
    if (w.kind !== 'card') { // soft glow behind tokens
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      halo.scale.set(h * aspect * 1.6, h * 2.2, 1); halo.position.z = -0.01; halo.material.opacity = 0.5; g.add(halo); g.userData.halo = halo;
    }
    g.userData.mat = mat; g.userData.base = new THREE.Color(1, 1, 1);
    this.wordRoot.add(g); return g;
  }

  update(t, o) {
    const { setName, anchor, camera, bp = 0, idols, envT = t } = o;
    this.active = this.sets[setName] ? setName : null;
    // coverage scans (debugShorts): hide the song's sets like main.js hides props, so green terrain can't count
    for (const [k, g] of Object.entries(this.sets)) g.visible = k === this.active && !o.hide;
    if (this.active && anchor) { const g = this.sets[this.active]; g.position.set(anchor[0], 0, anchor[1]); g.rotation.y = anchor[2] || 0; }
    for (const f of this.anim) f(envT, t);
    if (this.impl && this.impl.update) this.impl.update(this.active, t, { ...o, envT, bp, camera, idols, sw: this });
    // fixtures
    for (const f of this.fixtures) {
      const on = t >= f.t0 && t < f.t1 && (!f.set || f.set === setName);
      f.obj.visible = on;
      if (on && f.obj.userData.update) f.obj.userData.update(t, f, o);
    }
  }

  // words follow hands: call after the performers are posed for this frame
  post(t, o) {
    const { setName, camera, bp = 0, idols } = o;
    if (this.impl && this.impl.post) this.impl.post(this.sets[setName] ? setName : null, t, { ...o, sw: this });
    for (const w of this.words) {
      const fadeIn = w.fadeIn ?? 0.25, fadeOut = w.fadeOut ?? 0.25;
      const on = t >= w.t0 - 1e-6 && t < w.t1 && (!w.set || w.set === setName);
      if (!on) { if (w.obj) w.obj.visible = false; continue; }
      if (!w.obj) w.obj = this.makeWord(w);
      const g = w.obj; g.visible = true;
      const tm = w.tm ?? w.t1;
      let p;
      if (w.to !== undefined) {
        const u = smooth((t - w.t0) / Math.max(0.01, tm - w.t0));
        p = this.pos(w.from ?? w.to, idols, w.fromOff).lerp(this.pos(w.to, idols, w.toOff), u);
        p.y += Math.sin(u * Math.PI) * (w.arc ?? 0.15);
      } else p = this.pos(w.at ?? w.from, idols, w.off);
      if (w.bob !== false) p.y += Math.sin(t * 1.7 + (w.ph || 0)) * 0.012;
      g.position.copy(p);
      if (w.face === undefined || w.face === 'cam') g.quaternion.copy(camera.quaternion);
      else if (w.face === 'y') g.rotation.set(0, Math.atan2(camera.position.x - p.x, camera.position.z - p.z), 0);
      else g.rotation.set(0, w.face, 0);
      // appear: scale pop; leave: fade
      const ai = clamp((t - w.t0) / fadeIn), ao = clamp((w.t1 - t) / fadeOut);
      const pop = w.pop === false ? 1 : 0.6 + 0.4 * (1 - Math.pow(1 - ai, 3)) + 0.12 * Math.sin(Math.min(1, ai * 1.5) * Math.PI);
      g.scale.setScalar(pop * (w.grow ? 1 + w.grow * smooth((t - (w.growAt ?? w.t0)) / 0.4) : 1));
      const a = Math.min(ai, ao);
      const mat = g.userData.mat; mat.opacity = a;
      // state colours: wrong (red tint) / chosen (gold boost) / hit flash
      const col = g.userData.base.setRGB(1, 1, 1);
      if (w.wrongAt !== undefined && t >= w.wrongAt) col.setRGB(1, 0.45, 0.5);
      let boost = 1;
      if (w.hitAt !== undefined) boost += 0.9 * Math.exp(-Math.max(0, t - w.hitAt) * 5) * (t >= w.hitAt ? 1 : 0);
      if (w.dimAt !== undefined && t >= w.dimAt) boost *= 0.35 + 0.65 * Math.exp(-(t - w.dimAt) * 3);
      if (g.userData.ball) mat.emissiveIntensity = 1.3 * boost; else mat.color.copy(col).multiplyScalar(boost);
      if (g.userData.halo) g.userData.halo.material.opacity = 0.45 * a * boost * (1 + 0.25 * bp);
    }
  }
}
