// Token world for song #2: the sentence lives in the 3D set as floating glass word tiles, and attention is
// drawn as light beams between tiles whose brightness/width come from the REAL attention matrix (attn.js).
// Driven by storyboard.tokens: [{t0, t1, mode, anchor:[x,y,z], yaw, radius, query, head, causal}]
//   split : tiles appear one by one (tokenization)        beams : one query's attention to every key
//   all   : the full self-attention web (query highlighted) heads : head 1 (cyan) + head 2 (magenta)
//   mask  : future tiles veiled (causal mask)              gen   : tokens appear one at a time (autoregressive)
import * as THREE from 'three';
import { TOKENS, attention, NEXT, nextProbs } from './attn.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

function tileTex(text, accent) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 224;
  const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 224); gr.addColorStop(0, 'rgba(40,34,90,0.92)'); gr.addColorStop(1, 'rgba(18,14,44,0.92)');
  g.fillStyle = gr; g.beginPath(); g.roundRect(8, 8, 496, 208, 40); g.fill();
  g.strokeStyle = accent; g.lineWidth = 7; g.shadowColor = accent; g.shadowBlur = 18; g.stroke();
  g.shadowBlur = 10; g.shadowColor = 'rgba(255,255,255,0.6)'; g.fillStyle = '#ffffff'; g.font = '800 104px Pretendard, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 118);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class TokenWorld {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group); this.group.visible = false;
    this.words = [...TOKENS, ...NEXT.cands.slice(1, 4)];
    this.tiles = this.words.map((w, i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.44), new THREE.MeshBasicMaterial({ map: tileTex(w, i < TOKENS.length ? '#8fdcff' : '#ffcf6e'), transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
      this.group.add(m); return m;
    });
    this.H = { 1: attention(), 2: attention({ head: 2, causal: true }), c: attention({ causal: true }) };
    this.beams = []; // [i][j]
    for (let i = 0; i < TOKENS.length; i++) {
      const row = [];
      for (let j = 0; j < TOKENS.length; j++) {
        const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
        m.visible = false; this.group.add(m); row.push(m);
      }
      this.beams.push(row);
    }
    this.veil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#05030c', transparent: true, opacity: 0.0, depthWrite: false }));
    this.group.add(this.veil);
    this.layoutKey = '';
  }
  _layout(tr, posAt) {
    const key = JSON.stringify([tr.t0, tr.anchor, tr.yaw, tr.radius, tr.mode]);
    if (key === this.layoutKey) return;
    this.layoutKey = key;
    const flat = tr.mode === 'row' || tr.mode === 'trail';
    this.flat = flat;
    if (flat) { // word tiles lying on the floor (world coordinates)
      this.group.position.set(0, 0, 0); this.group.rotation.set(0, 0, 0);
      const n = TOKENS.length, sp = tr.spacing ?? 0.8, a = tr.anchor || [0, 0, 0], yaw = tr.yaw || 0;
      this.pos = [];
      for (let i = 0; i < this.tiles.length; i++) {
        let p;
        if (i >= n) p = new THREE.Vector3(0, -50, 0);
        else if (tr.mode === 'row') { const d = (i - (n - 1) / 2) * sp; p = new THREE.Vector3(a[0] + Math.cos(yaw) * d, 0.02, a[2] - Math.sin(yaw) * d); }
        else { const e = (tr.trail || [])[i]; if (!e || !posAt) p = new THREE.Vector3(0, -50, 0); else { const c = posAt(e[1], e[0]); p = new THREE.Vector3(c[0] + (e[2] || 0), 0.02, c[1] + (e[3] || 0)); } }
        this.tiles[i].position.copy(p); this.tiles[i].rotation.set(-Math.PI / 2, 0, yaw); this.tiles[i].scale.setScalar(tr.tileScale ?? 0.72); this.pos.push(p);
      }
      for (const row of this.beams) for (const m of row) m.visible = false;
      this.veil.visible = false;
      return;
    }
    const n = TOKENS.length, R = tr.radius ?? 5.5, span = tr.span ?? 1.25;
    this.group.position.set(...(tr.anchor || [0, 2.8, -3.5])); this.group.rotation.set(0, tr.yaw || 0, 0);
    this.pos = [];
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * span;
      const p = new THREE.Vector3(Math.sin(a) * R, Math.sin(i * 1.7) * 0.12, -Math.cos(a) * R + R);
      this.tiles[i].position.copy(p); this.tiles[i].rotation.set(0, -a, 0); this.pos.push(p);
    }
    // candidate next tokens float above the last context tile
    for (let k = 0; k < 3; k++) { const t = this.tiles[n + k]; t.position.copy(this.pos[n - 1]).add(new THREE.Vector3(0, 0.62 + k * 0.52, 0)); t.rotation.copy(this.tiles[n - 1].rotation); }
    // beams: arcs from tile i to tile j over the top
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const a = this.pos[i].clone().add(new THREE.Vector3(0, 0.24, 0)), b = this.pos[j].clone().add(new THREE.Vector3(0, 0.24, 0));
      const mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, 0.35 + 0.18 * Math.abs(i - j), 0.15));
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const m = this.beams[i][j]; m.geometry.dispose();
      m.geometry = i === j ? new THREE.TorusGeometry(0.16, 0.012, 6, 24) : new THREE.TubeGeometry(curve, 28, 0.016, 6, false);
      if (i === j) { m.position.copy(a).add(new THREE.Vector3(0, 0.18, 0)); m.rotation.set(0, 0, 0); } else m.position.set(0, 0, 0);
    }
    this.veil.position.copy(this.pos[n - 1].clone().lerp(this.pos[Math.floor(n / 2)], 0.4)).add(new THREE.Vector3(0, 0, 0.12));
  }
  update(t, track, camera, posAt) {
    const tr = (track || []).find((x) => t >= x.t0 && t < x.t1);
    this.group.visible = !!tr;
    if (!tr) return;
    this._layout(tr, posAt);
    if (this.flat) { // floor tiles: row (lit = highlighted) or trail (each tile pops up when its word is reached)
      const fade = Math.min(clamp((t - tr.t0) / 0.4), clamp((tr.t1 - t) / 0.4)), n = TOKENS.length, lit = tr.lit || [];
      for (let i = 0; i < this.tiles.length; i++) {
        const m = this.tiles[i]; let a = 0, s = tr.tileScale ?? 0.72;
        if (i < n && tr.mode === 'row') { const on = lit.includes(i) && t > (tr.litAt ?? tr.t0); a = on ? 1 : 0.55; s *= on ? 1.12 + 0.03 * Math.sin(t * 5) : 1; }
        if (i < n && tr.mode === 'trail') { const e = (tr.trail || [])[i]; const u = e ? clamp((t - e[0] + 0.05) / 0.3) : 0; a = ease(u); s *= 0.6 + 0.4 * ease(u) + 0.12 * Math.sin(Math.PI * clamp(u * 1.0)); }
        m.material.opacity = a * fade; m.visible = a * fade > 0.01; m.scale.setScalar(s);
      }
      return;
    }
    const n = TOKENS.length, u = clamp((t - tr.t0) / (tr.t1 - tr.t0));
    const fade = Math.min(clamp((t - tr.t0) / 0.5), clamp((tr.t1 - t) / 0.4));
    const mode = tr.mode || 'all', q = tr.query ?? 4;
    // tiles
    for (let i = 0; i < this.tiles.length; i++) {
      let a = i < n ? 1 : 0;
      if (mode === 'split') a = ease((u * 1.25) * (n + 1) - i);
      if (mode === 'gen') a = i < n ? (i < 3 ? 1 : ease(u * 1.3 * (n - 3 + 1) - (i - 3))) : (i < n + 3 ? ease((u - 0.55) * 4) * (1 - ease((u - 0.9) * 10)) : 0);
      if (mode === 'mask') a = i <= q ? 1 : 0.18;
      const m = this.tiles[i]; m.visible = a * fade > 0.01; m.material.opacity = a * fade;
      const bob = Math.sin(t * 1.3 + i * 0.9) * 0.04; m.position.y = (this.pos[Math.min(i, n - 1)].y + (i >= n ? 0.62 + (i - n) * 0.52 : 0)) + bob;
      const hi = (mode === 'beams' || mode === 'all' || mode === 'mask' || mode === 'heads') && i === q;
      m.scale.setScalar(hi ? 1.12 + 0.04 * Math.sin(t * 5) : 1);
    }
    // beams
    const cyc = tr.cycle ? Math.floor(u * n * 0.999) : null; // optionally sweep the query over all tokens
    const qq = cyc ?? q;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const m = this.beams[i][j]; let w = 0, col = '#ffffff';
      if (mode === 'beams' && i === qq) { w = this.H[1].A[i][j]; col = '#8fe9ff'; }
      if (mode === 'all') { w = this.H[1].A[i][j] * (i === qq ? 1 : 0.35); col = i === qq ? '#8fe9ff' : '#b9a8ff'; }
      if (mode === 'heads' && i === qq) { const w1 = this.H.c.A[i][j], w2 = this.H[2].A[i][j]; w = Math.max(w1, w2); col = w1 >= w2 ? '#5fe3ff' : '#ff5fa2'; }
      if (mode === 'mask' && i === qq) { w = j <= qq ? this.H.c.A[i][j] : 0; col = '#8fe9ff'; }
      const grow = ease((u - 0.08) * 3);
      w *= grow * fade;
      m.visible = w > 0.015;
      if (m.visible) { m.material.color.set(col).multiplyScalar(0.35 + 2.2 * w); m.material.opacity = Math.min(1, 0.25 + w * 1.6); const sc = 0.6 + 1.6 * Math.sqrt(w); if (i !== j) m.scale.set(1, 1, 1); m.material.needsUpdate = false; m.userData.w = sc; }
    }
    this.veil.visible = mode === 'mask'; this.veil.material.opacity = 0.0;
  }
}
