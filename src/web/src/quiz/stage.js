// Quiz stage: a soft studio backdrop, flattering key/rim light, and an eye-level camera. The lens is shifted (not
// tilted) so the idols sit in the lower part of a 9:16 frame while the camera stays level with their eyes.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { rng } from '../nn.js';

export const THEMES = {
  violet: { top: '#1b1440', mid: '#4a2f8f', low: '#c58ad8', glow: '#ffb6e6', accent: '#ffd45e', accent2: '#8fe3ff', card: '#140f33', ink: '#ffffff', rim: '#ffb3e6', rim2: '#8fd0ff', good: '#6ff0b0', bad: '#ff6f91' },
  teal: { top: '#071a2b', mid: '#0f4a61', low: '#6fb9b4', glow: '#ffd9a0', accent: '#ffd45e', accent2: '#7fe9e0', card: '#071826', ink: '#ffffff', rim: '#ffd2a0', rim2: '#7fe0ff', good: '#6ff0b0', bad: '#ff7d6b' },
  rose: { top: '#3a1230', mid: '#8f3a68', low: '#d0708a', glow: '#ffc9b0', accent: '#ffe07a', accent2: '#ffb0cf', card: '#2b0f26', ink: '#ffffff', rim: '#ffd9b8', rim2: '#ffb0dc', good: '#7df2b4', bad: '#ff6f91' },
  studio: { top: '#dcd7ea', mid: '#e9e4f2', low: '#f6f0f4', glow: '#ffffff', accent: '#7a4fd0', accent2: '#3aa0c8', card: '#ffffff', ink: '#2a2340', rim: '#ffe6f2', rim2: '#d6ecff', good: '#1fa56a', bad: '#d8466a' },
};

function backdrop(theme, W, H, seed) {
  const cv = document.createElement('canvas'); cv.width = 540; cv.height = Math.round((540 * H) / W);
  const g = cv.getContext('2d', { willReadFrequently: true }), w = cv.width, h = cv.height, R = rng(seed);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, theme.top); gr.addColorStop(0.5, theme.mid); gr.addColorStop(1, theme.low); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const disc = (x, y, r, col, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, 'transparent'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1; };
  disc(w * 0.5, h * 0.66, w * 0.75, theme.glow, 0.42);
  // out-of-focus lab window lights: flat discs with a slightly brighter edge, denser near the horizon
  for (let i = 0; i < 46; i++) {
    const x = R() * w, y = h * (0.46 + 0.42 * Math.pow(R(), 1.2)), r = 6 + 24 * R() * R(), c = [theme.glow, theme.accent, theme.accent2, theme.rim][Math.floor(R() * 4)];
    g.globalAlpha = 0.07 + 0.13 * R(); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.globalAlpha *= 0.9; g.strokeStyle = c; g.lineWidth = 1.2; g.stroke();
  }
  g.globalAlpha = 1;
  // raw pixels, not a CanvasTexture: GPU-backed 2D canvases upload empty when many browsers render in parallel
  const px = g.getImageData(0, 0, w, h), t = new THREE.DataTexture(new Uint8Array(px.data.buffer), w, h); t.flipY = true; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Stage {
  constructor({ W, H, theme, seed = 7, msaa = 8 }) {
    this.W = W; this.H = H; this.theme = theme;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    r.setPixelRatio(1); r.setSize(W, H, false); r.toneMapping = THREE.NeutralToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
    const sc = this.scene = new THREE.Scene(); sc.background = backdrop(theme, W, H, seed);
    this.camera = new THREE.PerspectiveCamera(22, W / H, 0.1, 60); sc.add(this.camera);
    // same balance as the music videos: a soft frontal key above the face, sky fill, two coloured rims
    const hemi = new THREE.HemisphereLight('#fff6fb', '#c9b6d6', 0.85), key = new THREE.DirectionalLight('#fff4ea', 1.15), rim = new THREE.DirectionalLight(theme.rim, 1.1), rim2 = new THREE.DirectionalLight(theme.rim2, 0.9);
    key.position.set(0.7, 2.6, 3.2); rim.position.set(-2.4, 2.2, -2.2); rim2.position.set(2.4, 1.9, -2.0); sc.add(hemi, key, rim, rim2);
    // slow floating light motes behind the performers
    const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d', { willReadFrequently: true }), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(0.35, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    const R = rng(seed + 5);
    this.motes = Array.from({ length: 22 }, (_, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: i % 2 ? theme.glow : theme.accent2, transparent: true, depthWrite: false, opacity: 0.0 })); m.userData = { x: (R() - 0.5) * 1.9, y: 0.75 + R() * 1.1, s: 0.012 + 0.03 * R(), p: R() * 7, v: 0.012 + 0.02 * R() }; m.position.z = -1.2 - R(); sc.add(m); return m; });
    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: msaa }));
    this.composer.addPass(new RenderPass(sc, this.camera)); this.composer.addPass(new OutputPass());
  }
  // eyeY: world height of the eye line; eyeAt: where it sits in the frame (0 top .. 1 bottom); pxPerM at 1080 px wide
  frameCamera({ eyeY, eyeAt, metresWide, dx = 0, push = 0 }) {
    const c = this.camera, hM = (metresWide * this.H) / this.W, D = hM / 2 / Math.tan((c.fov / 2) * Math.PI / 180);
    c.clearViewOffset(); c.position.set(dx, eyeY, D * (1 - push)); c.rotation.set(0, 0, 0);
    c.setViewOffset(this.W, this.H, 0, (0.5 - eyeAt) * this.H, this.W, this.H); c.updateMatrixWorld(true);
  }
  update(t) {
    for (const m of this.motes) { const u = m.userData, y = u.y + (((t * u.v + u.p) % 1.1) - 0.3); m.position.x = u.x + 0.04 * Math.sin(t * 0.3 + u.p); m.position.y = y; m.scale.setScalar(u.s); m.material.opacity = 0.3 * (0.6 + 0.4 * Math.sin(t * 0.9 + u.p * 3)); }
  }
  // same performer material quality as the "hq" music-video profile (alpha-to-coverage hair, anisotropic textures)
  polish(idol) {
    const an = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    // HAEON's v2_academy_a shirt pokes through the blazer front; draw both blazer layers about 1 mm nearer (render only, model untouched)
    idol.vrm.scene.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) { if (idol.id === 'haeon' && /_007_01_Tops_01_CLOTH_0/.test(m.name)) { m.polygonOffset = true; m.polygonOffsetUnits = -90; } if (m.alphaTest > 0 && !m.transparent) m.alphaToCoverage = true; for (const k of ['map', 'shadeMultiplyTexture', 'normalMap']) if (m[k]?.isTexture) { m[k].anisotropy = an; m[k].needsUpdate = true; } m.needsUpdate = true; } });
  }
  render() { this.composer.render(); return this.renderer.domElement; }
}
