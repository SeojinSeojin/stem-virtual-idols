import { MotionClip } from './motionclip.js';
import { hitTime, styleClip } from './motion/clipstyle.js';
import { hideCoveredSkin, insetSkin, LEGS } from './coveredSkin.js';
import { drawMemory } from './hud_gc.js';
// STEM POP renderer: deterministic, frame-addressed. Driven by scripts/render.mjs via window.STEM.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { loadIdol } from './character.js';
import { Choreo, setPlantYaw } from './choreo.js';
import { buildWorld, Holo } from './world.js';
import { trainHistory, gdPath, surfGrad, surf } from './nn.js';
import { drawSubtitle, drawTag, drawTitle, PANELS, FONT } from './hud.js';
import { Environment } from './env.js';
import { FX } from './fx.js';
import { faceAt, FACES } from './face.js';
import { Props } from './props.js';
import { Spectacle } from './spectacle.js';
import { ATTN_PANELS } from './hud_attn.js';
import { TokenWorld } from './tokenworld.js';
import { SongWorld, SONG_PANELS } from './songworld.js';
import { Interact } from './interact.js';
import { drawOverlays } from './hud_maze.js';
import { drawCatalyst } from './hud_catalyst.js';
import { recolorOutfit } from './recolor.js';
import { aimHead } from './aim.js';
import { measureMarks } from './handmarks.js';
import { Morph } from './morph.js';
import { runBench } from './motion/bench.js';
import { MotionSystem } from './motion/system.js';
import { MotionDebug } from './motion/debug.js';
import { summarize } from './motion/qa.js';
import { eyes, lookObj } from './motion/contact.js';
Object.assign(PANELS, ATTN_PANELS, SONG_PANELS);

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
const DEG = Math.PI / 180;

const S = {}; // global state

async function j(url) { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); }

// Render quality profiles (docs/QUALITY_AUDIT_1440P.md). 'legacy' reproduces the published 1080p look exactly.
//  msaa: samples of the HDR scene target; a2c: alpha-to-coverage on performers' alpha-MASK materials (hair strand
//  cards, cloth cut-outs: MSAA alone leaves their cut-out edges stair-stepped); aniso: anisotropic filtering of
//  performer textures; bloomRef: run the bloom chain at 1080p-equivalent size so glow spread (UnrealBloom kernels
//  are in pixels) looks the same at every output size; perfBloom: fraction of bloom kept over performers (1 = old
//  look; <1 keeps background glow from veiling faces); smaa: post-tone-map SMAA (catches HDR-resolve edge aliasing).
const QUALITY = {
  legacy: { msaa: 4, a2c: false, aniso: 1, bloomRef: false, perfBloom: 1, smaa: false },
  hq: { msaa: 8, a2c: true, aniso: 8, bloomRef: true, perfBloom: 1, smaa: false },
  hq_face: { msaa: 8, a2c: true, aniso: 8, bloomRef: true, perfBloom: 0.45, smaa: false },
  hq_smaa: { msaa: 8, a2c: true, aniso: 8, bloomRef: true, perfBloom: 0.45, smaa: true },
};
const PERF_LAYER = 3;

async function init(cfg) {
  S.cfg = cfg;
  const { width: W, height: H } = cfg;
  S.W = W; S.H = H; S.layout = W > H ? 'landscape' : 'portrait';
  S.Q = { ...(QUALITY[cfg.quality || 'legacy'] || QUALITY.legacy), ...(cfg.qualityOverride || {}) };
  const song = cfg.song;
  await document.fonts.load(`700 40px Pretendard`); await document.fonts.load(`800 40px Pretendard`); await document.fonts.load(`500 40px Pretendard`); await document.fonts.load(`600 40px Pretendard`);
  [S.beats, S.cues, S.sb, S.castAll, S.cast, S.events] = await Promise.all([
    j(`/songs/${song}/beats.json`), j(`/output/${song}/cues.json`), j(`/songs/${song}/storyboard.json`), j('/assets/cast.json'), j(`/songs/${song}/cast.json`), j(`/songs/${song}/events.json`),
  ]);
  if (S.layout === 'portrait' && S.sb.shotsPortrait) S.sb.shots = S.sb.shotsPortrait; // independently composed vertical edit
  S.qa = { camClamped: 0, armLimited: 0, frames: 0 };
  // environment clock: almost freezes during musical pauses (suspended particles), normal otherwise
  { const ev = S.events.events, N = Math.ceil((S.beats.duration + 2) * 100); S.envClock = new Float32Array(N + 1); let acc = 0;
    for (let i = 0; i <= N; i++) { const tt = i / 100; const pz = ev.find((e) => (e.type === 'pause' || e.type === 'stop') && tt >= e.t && tt < (e.end ?? e.t + 1.5)); acc += (pz ? 0.1 : 1) / 100; S.envClock[i] = acc; } }
  // renderer
  const canvas = document.createElement('canvas');
  S.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  S.renderer.setPixelRatio(1); S.renderer.setSize(W, H, false);
  S.renderer.toneMapping = THREE.NeutralToneMapping; S.renderer.toneMappingExposure = 1.0;
  S.renderer.outputColorSpace = THREE.SRGBColorSpace;
  S.scene = new THREE.Scene();
  S.camera = new THREE.PerspectiveCamera(35, W / H, 0.05, 900);
  S.scene.add(S.camera);
  S.world = buildWorld(S.scene);
  S.env = new Environment(S.scene);
  // set pieces for the rotating sets
  S.setP = {};
  S.setP.cove = new THREE.Mesh(new THREE.CircleGeometry(70, 96), new THREE.MeshStandardMaterial({ color: '#f4f1f8', roughness: 0.42, metalness: 0.0 }));
  S.setP.cove.rotation.x = -Math.PI / 2; S.setP.cove.position.y = 0.002; S.scene.add(S.setP.cove);
  const radial = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(cv); })();
  S.setP.shadows = {};
  S.setP.pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: radial, color: new THREE.Color('#ffd6ea').multiplyScalar(0.9), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  S.setP.pool.rotation.x = -Math.PI / 2; S.setP.pool.position.y = 0.01; S.setP.pool.scale.setScalar(5); S.scene.add(S.setP.pool);
  S.setP.cone = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 2.6, 16, 32, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    uniforms: { col: { value: new THREE.Color('#ffe2f0') } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'varying vec2 vUv; uniform vec3 col; void main(){ float a = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 2.4) * 0.045; gl_FragColor = vec4(col*a, 1.0);}' }));
  S.scene.add(S.setP.cone);
  S.setP.walls = [0, 1, 2].map((i) => { const h = new Holo(1024, 640, 5.2); h.mesh.position.set(-6.5 + i * 6.5, 3.2, -6 + Math.abs(i - 1) * 1.6); h.mesh.rotation.y = (1 - i) * 0.45; S.scene.add(h.mesh); return h; });
  S.fx = new FX(S.scene);
  // Selective bloom (threejs-postprocessing skill): performers are painted black in a bloom-only pass,
  // so skin/costumes never glow and their silhouettes occlude glow behind them; the clean scene is then
  // mixed with the bloom texture. Shallow depth of field (BokehPass) is enabled on close shots only.
  const bk = S.Q.bloomRef ? Math.min(1, 1080 / Math.min(W, H)) : 1; // bloom chain size relative to the output
  const BW = Math.round(W * bk), BH = Math.round(H * bk);
  S.bloomComposer = new EffectComposer(S.renderer, new THREE.WebGLRenderTarget(BW, BH, { type: THREE.HalfFloatType }));
  S.bloomComposer.renderToScreen = false;
  S.bloomComposer.addPass(new RenderPass(S.scene, S.camera));
  S.bloom = new UnrealBloomPass(new THREE.Vector2(BW, BH), 0.75, 0.5, 0.92);
  S.bloomComposer.addPass(S.bloom);
  // performer coverage mask (bloom-chain size) for perfBloom < 1
  S.perfMask = S.Q.perfBloom < 1 ? new THREE.WebGLRenderTarget(BW, BH, { samples: 4 }) : null;
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: S.Q.msaa });
  S.composer = new EffectComposer(S.renderer, rt);
  S.composer.addPass(new RenderPass(S.scene, S.camera));
  S.composer.addPass(new ShaderPass(new THREE.ShaderMaterial({
    uniforms: { baseTexture: { value: null }, bloomTexture: { value: S.bloomComposer.renderTarget2.texture },
      perfMask: { value: S.perfMask ? S.perfMask.texture : null }, perfKeep: { value: S.Q.perfBloom } },
    defines: S.perfMask ? { PERF_MASK: 1 } : {},
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'uniform sampler2D baseTexture; uniform sampler2D bloomTexture; uniform sampler2D perfMask; uniform float perfKeep; varying vec2 vUv; void main(){ vec3 b = texture2D(bloomTexture, vUv).rgb;\n#ifdef PERF_MASK\n b *= mix(1.0, perfKeep, texture2D(perfMask, vUv).r);\n#endif\n gl_FragColor = texture2D(baseTexture, vUv) + vec4(b, 0.0); }',
  }), 'baseTexture'));
  S.bokeh = new BokehPass(S.scene, S.camera, { focus: 3.0, aperture: 0.002, maxblur: 0.006 });
  S.composer.addPass(S.bokeh);
  S.composer.addPass(new OutputPass());
  if (S.Q.smaa) S.composer.addPass(new SMAAPass(W, H));
  S.darkMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  // overlay compositor
  S.out = document.createElement('canvas'); S.out.width = W; S.out.height = H;
  S.ctx = S.out.getContext('2d', { willReadFrequently: true });
  document.body.appendChild(S.out);
  // science (needed by choreography for the slide path)
  S.hist = trainHistory(40, 0.6);
  S.gd = gdPath([-3.4, 2.1], 0.55, 40);
  const V0 = S.world.valley;
  const vg = (x, z) => {
    const w1 = Math.max(-4.4, Math.min(4.4, (x - V0.group.position.x) / V0.S));
    const w2 = Math.max(-3.4, Math.min(3.4, (z - V0.group.position.z) / V0.S));
    return V0.group.position.y + surf(w1, w2) * V0.H;
  };
  S.grounds = { valley: vg };
  S.slidePath = (kf, lane) => {
    const P = S.gd, i = Math.max(0, Math.min(P.length - 2, Math.floor(kf))), u = Math.max(0, Math.min(1, kf - i));
    const a = P[i], b = P[i + 1];
    const w1 = a[0] + (b[0] - a[0]) * u, w2 = a[1] + (b[1] - a[1]) * u;
    let x = V0.group.position.x + w1 * V0.S, z = V0.group.position.z + w2 * V0.S;
    if (lane) { const dx = (b[0] - a[0]), dz = (b[1] - a[1]), l = Math.hypot(dx, dz) || 1; x += (-dz / l) * lane; z += (dx / l) * lane; }
    return [x, z];
  };
  S.grounds.__slide = S.slidePath;
  // v6 set dressing + spectacle
  { const P = S.gd[S.gd.length - 1]; S.props = new Props(S.scene, { board: S.sb.world, valleyGround: { h: vg, center: [V0.group.position.x + P[0] * V0.S, V0.group.position.z + P[1] * V0.S] } }); }
  S.spec = new Spectacle(S.scene);
  S.tokens = new TokenWorld(S.scene);
  // song-specific worlds (Next Token / Gradient Descent): sets, fixtures, hand-carried words; ground 'sw'
  S.songWorld = new SongWorld(S.scene, S.sb, S.renderer);
  S.interact = S.sb.props || S.sb.contacts ? new Interact(S.scene, S.sb, S.renderer) : null; // hand contacts and carried objects
  S.grounds.sw = (x, z) => S.songWorld.groundAt(x, z);
  // idol-motion: support surfaces (ground "stage"), partner interactions, validators and (opt-in) corrections
  S.motion = new MotionSystem(S.sb, { fix: cfg.motionFix, fps: cfg.fps || 30 }); setPlantYaw(S.motion.fix);
  S.grounds.stage = S.motion.surfaces.ground; S.grounds.__surfaces = S.motion.surfaces;
  if (S.motion.surfaces.boxes.length || S.motion.surfaces.slopes.length) S.scene.add(S.motion.surfaces.buildMeshes(S.sb.surfaceStyle || {}));
  // cast
  // cast + wardrobe: one Idol per (member, outfit) with identical choreography; dressAt(t) shows the active
  // one. Outfit changes (song cast.json "wardrobe") must land on a shot cut, so a costume never pops mid-shot.
  S.idols = {}; S.wardrobe = {};
  const beats = S.beats.beats;
  S.wardrobePlan = wardrobePlan(S.cast.wardrobe, S.sb.shots);
  // song cast.json "roles" maps a character to the storyboard role it plays ({"bomi": "hana"}), so a new cast
  // reuses an existing storyboard unchanged. Everything downstream (choreo, cameras, parts) uses the role id.
  S.roleOf = {};
  for (const [k, char] of S.cast.members.entries()) {
    const id = (S.cast.roles || {})[char] || char;
    S.roleOf[char] = id;
    const m = S.castAll.members[char];
    if (!m) throw new Error(`cast: unknown member ${char}`);
    if (!S.sb.choreo[id]) throw new Error(`cast: storyboard has no role "${id}" for ${char}`);
    const want = new Set(S.wardrobePlan.flatMap((w) => [outfitOf(w, id, char)]).filter(Boolean));
    const files = want.size ? [...want].map((o) => [o, (m.outfits || {})[o]]) : [['default', m.vrm]];
    S.wardrobe[id] = {};
    for (const [o, file] of files) {
      if (!file) throw new Error(`wardrobe: member ${char} has no outfit "${o}" in assets/cast.json`);
      const idol = await loadIdol('/' + file, { id, seed: 11 + k * 17, female: m.gender === 'female', debugShorts: !!cfg.debugShorts, shorts: S.sb.shortsColor?.[`${char}/${o}`] });
      idol.outfit = o; idol.character = char;
      idol.settle = !!S.sb.strictCam;
      if ((S.cast.recolor || {})[`${char}/${o}`]) recolorOutfit(idol.vrm, S.cast.recolor[`${char}/${o}`]);
      S.motion.attach(idol, { soleFit: !!S.sb.soleFit }); // calibrate proxies/anatomy/soles from this model's rest geometry
      // skin under clothes is cut away; a lifted sleeve then shows the dark outline shell through the hole. Draw the far skin instead.
      if (S.sb.closeSkin) idol.vrm.scene.traverse((o) => { for (const m of [].concat(o.material || [])) if (/Body.*SKIN/i.test(m.name) && !/Outline/i.test(m.name)) m.side = THREE.DoubleSide; });
      if ((S.sb.insetFeet || {})[id]?.includes(o)) insetSkin(idol.vrm);
      if ((S.sb.insetLegs || {})[id]?.includes(o)) insetSkin(idol.vrm, LEGS); // the safety shorts are painted on the skin: keep them under trousers
      idol.root.visible = false;
      S.scene.add(idol.root);
      idol.choreo = new Choreo(idol, S.sb.choreo[id], beats, S.sb.start[id], S.grounds);
      S.wardrobe[id][o] = idol;
    }
  }
  for (const [id, segs] of Object.entries(S.sb.choreo)) if (segs.some((q) => q.handsOn)) Object.values(S.wardrobe[id] || {}).forEach((i) => measureMarks(i));
  if (S.sb.clips) await loadClips();   // named clips per member (Beyond the Maze); otherwise a segment names its file
  else {
  // captured dances: choreo segment { clip: 'songs/.../x.json', clipStart, clipRate }. Only clips that passed the gate, only
  // on the outfit they were solved for (tools/mocap, docs/MOTION_CAPTURE.md).
  S.clips = {};
  for (const [id, set] of Object.entries(S.wardrobe)) for (const seg of S.sb.choreo[id].filter((s) => s.clip)) {
    const clip = S.clips[seg.clip] = S.clips[seg.clip] || await MotionClip.load('/' + seg.clip);
    if (!clip.passed) throw new Error(`clip ${seg.clip} did not pass the motion capture gate`);
    dressAt(seg.t0); const idol = S.idols[id];
    if (clip.data.vrm !== S.castAll.members[idol.character].outfits?.[idol.outfit]) throw new Error(`clip ${seg.clip} was solved for ${clip.data.vrm}, not ${idol.character} ${idol.outfit}`);
    if ((seg.clipHits ? seg.clipHits[seg.clipHits.length - 1][1] : seg.clipStart + (seg.t1 - seg.t0) * (seg.clipRate ?? 1)) > clip.duration + 1e-3) throw new Error(`clip ${seg.clip} is shorter than its segment`);
    if (!idol.skinHidden) { hideCoveredSkin(idol.vrm); idol.skinHidden = true; }
  }
  }
  if (S.sb.morph) S.morph = new Morph(S.scene, S.sb.morph, S.wardrobe[S.sb.morph.who], S.renderer);
  dressAt(0);
  S.motionLinked = await S.motion.link(Object.values(S.wardrobe).flatMap((w) => Object.values(w)));
  if (cfg.motionDebug) S.motionDebug = new MotionDebug(S.scene);
  S.holos = {};
  for (const h of S.sb.holos || []) {
    const holo = new Holo(1280, 800, h.width || 3.6);
    holo.mesh.position.set(...h.pos); holo.mesh.rotation.y = (h.rotY || 0) * DEG;
    S.scene.add(holo.mesh); S.holos[h.id] = { ...h, holo };
  }
  // gradient orb prop (held between the hands)
  S.orb = new THREE.Group();
  const orbCore = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff5fa2').multiplyScalar(3), toneMapped: false }));
  const orbHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: S.world.net.nodes[0][0].halo.material.map, color: '#ff5fa2', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  orbHalo.scale.setScalar(0.6); S.orb.add(orbCore, orbHalo); S.orb.visible = false; S.scene.add(S.orb);
  S.lastT = null;
  if (cfg.ws) {
    S.ws = new WebSocket(cfg.ws); S.ws.binaryType = 'arraybuffer';
    await new Promise((res, rej) => { S.ws.onopen = res; S.ws.onerror = rej; });
  }
  applyQuality();
  const gl = S.renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  return { gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown', duration: S.beats.duration, members: Object.keys(S.idols), cast: S.roleOf, quality: S.Q };
}

// ---------------- wardrobe ----------------
// song cast.json: "wardrobe": {"default": "stage_dress", "changes": [{"t": 45.45, "outfit": "cyber_suit"}, ...]}
// outfit may also be {"hana": "...", "shino": "..."}. Returns [{t, outfit}] sorted, t validated against cuts.
function wardrobePlan(w, shots) {
  if (!w) return [];
  const plan = [{ t: -1e9, outfit: w.default }, ...(w.changes || []).map((c) => ({ t: c.t, outfit: c.outfit }))].sort((a, b) => a.t - b.t);
  for (const c of plan.slice(1)) {
    if (!shots.some((s) => Math.abs(s.t0 - c.t) < 0.02)) throw new Error(`wardrobe change at ${c.t}s is not on a shot cut`);
  }
  return plan;
}
function outfitOf(entry, id, char) { if (typeof entry.outfit === 'string') return entry.outfit; const o = entry.outfit || {}; return o[char ?? id] ?? o[id]; }
function dressAt(t) {
  let entry = null;
  for (const w of S.wardrobePlan) if (w.t <= t + 1e-6) entry = w;
  for (const [id, set] of Object.entries(S.wardrobe)) {
    const char = Object.values(set)[0].character;
    const o = (entry && outfitOf(entry, id, char)) || Object.keys(set)[0];
    const idol = set[o] || Object.values(set)[0];
    if (S.idols[id] === idol) continue;
    if (S.idols[id]) S.idols[id].root.visible = false;
    idol.root.visible = true;
    idol._forceReset = true;          // springs start at rest on the cut (no skirt/hair whip)
    S.idols[id] = idol; S.idolMeshes = null;
  }
}

// ---------------- timeline helpers ----------------
const at = (track, t) => (track || []).find((s) => t >= s.t0 && t < s.t1);
function energy(t) { const e = S.beats.energy; return e[Math.min(e.length - 1, Math.max(0, Math.round(t * 10)))]; }
function vocal(t) { const e = S.beats.vocal_level; return e[Math.min(e.length - 1, Math.max(0, Math.round(t * 10)))]; }
function beatPulse(t) {
  const B = S.beats.beats; let last = -9;
  for (const b of B) { if (b > t) break; last = b; }
  return Math.exp(-(t - last) * 7);
}
function cueAt(t) { return S.cues.find((c) => t >= c.start - 0.05 && t < c.end); }
function mixMood(t) {
  // keyframe b starts at b.t and is fully reached after b.fade seconds
  const M = S.sb.moods;
  let i = -1;
  for (let k = 0; k < M.length; k++) if (M[k].t <= t) i = k;
  if (i <= 0) return parseMood(M[0]);
  const a = M[i - 1], b = M[i];
  const u = smooth((t - b.t) / Math.max(0.01, b.fade ?? 1.0));
  const o = {};
  for (const k of Object.keys(a)) {
    if (typeof a[k] === 'number') o[k] = lerp(a[k], b[k] ?? a[k], u);
    else if (typeof a[k] === 'string' && a[k].startsWith('#')) o[k] = new THREE.Color(a[k]).lerp(new THREE.Color(b[k] ?? a[k]), u);
    else o[k] = u < 0.5 ? a[k] : b[k];
  }
  return o;
}
function parseMood(m) {
  const o = {};
  for (const k of Object.keys(m)) o[k] = typeof m[k] === 'string' && m[k].startsWith('#') ? new THREE.Color(m[k]) : m[k];
  return o;
}

function singers(t, cue) {
  if (!cue) return [];
  const part = (S.sb.singerSpans || []).find((q) => t >= q.t0 && t < q.t1); // inside one line the voice can change
  if (part) return part.who;
  const ov = S.sb.singers && S.sb.singers[String(cue.line_id)];
  if (ov) return ov;
  const parts = S.cast.parts;
  const p = parts[cue.section] ?? parts.default;
  return Array.isArray(p) ? p : [p];
}
function mouth(idol, t, cue, sing) {
  if (!sing || !cue) return {};
  const v = clamp(vocal(t) * 1.3);
  let open = 0, vow = 'aa';
  const words = cue.words || [];
  const w = words.find((x) => t >= x.start && t < x.end);
  if (w) {
    const u = (t - w.start) / Math.max(0.05, w.end - w.start);
    const syl = Math.max(1, Math.round((w.end - w.start) / 0.22));
    open = 0.35 + 0.65 * Math.abs(Math.sin(u * Math.PI * syl));
    const h = [...w.word].reduce((s, ch) => s + ch.charCodeAt(0), 0) + Math.floor(u * syl);
    vow = ['aa', 'oh', 'ee', 'aa', 'ih', 'ou'][h % 6];
  } else if (t < cue.sung_end && t > cue.start) open = 0.45 + 0.4 * Math.abs(Math.sin(t * 11));
  open *= v;
  return { [vow]: open * 0.75 };
}

// ---------------- camera ----------------
function anchor(spec) {
  if (Array.isArray(spec)) return V(...spec);
  const [who, part] = spec.split(':');
  if (who === 'net') return part === 'out' ? S.world.net.outputPos() : V(0, 2.6, part === 'mid' ? -5 : -12);
  if (who === 'valley') return S.valleyMarker ? S.valleyMarker.clone() : S.world.valley.group.position.clone();
  if (who === 'group') {
    const ids = Object.keys(S.idols); const c = V();
    ids.forEach((id) => c.add(S.idols[id].root.position)); c.multiplyScalar(1 / ids.length); c.y += +(part || 1.0); return c;
  }
  const idol = S.idols[who];
  const r = idol.root.position;
  if (part === 'eyes') {
    const h = idol.b('head').getWorldPosition(V());
    const yaw = idol.root.rotation.y;
    return h.add(V(Math.sin(yaw) * 0.075, 0.075, Math.cos(yaw) * 0.075));
  }
  if (part === 'head' || part === 'face') {
    const h = idol.b('head').getWorldPosition(V());
    const rest = V(r.x, r.y + idol.rest.head.y, r.z);
    return rest.lerp(h, 0.55).add(V(0, part === 'face' ? 0.06 : 0.04, 0));
  }
  if (part === 'chest') return V(r.x, r.y + idol.rest.chest.y - 0.05, r.z);
  if (part === 'full') return V(r.x, r.y + 0.82, r.z);
  return V(r.x, r.y + +(part || 1.0), r.z);
}
function shotCamera(shot, t) {
  const u = smooth((t - shot.t0) / (shot.t1 - shot.t0));
  const port = S.layout === 'portrait';
  const c = { ...shot.cam, ...(port && shot.cam.p ? shot.cam.p : {}) };
  const to = { ...c, ...(c.to || {}), ...(port && shot.cam.p && shot.cam.p.to ? shot.cam.p.to : {}) };
  // shots aimed at one member orbit relative to that member's facing (az 0 = in front of her)
  let azBase = 0;
  if (typeof c.target === 'string' && c.target.includes(':') && !['group', 'net', 'valley'].includes(c.target.split(':')[0]) && c.rel !== false) {
    const idol = S.idols[c.target.split(':')[0]];
    if (idol) azBase = idol.root.rotation.y / DEG;
  }
  const az = (lerp(c.az ?? 0, to.az ?? c.az ?? 0, u) + azBase) * DEG, el = lerp(c.el ?? 5, to.el ?? c.el ?? 5, u) * DEG;
  let dist = lerp(c.dist ?? 4, to.dist ?? c.dist ?? 4, u);
  let fov = lerp(c.fov ?? 35, to.fov ?? c.fov ?? 35, u);
  if (port && !(shot.cam.p && shot.cam.p.fov)) fov = Math.min(80, fov * (dist > 2 ? 1.65 : 1.3));
  const tgt = anchor(c.target).add(V(...(c.offset || [0, 0, 0])));
  if (to.target && to.target !== c.target) tgt.lerp(anchor(to.target).add(V(...(to.offset || [0, 0, 0]))), u);
  const pos = c.pos ? V(...c.pos).lerp(V(...(to.pos || c.pos)), u) : tgt.clone().add(V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist));
  if (c.sx) { const rt = tgt.clone().sub(pos).cross(V(0, 1, 0)).normalize().multiplyScalar(-c.sx); tgt.add(rt); pos.add(rt); } // subject right of centre by sx metres
  // handheld / energy-driven drift (deterministic)
  const sh = (c.shake ?? 0.4) * (0.4 + energy(t));
  const n = (f, p) => Math.sin(t * f + p) * 0.6 + Math.sin(t * f * 2.3 + p * 1.7) * 0.4;
  pos.add(V(n(0.9, 1) * 0.02 * sh, n(1.1, 2) * 0.015 * sh, n(0.7, 3) * 0.02 * sh).multiplyScalar(Math.max(1, dist * 0.6)));
  // respectful framing: never below hip height near a performer (no low upward angles)
  for (const idol of Object.values(S.idols)) {
    const r = idol.root.position;
    const hd = Math.hypot(pos.x - r.x, pos.z - r.z);
    const floor = hd < 5 ? 1.15 : hd < 9 ? 0.95 : -99; // never below hip/waist height near a performer
    if (pos.y < r.y + floor) { pos.y = r.y + floor; S.qa.camClamped++; }
  }
  S.camera.fov = fov; S.camera.aspect = S.W / S.H; S.camera.updateProjectionMatrix();
  S.camera.position.copy(pos);
  S.camera.up.set(0, 1, 0);
  S.camera.lookAt(tgt);
  if (c.roll || to.roll) S.camera.rotateZ(lerp(c.roll || 0, to.roll ?? c.roll ?? 0, u) * DEG);
}

// ---------------- science state ----------------
function scienceState(t) {
  const tr = S.sb.science || [];
  let epoch = 0;
  for (const s of tr) if (s.type === 'update' && t >= s.t1) epoch++;
  epoch = Math.min(epoch, S.hist.length - 2);
  const cur = at(tr, t);
  const st = { net: S.hist[epoch], fwd: -1, bwd: -1, upd: 0, epoch, dim: 1 };
  if (cur) {
    const u = clamp((t - cur.t0) / (cur.t1 - cur.t0));
    if (cur.type === 'forward') st.fwd = u * 3.6;
    if (cur.type === 'backward') { st.bwd = 3 - u * 3.6; }
    if (cur.type === 'update') { st.net = S.hist[epoch + 1]; st.wFrom = S.hist[epoch]; st.wU = smooth(u); st.upd = Math.sin(u * Math.PI); st.ringHold = 1 - u; }
    if (cur.type === 'dim') st.dim = cur.amt ?? 0.35;
    if (cur.type === 'glow') { st.upd = (cur.amt ?? 0.8) * smooth((t - cur.t0) / 1.5); st.gold = smooth((t - cur.t0) / 1.5); } // trained network: gold payoff
  }
  st.cur = cur;
  return st;
}

// ---------------- frame ----------------
function placeRoots(t) {
  for (const idol of Object.values(S.idols)) {
    const l = idol.choreo.lower(t, idol.choreo.segs[idol.choreo.segAt(t)]);
    idol.root.position.set(l.root[0], l.rootY || 0, l.root[1]); idol.root.rotation.set(0, l.yaw, 0); idol.root.updateMatrixWorld(true);
  }
}
// recorded motion (tools/mocap): segment {clip, clip0, rate}; the face, lip sync and eyes stay ours
function namedClip(id, idol, cs, pose, t) {
  if (idol._clipSeg !== cs) { idol._clipSeg = cs; idol._forceReset = true; }
  const m = S.clips[cs.clip][id].sample((cs.clip0 || 0) + (t - cs.t0) * (cs.rate || 1));
  m.expr = pose.expr; m.look = pose.look;
  idol._lastRoot = [1e6, 1e6]; // the next authored segment starts on a cut: its springs settle again
  return { sample: m, place: { x: pose.root[0], y: pose.rootY || 0, z: pose.root[1], yaw: pose.yaw }, low: { swingL: m.contact.left ? -1 : 0.5, swingR: m.contact.right ? -1 : 0.5 } };
}
async function loadClips() {
  S.clips = {};
  for (const [name, files] of Object.entries(S.sb.clips || {})) for (const [id, file] of Object.entries(files)) {
    const c = await MotionClip.load(`/${file}`); if (!c.passed) throw new Error(`clip ${file} did not pass the motion gate`);
    for (const s of S.sb.choreo[id].filter((q) => q.clip === name)) {
      const e = S.wardrobePlan.filter((w) => w.t <= s.t0 + 1e-6).pop(), idol = S.wardrobe[id][outfitOf(e, id, S.wardrobe[id] && Object.values(S.wardrobe[id])[0].character)];
      if (S.castAll.members[idol.character].outfits[idol.outfit] !== c.data.vrm) throw new Error(`clip ${file} was solved for ${c.data.vrm}, not for ${idol.character}/${idol.outfit}`);
      if ((s.clip0 || 0) + (s.t1 - s.t0) * (s.rate || 1) > c.duration + 0.04) throw new Error(`clip ${file} is too short for ${s.t0}s`);
      if (!idol.skinCut) { hideCoveredSkin(idol.vrm); idol.skinCut = true; }
    }
    (S.clips[name] = S.clips[name] || {})[id] = c;
  }
}
function poseAll(t, dt) {
  const cue = cueAt(t);
  const sing = singers(t, cue);
  const ctx = { E: energy(t), portrait: S.layout === 'portrait' };
  const poseOne = (id, idol, cast) => {
    const pose = idol.choreo.pose(t, ctx);
    const blink = idol.blinkAt(t);
    if (S.cfg.faceOverride && S.cfg.faceOverride[id] !== undefined) { // QA: --face '{"hana":"shy"}'
      const fo = S.cfg.faceOverride[id], f = typeof fo === 'string' ? faceAt(fo, 0) : fo;
      const { tilt, ...ch } = f || {}; pose.expr = ch;
    }
    pose.expr = { ...(pose.expr || {}), ...mouth(idol, t, cue, sing.includes(id) && !S.cfg.faceOverride && !(at(S.sb.shots, t) || {}).hush), blink: S.cfg.faceOverride || idol.choreo.segs[idol.choreo.segAt(t)].noBlink ? 0 : blink };
    const cs = idol.choreo.segs[idol.choreo.segAt(t)];
    pose.look = cs.look && S.idols[cs.look] ? S.idols[cs.look].b('head') : S.camera;
    if (!cs.look && !cs.lookAt && !sing.includes(id) && sing.length === 1 && S.idols[sing[0]] && sing[0] !== id) pose.look = S.idols[sing[0]].b('head');
    if (cs.lookAt) { idol._lookObj = idol._lookObj || new THREE.Object3D(); idol._lookObj.position.set(...cs.lookAt); idol._lookObj.updateMatrixWorld(); pose.look = idol._lookObj; }
    const shot = at(S.sb.shots, t);
    if (shot && shot.lookAway && shot.lookAway.includes(id)) pose.look = null;
    if (!cs.clip) {
      if (cs.handsOn) pose.handsOn = cs.handsOn;
      if (S.sb.aim) aimHead(S, idol, id, pose, t);
      if (S.interact) S.interact.pose(id, pose, t, cast); // grips and object contacts, before the motion guard
    }
    if (S.motion.fix && cs.look && S.idols[cs.look]) pose._lookEyes = cs.look; // eye contact targets the eyes, not the head bone
    if (cs.clip && S.sb.clips) pose.clip = namedClip(id, idol, cs, pose, t);
    else if (cs.clip) {
      const sample = S.clips[cs.clip].sample(cs.clipHits ? hitTime(cs.clipHits, t, cs.clipStyle) : (cs.clipStart || 0) + (t - cs.t0) * (cs.clipRate ?? 1)), ref = S.clips[cs.clip].sample(cs.clipStart || 0).hips;
      sample.hips = [sample.hips[0] - ref[0], sample.hips[1], sample.hips[2] - ref[2]];
      sample.expr = pose.expr; sample.look = pose.look;
      if (cs.clipWrist) for (const S2 of ['left', 'right']) if (sample.rot[S2 + 'Hand']) sample.rot[S2 + 'Hand'].slerp(new THREE.Quaternion(), 1 - cs.clipWrist); // straighter wrists where the capture bends them to the limit
      // clipOpen [t0, t1, degrees]: lift both arms a little away from the body where the hands brush the thighs
      for (const [a, b, deg] of cs.clipOpen || []) {
        const w = smooth((t - a) / 0.15) * (1 - smooth((t - b + 0.15) / 0.15));
        if (w > 0) for (const [S2, k] of [['left', 1], ['right', -1]]) sample.rot[S2 + 'UpperArm'].premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), k * deg * DEG * w));
      }
      // clipSplay [t0, t1, degrees]: legs a little apart (+) or closer (-) where the feet would cross through each other
      for (const [a, b, deg] of cs.clipSplay || []) {
        const w = smooth((t - a) / 0.2) * (1 - smooth((t - b + 0.2) / 0.2));
        if (w > 0) for (const [S2, k] of [['left', 1], ['right', -1]]) sample.rot[S2 + 'UpperLeg'].premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), k * deg * DEG * w));
      }
      if (cs.clipHits && cs.clipStyle) { const g = styleClip(idol, sample, cs.clipHits, cs.clipStyle, t); if (g > 0.5 && S.idols[cs.clipStyle.partner]) sample.look = S.idols[cs.clipStyle.partner].b('head'); }
      pose.clip = { sample, place: { x: cs.at[0], z: cs.at[1], yaw: cs.yaw || 0 }, low: { swingL: sample.contact.left ? -1 : 0.5, swingR: sample.contact.right ? -1 : 0.5 } };
    }
    return pose;
  };
  const poses = {};
  for (const [id, idol] of Object.entries(S.idols)) {
    poses[id] = poseOne(id, idol, S.idols);
  }
  const prevSh = Object.fromEntries(Object.entries(S.idols).map(([id, idol]) => [id, idol.qaShoulder || 0]));
  S.motion.frame(t, dt, poses, S.idols, { contacts: S.interact ? S.interact.declared(t) : [], beforeGaze: (id, pose) => {
    if (!pose._lookEyes) return; const o = lookObj(S.idols[id]); o.position.copy(eyes(S.idols[pose._lookEyes])); o.updateMatrixWorld(); pose.look = o;
  } });
  for (const [id, idol] of Object.entries(S.idols)) if ((idol.qaShoulder || 0) > prevSh[id]) (S.qa.shoulderTimes = S.qa.shoulderTimes || []).push([+t.toFixed(2), id, idol.choreo.segs[idol.choreo.segAt(t)].move]);
  // recline: solved and checked standing up, then the whole performer is laid on her back (hair and skirt keep their standing drape)
  for (const idol of Object.values(S.idols)) { const cs = idol.choreo.segs[idol.choreo.segAt(t)]; if (!cs.recline) continue;
    idol.root.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2)); idol.root.position.y += cs.recline; idol.root.updateMatrixWorld(true); }
  if (S.morph) { // outfit transformation: the next outfit plays the same pose while the ring passes
    const d = S.morph.d, on = S.morph.active(t), G = S.morph.B, A = S.idols[d.who];
    if (on !== S.morph.on) { S.morph.on = on; S.idolMeshes = null; if (on) G._forceReset = true; }
    if (on) { G.root.visible = true; G.root.position.copy(A.root.position); G.root.rotation.copy(A.root.rotation); G.root.updateMatrixWorld(true); G.apply(poseOne(d.who, G, { ...S.idols, [d.who]: G }), dt); }
    else if (A !== G) G.root.visible = false;
    S.morph.update(t, { x: A.root.position.x, y: A.root.position.y, z: A.root.position.z, yaw: A.root.rotation.y });
  }
  if (S.motionDebug) S.motionDebug.update(S.idols, S.motion.last);
  const ob = at(S.sb.orbs || [], t);
  S.orb.visible = !!ob;
  if (ob) {
    const ep = (e) => {
      if (Array.isArray(e)) return V(...e);
      const idol = S.idols[e];
      const a = idol.b('leftHand').getWorldPosition(V()), b = idol.b('rightHand').getWorldPosition(V());
      return a.add(b).multiplyScalar(0.5).add(V(0, 0.12, 0)); // held orb floats above the palms, not inside
    };
    const u = smooth((t - ob.t0) / (ob.t1 - ob.t0));
    if (ob.from !== undefined) {
      const p = ep(ob.from).lerp(ep(ob.to), u);
      p.y += Math.sin(u * Math.PI) * (ob.arc ?? 0.6);
      S.orb.position.copy(p);
    } else S.orb.position.copy(ep(ob.who));
    const pul = 1 + 0.15 * Math.sin(t * 9);
    S.orb.scale.setScalar(pul * (ob.size ?? 1) * (ob.from !== undefined ? 1.2 : Math.min(1, (t - ob.t0) / 0.4)));
    // colour: cyan = forward signal, magenta = gradient (default)
    const col = new THREE.Color({ cyan: '#5fe3ff', gold: '#ffc864', violet: '#a48bff', white: '#ffffff' }[ob.color] || '#ff5fa2');
    S.orb.children[0].material.color.copy(col).multiplyScalar(3);
    S.orb.children[1].material.color.copy(col);
  }
}

function update(t, dt) {
  const shot = at(S.sb.shots, t) || S.sb.shots[S.sb.shots.length - 1];
  const mood = mixMood(t);
  const bp = beatPulse(t) * (mood.beatAmt ?? 0.5);
  const E = energy(t);
  // zones: only the active one is visible (lets zones share coordinates)
  const w = S.world;
  const valley = shot.zone === 'valley';
  const setName = valley ? 'valley' : (shot.set || 'neon');
  S.setName = setName;
  const lightFloor = setName === 'white' || setName === 'pink';
  const swSet = S.songWorld.owns(setName);
  const ownFloor = swSet || ['classroom', 'garden', 'library', 'theatre', 'prism', 'layers', 'dawn'].includes(setName);
  w.floor.visible = !valley && !lightFloor && !ownFloor; w.net.group.visible = !valley && !['black', 'white', 'classroom', 'garden'].includes(setName) && S.sb.world !== 'attention' && !swSet && S.sb.world !== 'nexttoken' && S.sb.world !== 'gradient';
  S.setP.cove.visible = lightFloor; S.setP.cove.material.color.set(setName === 'pink' ? '#ffd3e6' : '#f4f1f8');
  const gc = V(); Object.values(S.idols).forEach((i) => gc.add(i.root.position)); gc.multiplyScalar(1 / Object.keys(S.idols).length);
  S.setP.pool.visible = S.setP.cone.visible = setName === 'black';
  S.setP.pool.position.set(gc.x, 0.01, gc.z); S.setP.cone.position.set(gc.x, 8.2, gc.z);
  if (S.setP.cone.visible && Math.hypot(S.camera.position.x - gc.x, S.camera.position.z - gc.z) < 6.0) S.setP.cone.visible = false; // camera inside/near the beam: no haze
  S.setP.walls.forEach((h, i) => { h.mesh.visible = setName === 'holo'; if (h.mesh.visible) h.draw((ctx, cw, ch) => PANELS[['trainval', 'lr', 'overfit'][i]](ctx, 0, 0, cw, ch, cw / 1280, ((t * 0.12 + i * 0.33) % 1.2) / 1.1, i === 1 ? -1 : null)); });
  for (const [id, idol] of Object.entries(S.idols)) {
    let sh = S.setP.shadows[id];
    if (!sh) { sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: S.setP.pool.material.map, color: S.sb.shadowTint || '#2a1f3a', transparent: true, opacity: 0.55, depthWrite: false })); sh.rotation.x = -Math.PI / 2; S.scene.add(sh); S.setP.shadows[id] = sh; }
    sh.visible = lightFloor || ownFloor; sh.position.set(idol.root.position.x, (S.sb.world === 'maze' ? idol.root.position.y : 0) + 0.006, idol.root.position.z); sh.scale.set(0.9, 0.9, 0.9);
  }
  S.bloom.threshold = setName === 'library' ? 1.2 : setName === 'dawn' ? 1.1 : setName === 'white' ? 1.4 : setName === 'classroom' ? 1.3 : setName === 'garden' ? 1.15 : setName === 'pink' ? 1.05 : 0.92;
  if (swSet && S.songWorld.bloomThreshold(setName) !== undefined) S.bloom.threshold = S.songWorld.bloomThreshold(setName);
  w.valley.group.visible = valley; w.plat.visible = valley; w.platRing.visible = valley;
  for (const h of Object.values(S.holos || {})) h.holo.mesh.visible = !valley;
  if (S.sb.world === 'catalyst') w.sky.visible = !swSet; // its sets bring their own water and sky
  w.sky.material.uniforms.top.value.copy(mood.skyTop); w.sky.material.uniforms.horizon.value.copy(mood.skyHorizon);
  w.sky.material.uniforms.glow.value.copy(mood.glow); w.sky.material.uniforms.glowAmt.value = mood.glowAmt;
  w.sky.material.uniforms.time.value = t;
  S.scene.fog.color.copy(mood.fog); S.scene.fog.density = mood.fogDensity;
  // MToon is lit directly by these: keep them modest so skin never blooms
  if (mood.keyCol) w.lights.key.color.copy(mood.keyCol);
  w.lights.key.intensity = mood.key * 0.42 * (1 + 0.06 * bp); w.lights.hemi.intensity = mood.hemi * 0.42;
  w.lights.rim.color.copy(mood.rimA); w.lights.rim.intensity = mood.rim * 0.38 * (1 + 0.25 * bp);
  w.lights.rim2.color.copy(mood.rimB); w.lights.rim2.intensity = mood.rim * 0.3;
  const grid = w.floor.userData.grid.material.uniforms;
  grid.beat.value = bp; grid.amt.value = mood.gridAmt;
  const ringEv = at(S.sb.rings || [], t);
  grid.ring.value = ringEv ? (t - ringEv.t0) * 9 : -1;
  const envT = S.envClock[Math.min(S.envClock.length - 1, Math.max(0, Math.round(t * 100)))];
  w.parts.material.uniforms.time.value = envT; w.parts.material.uniforms.amt.value = mood.particles;
  // drops release a burst; build-ups accumulate light
  let burst = 0, build = 0;
  for (const e of S.events.events) {
    if (e.type === 'drop' && t >= e.t) burst = Math.max(burst, Math.exp(-(t - e.t) * 2.2) * (e.intensity ?? 0.8));
    if (e.type === 'build' && t >= e.t && t < e.end) build = (t - e.t) / (e.end - e.t);
  }

  for (const b of [S.env.bokehCity, S.env.bokehValley]) b.material.uniforms.amt.value = mood.particles * (0.8 + build * 0.9 + burst * 0.6);
  w.parts.material.uniforms.px.value = S.H / 1080;
  S.bloom.strength = mood.bloom * (1 + 0.15 * bp);
  if (shot.cam.silhouette) { w.lights.key.intensity *= 0.08; w.lights.hemi.intensity *= 0.15; w.lights.rim.intensity *= 2.2; w.lights.rim2.intensity *= 2.2; }
  // science
  const sc = scienceState(t);
  sc.beat = bp; sc.camPos = S.camera.position; sc.dim = (sc.dim ?? 1) * (mood.netAmt ?? 1);
  sc.near = Object.values(S.idols).flatMap((idol) => [idol.b('leftHand').getWorldPosition(V()), idol.b('rightHand').getWorldPosition(V())]);
  w.net.update(sc);
  S.sc = sc;
  // gradient descent: one optimizer step per beat inside each gd segment (hop on the beat)
  let gdPos = 0;
  const bl = 60 / S.beats.bpm;
  for (const g of S.sb.gd || []) {
    if (t >= g.t1) { gdPos = g.k1; continue; }
    if (t >= g.t0 && g.mode === 'slide') {
      const u = clamp((t - g.t0) / (g.t1 - g.t0));
      gdPos = g.k0 + (g.k1 - g.k0) * (smooth(u) * 0.5 + 0.5 * u);
    } else if (t >= g.t0) {
      const nb = S.beats.beats.filter((b) => b >= g.t0 && b <= t);
      if (nb.length) gdPos = Math.min(g.k1, g.k0 + nb.length - 1 + clamp((t - nb[nb.length - 1]) / bl));
      else gdPos = g.k0;
    }
    break;
  }
  S.gdPos = gdPos;
  const gseg = (S.sb.gd || []).find((g) => t >= g.t0 && t < g.t1);
  const wcur = w.valley.update(S.gd, gdPos, surfGrad, bp, gseg && gseg.mode === 'slide');
  S.valleyMarker = w.valley.marker.getWorldPosition(V());
  S.gdW = wcur;
  // holograms
  for (const h of Object.values(S.holos)) {
    const tr = at(h.track, t);
    h.holo.mesh.visible = !!tr;
    if (tr) {
      const p = clamp((t - tr.t0) / (tr.t1 - tr.t0));
      const a = Math.min(clamp((t - tr.t0) / 0.4), clamp((tr.t1 - t) / 0.4));
      h.holo.mesh.material.opacity = a * 0.95;
      h.holo.draw((ctx, cw, ch) => drawPanel(ctx, 0, 0, cw, ch, cw / 1280 * 1.15, tr.panel, p, tr));
    }
  }
  if (S.sb.strictCam) placeRoots(t); // exact on cuts: the camera sees this frame's positions, not the previous frame's
  // On the first frame of a shot the performers still stand where the previous shot left them, so a camera aimed at
  // them would miss for one frame. Opt-in (sb.exactCuts): place the skeletons for this time before aiming.
  if (S.sb.exactCuts && S.cutShot !== shot) {
    S.cutShot = shot;
    for (const idol of Object.values(S.idols)) idol.poseSkeleton(idol.choreo.pose(t, { E: energy(t), portrait: S.layout === 'portrait' }));
  }
  // camera then pose (pose uses camera for lookAt; camera uses performers -> use previous pose positions)
  shotCamera(S.cfg.camOverride ? { ...shot, t0: shot.t0, t1: shot.t1, cam: { shake: 0, ...S.cfg.camOverride } } : shot, t);
  // v6 spectacle: tower activation wave, constellation awakening, valley flowers blooming, fireworks
  let wave = -1, waveC = [0, 0], awaken = 0, bloomV = 0, archAmt = 0.6;
  for (const e of S.sb.spectacle || []) {
    if (e.type === 'towers' && t >= e.t0 && t < e.t1) { wave = t - e.t0; waveC = e.center || [0, 0]; archAmt = 1; }
    if (e.type === 'awaken' && t >= e.t0) awaken = Math.max(awaken, Math.min(smooth((t - e.t0) / (e.ramp ?? 2.5)), 1 - smooth((t - e.t1) / 1.0)));
    if (e.type === 'bloom' && t >= e.t0) bloomV = Math.max(bloomV, smooth((t - e.t0) / (e.t1 - e.t0)));
  }
  S.env.update(envT, { zone: shot.zone, setName: swSet ? (S.songWorld.envSet(setName) || 'black') : S.setName, bp, burst, H: S.H, fog: S.scene.fog.color, glow: mood.rimB, camera: S.camera, wave, waveC, awaken });
  const propSet = valley ? 'valley' : ({ holo: 'lab', stage: 'stage', classroom: 'classroom', garden: 'garden', pink: 'pink', white: 'white', library: 'library', theatre: 'theatre', prism: 'prism', layers: 'layers', dawn: 'dawn', iris: 'iris' })[setName];
  S.props.update(envT, S.cfg.debugShorts ? null : propSet, shot.anchor || [0, 0, 0], S.camera, { bloom: bloomV, bp, archAmt, spotQ: shot.spotQ, pick: (S.sb.pick && t > S.sb.pick.t0) ? Math.min(1, (t - S.sb.pick.t0) / 0.6) * Math.min(1, Math.max(0, (S.sb.pick.t1 - t) / 0.4)) : 0 }); // coverage scans: no green props (grass/trees) can count as shorts pixels
  S.spec.update(t, S.sb.spectacle, { H: S.H, camera: S.camera });
  S.songWorld.update(t, { setName, anchor: shot.anchor, camera: S.camera, bp, idols: S.idols, envT, hide: !!S.cfg.debugShorts });
  S.tokens.update(t, S.sb.tokens, S.camera, (who, tt) => { // feet centre from the deterministic foot plan
    const ids = who === 'group' ? Object.keys(S.idols) : [who]; let x = 0, z = 0;
    for (const id of ids) { const P = S.idols[id].choreo.plan, a = P.footAt('L', tt).pos, b = P.footAt('R', tt).pos; x += (a[0] + b[0]) / 2; z += (a[1] + b[1]) / 2; }
    return [x / ids.length, z / ids.length];
  });
  return { shot, mood, bp };
}

function panelVals(name, tr) {
  const net = S.sc ? S.sc.net : S.hist[0];
  if (name === 'chain') {
    // path: w = W[2][0][j*] (h2_j -> out), h = h2_j, yhat, L
    const j0 = 1, h2 = net.a[2][j0];
    const yh = net.yhat, z = net.z[2][0];
    return { dLdy: 2 * (yh - net.y), dydh: yh * (1 - yh) * net.W[2][0][j0], dhdw: (1 - h2 * h2) * net.a[1][0] };
  }
  if (name === 'neuron') return { x: net.a[0], w: net.W[0][0], b: net.b[0][0], z: net.z[0][0], a: net.a[1][0] };
  if (name === 'pred') return { yhat: net.yhat, y: net.y, loss: net.loss };
  if (name === 'update') return { epoch: S.sc.epoch, loss: S.sc.net.loss, lr: 0.6 };
  return null;
}
function drawPanel(ctx, x, y, w, h, s, name, p, tr) {
  const fn = PANELS[name];
  if (fn) fn(ctx, x, y, w, h, s, p, name === 'lr' ? (tr.focus ?? -1) : panelVals(name, tr), tr);
}

function composite(t, info) {
  const { ctx } = S; const W = S.W, H = S.H;
  const shot = info.shot;
  const ins = at(S.sb.inserts || [], t);
  let ia = 0;
  if (ins) ia = Math.min(clamp((t - ins.t0) / 0.35), clamp((ins.t1 - t) / 0.35));
  const port = S.layout === 'portrait';
  const teach = ins && ins.teach !== false; // idol stands beside the board, panel shares the frame
  // whip-pan: smear the frame horizontally around flagged cuts
  const wh = (S.sb.whips || []).find((x) => Math.abs(t - x) < 0.1);
  ctx.save();
  if (wh !== undefined) {
    const a = 1 - Math.abs(t - wh) / 0.1;
    ctx.filter = `blur(${Math.round(6 * a * (W / 1280))}px)`;
    ctx.globalAlpha = 1; ctx.drawImage(S.renderer.domElement, 0, 0);
    for (let i = 1; i <= 6; i++) { ctx.globalAlpha = 0.22; ctx.drawImage(S.renderer.domElement, (t < wh ? -1 : 1) * i * W * 0.018 * a, 0); }
  } else if (S.split && shot.split) { ctx.drawImage(S.split, 0, 0);
  } else {
    ctx.filter = ia > 0 && !teach ? `blur(${Math.round(10 * ia)}px) brightness(${1 - 0.3 * ia})` : 'none';
    ctx.drawImage(S.renderer.domElement, 0, 0);
  }
  ctx.restore();
  // vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(4,2,14,${S.sb.vignette ?? 0.55})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  if (ia > 0) {
    ctx.save(); ctx.globalAlpha = ia;
    const s = port ? W / 1080 : H / 1080;
    let pw, ph, px, py;
    if (teach && !port) { pw = W * 0.6; ph = H * 0.66; px = W * 0.37; py = H * 0.09; }
    else if (teach && port) { pw = W * 0.94; ph = pw * 0.8; px = W * 0.03; py = H * 0.13; }
    else { pw = port ? W * 0.94 : W * 0.8; ph = port ? pw * 0.82 : H * 0.66; px = (W - pw) / 2; py = port ? H * 0.2 : H * 0.08; }
    const p = clamp((t - ins.t0) / (ins.t1 - ins.t0));
    const sc = s * (port ? 0.95 : teach ? 0.98 : 1.25);
    if (!S.cfg.noHud) drawPanel(ctx, px + (1 - smooth(ia)) * 30 * s, py, pw, ph, sc, ins.panel, p, ins);
    ctx.restore();
  }
  // letterbox for cinematic moments
  const lb = at(S.sb.letterbox || [], t);
  if (lb && !port) {
    const a = Math.min(clamp((t - lb.t0) / 0.6), clamp((lb.t1 - t) / 0.6));
    const bh = H * 0.11 * smooth(a);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, bh); ctx.fillRect(0, H - bh, W, bh);
  }
  if (!S.cfg.noHud) for (const ti of [S.sb.title, ...(S.sb.titles || [])]) if (ti) drawTitle(ctx, W, H, t, ti.t0, ti.t1, S.layout, S.sb.titleText);
  if (!(port && ia > 0.05) && !S.cfg.noHud) drawTag(ctx, W, H, at(S.sb.tags || [], t), t, S.layout);
  if (S.cfg.short) {  // shorts header in the top safe area
    const sc = W / 1080;
    ctx.save(); ctx.textAlign = 'center'; ctx.font = `800 ${Math.round(30 * sc)}px ${FONT}`; ctx.letterSpacing = `${6 * sc}px`;
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 10 * sc; ctx.fillStyle = '#ffffff';
    ctx.fillText(S.sb.titleText ? S.sb.titleText.en : 'BACKPROPAGATION', W / 2, 150 * sc);
    ctx.font = `600 ${Math.round(24 * sc)}px ${FONT}`; ctx.letterSpacing = '0px'; ctx.fillStyle = 'rgba(230,225,255,0.75)';
    ctx.fillText(S.cfg.short, W / 2, 190 * sc);
    ctx.restore();
  }
  if (S.sb.overlays && !S.cfg.noHud) drawOverlays(ctx, W, H, t, S.sb.overlays, S.songWorld.maze, S.layout);
  if (S.sb.world === 'catalyst' && !S.cfg.noHud) drawCatalyst(ctx, W, H, t, S.sb, S.layout, shot.split ? S.panelTags : Object.keys(S.idols).map((id) => [id, headPoint(id)]));
  const cue = cueAt(t);
  const place = (ins && ia > 0.3) ? (teach && !port ? 'br' : 'bc') : (shot.sub || 'bl');
  if (!S.cfg.noHud && S.sb.world === 'memory') drawMemory(ctx,W,H,t,shot,S.songWorld.memoryOrigin);
  if (!S.cfg.noHud) drawSubtitle(ctx, W, H, cue, t, place, S.layout, S.sb.subInk);
  // transitions: flash / fade at shot boundaries
  for (const tr of S.sb.flashes || []) {
    const d = t - tr.t;
    if (d >= -0.02 && d < (tr.dur || 0.35)) {
      const a = (tr.amt ?? 0.8) * Math.exp(-Math.max(0, d) * (tr.decay || 9));
      ctx.fillStyle = tr.color || '#ffffff'; ctx.globalAlpha = a; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    }
  }
  for (const f of S.sb.fades || []) {
    if (t >= f.t0 && t < f.t1) {
      const u = (t - f.t0) / (f.t1 - f.t0);
      const a = f.dir === 'in' ? 1 - u : f.dir === 'out' ? u : 1 - Math.abs(u * 2 - 1);
      ctx.fillStyle = f.color || '#000'; ctx.globalAlpha = clamp(a); ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    }
  }
}

// Split screen: shot.split = [{ set, cam, camP, box, boxP, who, flow }]. Every panel is the same moment and the same poses, with
// its own set, camera and cast. box = polygon in picture fractions (clockwise). The camera is centred on its panel.
function renderSplit(t, info) {
  const cv = S.split = S.split || Object.assign(document.createElement('canvas'), { width: S.W, height: S.H }), g = cv.getContext('2d'), port = S.layout === 'portrait', sw = S.songWorld;
  const tags = S.panelTags = []; g.fillStyle = '#ffffff'; g.fillRect(0, 0, S.W, S.H);
  for (const p of info.shot.split) {
    const box = (port && p.boxP) || p.box, xs = box.map((q) => q[0]), ys = box.map((q) => q[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    for (const [k, q] of Object.entries(sw.sets)) q.visible = k === p.set && !S.cfg.debugShorts;
    for (const [id, idol] of Object.entries(S.idols)) { idol.root.visible = p.who.includes(id); if (S.setP.shadows[id]) S.setP.shadows[id].visible = false; }
    sw.active = p.set; shotCamera({ ...info.shot, cam: (port && p.camP) || p.cam }, t);
    S.camera.setViewOffset(S.W, S.H, (0.5 - cx) * S.W, (0.5 - cy) * S.H, S.W, S.H); S.camera.updateMatrixWorld(true);
    const o = { setName: p.set, camera: S.camera, bp: info.bp, idols: S.idols, hide: !!S.cfg.debugShorts, who: p.who, ...(p.flow || {}) }; if (p.flow) { o.rate = t < p.flow.at ? 1 : 1 + (p.flow.gain - 1) * smooth((t - p.flow.at) / 0.35); o.phase0 = info.shot.t0; o.phase = info.shot.t0 + (t - info.shot.t0) + (t > p.flow.at ? (p.flow.gain - 1) * (t - p.flow.at) : 0); }
    sw.impl.view(p.set, t, o); sw.post(t, o); renderSelective({ ...info, shot: { ...info.shot, cam: (port && p.camP) || p.cam } });
    for (const id of p.who) tags.push([id, headPoint(id)]);
    g.save(); g.beginPath(); box.forEach(([x, y], i) => (i ? g.lineTo(x * S.W, y * S.H) : g.moveTo(x * S.W, y * S.H))); g.closePath(); g.clip(); g.drawImage(S.renderer.domElement, 0, 0); g.restore();
    g.save(); g.beginPath(); box.forEach(([x, y], i) => (i ? g.lineTo(x * S.W, y * S.H) : g.moveTo(x * S.W, y * S.H))); g.closePath(); g.strokeStyle = '#ffffff'; g.lineWidth = Math.min(S.W, S.H) * 0.014; g.lineJoin = 'miter'; g.stroke(); g.restore();
  }
  S.camera.clearViewOffset(); for (const idol of Object.values(S.idols)) idol.root.visible = true;
}
// top of a performer's head in picture fractions, for name tags
function headPoint(id) { const p = S.idols[id].b('head').getWorldPosition(V()); p.y += 0.3; p.project(S.camera); return [p.x * 0.5 + 0.5, 0.5 - p.y * 0.5, p.z < 1]; }

function renderSelective(info) {
  // 1) bloom-only pass with performers painted black
  if (!S.idolMeshes) { S.idolMeshes = []; Object.values(S.idols).concat(S.morph && S.morph.on ? [S.morph.B] : []).forEach((i) => i.vrm.scene.traverse((o) => { if (o.isMesh) S.idolMeshes.push(o); })); }
  const saved = S.idolMeshes.map((m) => m.material);
  S.idolMeshes.forEach((m) => { m.material = Array.isArray(m.material) ? m.material.map(darkOf) : darkOf(m.material); });
  S.bloomComposer.render();
  if (S.perfMask) { // white where a performer is visible; hair cards keep their texture alpha cut-out
    const r = S.renderer, bg = S.scene.background, fog = S.scene.fog, cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha();
    S.idolMeshes.forEach((m, i) => { m.material = Array.isArray(saved[i]) ? saved[i].map(maskMat) : maskMat(saved[i]); });
    S.scene.background = null; S.scene.fog = null; S.camera.layers.set(PERF_LAYER);
    r.setRenderTarget(S.perfMask); r.setClearColor(0x000000, 1); r.clear(); r.render(S.scene, S.camera);
    r.setRenderTarget(null); r.setClearColor(cc, ca); S.camera.layers.set(0); S.scene.background = bg; S.scene.fog = fog;
  }
  S.idolMeshes.forEach((m, i) => { m.material = saved[i]; });
  // 2) shallow depth of field on close/medium shots aimed at performers (focus on the subject)
  const c = info.shot.cam;
  const close = typeof c.target === 'string' && !c.target.startsWith('valley') && (c.dist ?? 4) <= 3.2 && !S.cfg.camOverride;
  S.bokeh.enabled = close;
  if (close) {
    const a = anchor(c.target);
    S.bokeh.uniforms.focus.value = S.camera.position.distanceTo(a);
    S.bokeh.uniforms.aperture.value = (c.dist ?? 2) < 1.2 ? 0.0035 : 0.0022;
    S.bokeh.uniforms.maxblur.value = 0.006;
  }
  // 3) clean scene + bloom (+ DOF) to the canvas
  S.composer.render();
}

// black stand-in for the bloom pass; clothes hidden by an outfit transformation must not darken what is behind them
function darkOf(m) {
  if (m.visible && !m.clippingPlanes) return S.darkMat;
  let d = DARKS.get(m); if (!d) { d = S.darkMat.clone(); DARKS.set(m, d); }
  d.visible = m.visible; d.clippingPlanes = m.clippingPlanes; return d;
}
const DARKS = new WeakMap();

// white mask material per performer material: skinned/morphed like the original, cut out by its map alpha
const MASKS = new WeakMap();
function maskMat(m) {
  let w = MASKS.get(m);
  if (!w) {
    w = new THREE.MeshBasicMaterial({ color: 0xffffff, map: m.map || null, alphaTest: m.map ? Math.max(m.alphaTest || 0, 0.5) : 0, side: m.side });
    w.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'gl_FragColor = vec4(1.0);'); };
    MASKS.set(m, w);
  }
  w.clippingPlanes = m.clippingPlanes; w.visible = m.visible;
  return w;
}

function applyQuality() {
  const maxAniso = S.renderer.capabilities.getMaxAnisotropy();
  const seen = new Set();
  Object.values(S.wardrobe || {}).flatMap((w) => Object.values(w)).concat(Object.values(S.idols)).forEach((idol) => idol.vrm.scene.traverse((o) => {
    if (!o.isMesh) return;
    if (S.perfMask) o.layers.enable(PERF_LAYER);
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || seen.has(m)) continue; seen.add(m);
      if (S.Q.a2c && m.alphaTest > 0 && !m.transparent) m.alphaToCoverage = true;
      if (S.Q.aniso > 1) for (const k of ['map', 'shadeMultiplyTexture', 'normalMap', 'emissiveMap', 'matcapTexture', 'rimMultiplyTexture']) {
        const tx = m[k] || (m.uniforms && m.uniforms[k] && m.uniforms[k].value);
        if (tx && tx.isTexture && tx.anisotropy !== Math.min(S.Q.aniso, maxAniso)) { tx.anisotropy = Math.min(S.Q.aniso, maxAniso); tx.needsUpdate = true; }
      }
      m.needsUpdate = true;
    }
  }));
}

// render one frame at time t (seconds). Sequential calls with dt = 1/fps keep springs deterministic.
async function frame(t, opts = {}) {
  const dt = S.lastT === null ? 1 / 30 : clamp(t - S.lastT, 0, 0.1) || 1 / 30;
  S.lastT = t;
  dressAt(t);
  const info = update(t, dt);
  poseAll(t, dt);
  if (S.interact) S.interact.update(t, S.idols, S.camera);
  if (S.sb.strictCam) { // reframe on the final skeleton, and light faces from the camera side
    const sh = info.shot; shotCamera(S.cfg.camOverride ? { ...sh, cam: { shake: 0, ...S.cfg.camOverride } } : sh, t);
    const c = S.camera, f = new THREE.Vector3(0, 0, 1).applyQuaternion(c.quaternion), a = Math.atan2(f.x, f.z), L = S.world.lights, k = sh.key ?? 0.6;
    const put = (l, da, y) => l.position.set(Math.sin(a + da) * 8, y, Math.cos(a + da) * 8); put(L.key, k, 5.5); put(L.rim, k + 2.6, 5); put(L.rim2, k - 2.9, 4);
  }
  S.songWorld.post(t, { shot: info.shot, setName: S.setName, camera: S.camera, bp: info.bp, idols: S.idols, hide: !!S.cfg.debugShorts });
  if (S.sb.world !== 'memory') S.fx.update(t, S.sb.motionFx === false ? {} : S.idols, { orbs: S.sb.orbs, camera: S.camera });
  S.qa.frames++;
  if (opts.warm) return;
  if (info.shot.split) renderSplit(t, info); else renderSelective(info);
  composite(t, info);
  if (S.ws && !opts.prime) {
    const img = S.ctx.getImageData(0, 0, S.W, S.H);
    while (S.ws.bufferedAmount > 64 * 1024 * 1024) await new Promise((r) => setTimeout(r, 2));
    S.ws.send(img.data.buffer);
  }
}

function snapshot(type = 'image/jpeg') { return S.out.toDataURL(type, 0.92); }

function qa() { const st = S.qa.shoulderTimes || []; const byMove = {}; st.forEach(([t, id, m]) => { byMove[m] = (byMove[m] || 0) + 1; });
  const q = { ...S.qa, shoulderTimes: undefined, shoulderByMove: byMove, shoulderSample: st.filter((_, i) => i % 15 === 0).slice(0, 40), shoulderBehind: 0, maxElbowFlexDeg: 0 }; for (const idol of Object.values(S.wardrobe || {}).flatMap((w) => Object.values(w))) { q.armLimited += idol.qaArm || 0; q.shoulderBehind += idol.qaShoulder || 0; q.maxElbowFlexDeg = Math.max(q.maxElbowFlexDeg, Math.round((idol.qaFlexMax || 0) * 57.3)); q['shorts_' + idol.character + '_' + idol.outfit] = idol.shorts; if (idol.qaWristMax) q['wrist_' + idol.character] = { bendDeg: Math.round(idol.qaWristMax * 57.3), rollDeg: Math.round(idol.qaRollMax * 57.3), clamped: idol.qaWristClamp || 0 }; } if (S.interact) q.interact = S.interact.qa; if (S.songWorld.impl && S.songWorld.impl.qa) q.maze = S.songWorld.impl.qa; return q; }
function greenCount() { const d = S.ctx.getImageData(0, 0, S.W, S.H).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 140 && d[i] < 90 && d[i + 2] < 90) { n++; S.greenAt = [(i / 4) % S.W, Math.floor(i / 4 / S.W)]; } return n; } // S.greenAt: one of the counted pixels
// idol-motion validator API (scripts/motion_qa.mjs)
function motionStart() { S.motion.record = true; S.motion.frameNo = 0; S.motion.report = new S.motion.report.constructor(S.cfg.fps || 30); S.motion.timing = { frames: 0, ms: 0 }; }
function motionReport(meta = {}) {
  const rep = S.motion.report.finish({ fix: S.motion.fix, ...meta, msPerFrame: +(S.motion.timing.ms / Math.max(1, S.motion.timing.frames)).toFixed(2),
    linkedSpringJoints: S.motionLinked, proxies: Object.fromEntries(Object.entries(S.wardrobe).flatMap(([id, w]) => Object.values(w).map((i) => [id + ':' + i.outfit, i.proxyMeta]))) });
  return { report: rep, log: S.motion.report.log, summary: summarize(rep) };
}
function setCam(cam) { S.cfg.camOverride = cam; }
function motionInfo(t) { return { last: S.motion.last && { t: S.motion.last.t, violations: S.motion.last.violations.map(({ n, pA, pB, ...v }) => ({ ...v, at: pA ? pA.clone().lerp(pB, 0.5).toArray() : null })), active: S.motion.last.active } }; }
window.STEM = { init, frame, snapshot, qa, greenCount, S, FACES, motionStart, motionReport, setCam, motionInfo, motionBench: (o) => runBench(S, o) };
