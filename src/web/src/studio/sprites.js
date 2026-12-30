// Transparent character stills for the CPU content studio (docs/STUDIO.md). Drives the approved Quiz Lab engine unchanged and draws each
// pose three times: normal, eyes closed, mouth open. 2D scenes blink and talk by switching between them.
// Coverage is exact: the scene is drawn over black and over white in linear light, and the difference gives alpha before tone mapping.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import '../quiz/main.js';
import { Performer } from '../quiz/perform.js';
const Q = window.QUIZ, S = Q.S;
let a, b, out, quad;
// blazers whose shirt shows through as specks at this distance: drawn slightly nearer (render only, models untouched)
const COAT = { haeon: /_007_01_Tops_01_CLOTH_0/, bomi: /_007_01_Tops_01_CLOTH_0/ };
window.materials = () => { const o = new Set(); for (const i of Object.values(S.idols)) i.vrm.scene.traverse((m) => { if (m.isMesh) for (const x of [m.material].flat()) if (!x.isOutline) o.add(x.name); }); return [...o]; };
function setup(W, H) {
  const st = S.stage; st.scene.background = null; for (const m of st.motes) m.visible = false;
  const back = st.scene.children.filter((o) => o.isDirectionalLight && o.position.z < 0); back[0].color.set('#fff0dc'); back[1].color.set('#e2efff'); // neutral rims suit any backdrop
  for (const i of Object.values(S.idols)) i.vrm.scene.traverse((o) => { if (o.isMesh) for (const x of [o.material].flat()) { if (x.isOutline) x.polygonOffset = false; else if (/Tops.*CLOTH/.test(x.name) && COAT[i.id]?.test(x.name)) { x.polygonOffset = true; x.polygonOffsetFactor = -1; x.polygonOffsetUnits = i.id === 'haeon' ? -1500 : -400; } } });
  const rt = () => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: Math.min(4, st.renderer.capabilities.maxSamples) });
  a = rt(); b = rt(); out = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType });
  quad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { a: { value: a.texture }, b: { value: b.texture }, toneMappingExposure: { value: 1 } }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 u; uniform sampler2D a, b;
      #define saturate(x) clamp(x, 0., 1.)
      #include <tonemapping_pars_fragment>
      void main(){ vec3 k = texture2D(a, u).rgb, w = texture2D(b, u).rgb, d = w - k; float c = saturate(1. - (d.r + d.g + d.b) / 3.); if (c > .996) c = 1.; if (c < .004) { gl_FragColor = vec4(0.); return; }
        vec3 x = NeutralToneMapping(k / c); x = mix(x * 12.92, 1.055 * pow(max(x, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, x)); gl_FragColor = vec4(saturate(x), c); }` }));
}
function draw() {
  const { renderer: r, scene, camera } = S.stage, W = S.W, H = S.H, tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping;
  for (const [t, v] of [[a, 0], [b, 1]]) { r.setRenderTarget(t); r.setClearColor(new THREE.Color(v, v, v), 1); r.clear(); r.render(scene, camera); }
  const px = new Uint8Array(W * H * 4), img = new ImageData(W, H); r.setRenderTarget(out); quad.render(r); r.readRenderTargetPixels(out, 0, 0, W, H, px); r.setRenderTarget(null); r.toneMapping = tm;
  for (let i = 0; i < H; i++) img.data.set(px.subarray(i * W * 4, (i + 1) * W * 4), (H - 1 - i) * W * 4);
  const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d', { willReadFrequently: true }).putImageData(img, 0, 0); return c.toDataURL('image/png');
}
// views: [{name, eyeAt, metresWide}]. The pose runs up to time t and is then held: normal, eyes closed, mouth open share every other pixel.
window.sprite = async ({ member, preset, variant, t, gaze, views, states }) => {
  if (!a) setup(S.W, S.H);
  const rest = { t0: -5, r: 'neutral', variant: 'a', gaze: 'camera', k: 1, dur: 5 }, clip = { t0: 0, r: preset, variant, k: 1, dur: 6, ...(gaze ? { gaze } : {}) };
  const act = S.actors[member] = new Performer(S.idols[member], member, [rest, clip], S.actors[member].stage), pose = act.pose.bind(act), res = {}, fps = 30; let mode = 'open'; act.blinks = [];
  act.pose = (time, ctx) => { const p = pose(time, ctx); if (mode === 'blink') p.expr.blink = 1; if (mode === 'talk') p.expr.aa = 0.45; return p; };
  for (let n = -45; n <= Math.round(t * fps); n++) await Q.frame(n / fps, { warm: true });
  for (mode of states) {
    if (mode !== 'open') for (let i = 0; i < 12; i++) await Q.frame(t, { warm: true });
    for (const v of views) { S.stage.frameCamera({ eyeY: S.view.eyeY, eyeAt: v.eyeAt, metresWide: v.metresWide }); res[`${v.name}.${mode}`] = draw(); }
  }
  return res;
};
