// Song #2 (Attention) sets (v2): each concept gets a place that exists only in this song, so the MV no
// longer reuses the Backpropagation classroom / lab / garden / candy room / white studio.
//   library : the word library (verse): curved bookshelves, open books shedding letters that rise (text
//             becomes tokens), reading lamps, pendant lights, a rolling ladder
//   theatre : the attention theatre ("pay attention"): seven spotlights, one per token; each beam's
//             brightness is the REAL attention weight of the current query (attn.js), the query sweeps
//   prism   : the prism room (multi-head): one white beam enters a crystal prism and leaves as four coloured
//             beams (= four heads looking at different tokens), mirror panels, small floating prisms
//   layers  : the transformer tower (rap): stacked glass layers above and below the stage (attention ·
//             add & norm · FFN), four residual-stream light pipes carrying sparks upward through every layer
//   dawn    : the lantern lake at dawn (bridge): a wooden deck on still water, paper lanterns rising, five big
//             candidate-word lanterns whose glow is the next-token probability (P(tired) = 0.60 brightest)
//   iris    : the iris stage (choruses): a giant eye/iris backdrop whose blades turn and whose pupil pulses
//             on the beat ("look closer"), neon steps, token light columns
// Everything stays out of the central dance area (|x| < 2.2, -1.2 < z < 2.5 in anchor space).
import * as THREE from 'three';
import { TOKENS, attention, NEXT, nextProbs } from './attn.js';
import { canvasTex, box, cyl, std, glow, steps, pillar, bookStack, V, TAU } from './props.js';

const BOOK_COLS = ['#a8324a', '#2f5d8a', '#c9902f', '#3f7f5f', '#6b4fa0', '#b8603a', '#2d3550', '#e0c9a0'];

function wordCard(text, w = 0.9, h = 0.38, accent = '#ffcf6e', sub = null) {
  const tex = canvasTex(512, 220, (g, W, H) => {
    g.fillStyle = 'rgba(24,16,30,0.88)'; g.beginPath(); g.roundRect(6, 6, W - 12, H - 12, 34); g.fill();
    g.strokeStyle = accent; g.lineWidth = 7; g.shadowColor = accent; g.shadowBlur = 16; g.stroke();
    g.shadowBlur = 8; g.shadowColor = 'rgba(255,255,255,0.5)'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 ${sub ? 86 : 100}px Pretendard, sans-serif`; g.fillText(text, W / 2, sub ? 88 : 112);
    if (sub) { g.font = '700 54px Pretendard, sans-serif'; g.fillStyle = accent; g.fillText(sub, W / 2, 170); }
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
}
// soft additive light shaft (spotlight cone / beam) with brightness uniform
function shaftMat(color) {
  return new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) }, amt: { value: 1 } },
    vertexShader: 'varying vec2 vUv; varying float vF; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vec3 n = normalize(normalMatrix * normal); vF = abs(dot(n, normalize(-mv.xyz + vec3(1e-5)))); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 color; uniform float amt; varying vec2 vUv; varying float vF; void main(){ float f = clamp(vF, 0.001, 1.0); float a = clamp(amt * f * f * (0.18 + 0.82 * (1.0 - vUv.y)) * smoothstep(0.0, 0.08, vUv.y), 0.0, 4.0); gl_FragColor = vec4(color * a, 1.0); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
}
const radial = canvasTex(256, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
function pool(r, color) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshBasicMaterial({ map: radial, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; return m;
}
function beam(from, to, r, color) { // straight cylinder from -> to
  const a = V(...from), b = V(...to), d = b.clone().sub(a), len = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12, 1, true), shaftMat(color));
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  return m;
}
function floorDisc(r, color, o = {}) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 64), std(color, o)); m.rotation.x = -Math.PI / 2; m.position.y = 0.004; return m; }

export function buildAttnSets(P, r) {
  // ---------------- library (verse) ----------------
  {
    const g = (P.sets.library = new THREE.Group());
    g.add(floorDisc(10, '#a77a52', { roughness: 0.55 }));
    const rug = floorDisc(2.6, '#7a2f45', { roughness: 0.95 }); rug.position.y = 0.008; g.add(rug);
    const rim = new THREE.Mesh(new THREE.RingGeometry(2.45, 2.55, 64), std('#d9b25a', { roughness: 0.6 })); rim.rotation.x = -Math.PI / 2; rim.position.y = 0.011; g.add(rim);
    // curved wall of tall bookshelves behind (instanced books)
    const WOODL = std('#5a3622', { roughness: 0.6 });
    const nUnits = 11, R = 6.6, books = [];
    for (let u = 0; u < nUnits; u++) {
      const a = -Math.PI * 0.86 + (u / (nUnits - 1)) * Math.PI * 0.72;
      const unit = new THREE.Group(); unit.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); unit.rotation.y = -a - Math.PI / 2;
      unit.add(box(1.5, 4.6, 0.4, WOODL, 0, 2.3, -0.1));
      for (let s = 0; s < 6; s++) {
        unit.add(box(1.5, 0.05, 0.42, WOODL, 0, 0.25 + s * 0.74, 0.02));
        let x = -0.66;
        while (x < 0.62 && s < 5) { const w = 0.07 + r() * 0.06, h = 0.42 + r() * 0.22; books.push([unit, x + w / 2, 0.28 + s * 0.74 + h / 2, 0.06, w, h, BOOK_COLS[Math.floor(r() * BOOK_COLS.length)], (r() < 0.12 ? (r() - 0.5) * 0.35 : 0)]); x += w + 0.008; }
      }
      g.add(unit);
    }
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std('#ffffff', { roughness: 0.7 }), books.length);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
    g.updateMatrixWorld(true);
    books.forEach(([unit, x, y, z, w, h, c, tilt], i) => {
      unit.updateMatrixWorld(true);
      const p = V(x, y, z).applyMatrix4(unit.matrixWorld); e.set(0, unit.rotation.y, tilt); q.setFromEuler(e);
      mtx.compose(p, q, V(w, h, 0.3)); inst.setMatrixAt(i, mtx); inst.setColorAt(i, col.set(c));
    });
    inst.userData.bloom = true; g.add(inst);
    // rolling ladder against the shelves, reading tables with green lamps
    const lad = new THREE.Group(); for (const sx of [-0.25, 0.25]) lad.add(box(0.05, 4.2, 0.05, std('#8a5a36'), sx, 2.1, 0)); for (let i = 0; i < 10; i++) lad.add(box(0.5, 0.04, 0.05, std('#8a5a36'), 0, 0.3 + i * 0.4, 0));
    lad.position.set(-3.6, 0, -4.9); lad.rotation.set(-0.2, 0.55, 0); g.add(lad);
    for (const [x, z, ry] of [[-4.0, -1.6, 0.6], [4.1, -1.9, -0.6]]) {
      const tb = new THREE.Group(); tb.add(box(1.3, 0.06, 0.7, std('#6b4226'), 0, 0.76, 0)); for (const [lx, lz] of [[-0.58, -0.28], [0.58, -0.28], [-0.58, 0.28], [0.58, 0.28]]) tb.add(box(0.06, 0.76, 0.06, std('#4a2c18'), lx, 0.38, lz));
      tb.add(cyl(0.02, 0.02, 0.36, std('#c9a24a', { metalness: 0.8, roughness: 0.3 }), 0.35, 0.97, 0));
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.2, 0.14, 20, 1, true), std('#1f6b4a', { side: THREE.DoubleSide, emissive: '#0f3a28', emissiveIntensity: 0.4 })); shade.position.set(0.35, 1.18, 0); tb.add(shade);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), glow('#ffd79a', 2.2)); bulb.position.set(0.35, 1.12, 0); tb.add(bulb);
      const bs = bookStack(r, 4); bs.position.set(-0.3, 0.79, 0.05); tb.add(bs);
      tb.position.set(x, 0, z); tb.rotation.y = ry; g.add(tb);
    }
    // warm pendant lights
    for (const [x, z] of [[-2.8, -2.6], [0, -3.4], [2.8, -2.6]]) { const pd = new THREE.Group(); pd.add(box(0.01, 2.2, 0.01, std('#222'), 0, 1.1, 0)); const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 10), glow('#ffcf8a', 2.0)); pd.add(b); pd.position.set(x, 4.4, z); g.add(pd); }
    // open books floating high, shedding letters that rise (text -> tokens)
    const PAGE = std('#fbf6e8', { roughness: 0.9, side: THREE.DoubleSide });
    const letters = 'Thecatsatbecauseitwastired'.split('');
    const openBooks = [[-3.0, 3.3, -2.4], [3.2, 3.6, -2.2], [-1.4, 4.4, -4.2], [1.8, 4.6, -4.4]];
    openBooks.forEach((p, k) => {
      const bk = new THREE.Group();
      for (const s of [-1, 1]) { const cov = box(0.5, 0.025, 0.7, std(BOOK_COLS[(k * 3) % 8]), s * 0.24, 0, 0); cov.rotation.z = s * 0.25; bk.add(cov); const pg = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.62), PAGE); pg.rotation.set(-Math.PI / 2, 0, -s * 0.22); pg.position.set(s * 0.22, 0.035, 0); bk.add(pg); }
      g.add(bk); P._float(bk, V(...p), 0.1, 0.45, k * 1.7, 0.05);
      for (let i = 0; i < 6; i++) {
        const ch = letters[(k * 6 + i) % letters.length];
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#ffe9b0'; c.shadowColor = '#ffb347'; c.shadowBlur = 18; c.font = '800 96px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, w / 2, h / 2 + 4); }), transparent: true, depthWrite: false, toneMapped: false }));
        sp.scale.setScalar(0.32); g.add(sp); P.small.push(sp);
        const ph = (i / 6 + k * 0.13) % 1, base = V(...p);
        P.anim.push((t) => { const u = (t * 0.16 + ph) % 1; sp.position.set(base.x + Math.sin(u * 7 + i) * 0.35, base.y + 0.1 + u * 2.6, base.z + Math.cos(u * 5 + i) * 0.25); sp.material.opacity = Math.sin(u * Math.PI) * 0.95; });
      }
    });
  }

  // ---------------- theatre ("pay attention"): one spotlight per token ----------------
  {
    const g = (P.sets.theatre = new THREE.Group());
    g.add(floorDisc(40, '#160b0f', { roughness: 0.55, metalness: 0.1 }));
    // velvet curtain backdrop (folded) with a gold valance and bulb-frame sides
    const cg = new THREE.PlaneGeometry(18, 9, 160, 1); const pa = cg.attributes.position;
    for (let i = 0; i < pa.count; i++) pa.setZ(i, Math.sin(pa.getX(i) * 3.1) * 0.22);
    cg.computeVertexNormals();
    const cur = new THREE.Mesh(cg, std('#8a1430', { roughness: 0.7, side: THREE.DoubleSide })); cur.position.set(0, 4.5, -6.2); g.add(cur);
    g.add(box(18.4, 0.7, 0.3, std('#c9962f', { metalness: 0.7, roughness: 0.3 }), 0, 8.7, -5.9));
    for (const sx of [-1, 1]) for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), glow('#ffe2a0', 2.2)); b.position.set(sx * 5.4, 0.5 + i * 0.6, -5.7); g.add(b); }
    // seven spotlights on seven token marks (arc behind the performers)
    const n = TOKENS.length; P.spots = [];
    for (let j = 0; j < n; j++) {
      const a = (j / (n - 1) - 0.5) * 1.5, x = Math.sin(a) * 4.6, z = -2.6 - Math.cos(a) * 1.4 + 1.4;
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.62, 6.0, 32, 1, true), shaftMat('#fff1d0')); cone.position.set(x, 3.0, z); g.add(cone);
      const lamp = cyl(0.14, 0.18, 0.3, std('#1b1b22', { metalness: 0.7, roughness: 0.3 }), x, 6.1, z); g.add(lamp);
      const pl = pool(0.75, '#ffe7b8'); pl.position.set(x, 0.012, z); g.add(pl);
      const mark = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.55, 48), glow('#ffcf6e', 1.1)); mark.rotation.x = -Math.PI / 2; mark.position.set(x, 0.014, z); g.add(mark);
      const card = wordCard(TOKENS[j], 0.86, 0.36, '#ffcf6e'); card.position.set(x, 2.35, z + 0.8); card.rotation.y = -a * 0.6; g.add(card);
      P.spots.push({ cone, pl, card, mark });
    }
    P.spotA = attention().A;
  }

  // ---------------- prism room (multi-head) ----------------
  {
    const g = (P.sets.prism = new THREE.Group());
    g.add(floorDisc(11, '#120f22', { roughness: 0.2, metalness: 0.6 }));
    const PZ = V(0.3, 4.0, -5.0);
    const prism = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 2.4, 3, 1), new THREE.MeshStandardMaterial({ color: '#dff4ff', transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.1, emissive: '#6a7cff', emissiveIntensity: 0.25 }));
    prism.rotation.set(Math.PI / 2, 0, 0.3); prism.position.copy(PZ); g.add(prism);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(prism.geometry), new THREE.LineBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(2), toneMapped: false })); edges.rotation.copy(prism.rotation); edges.position.copy(PZ); g.add(edges);
    P.anim.push((t) => { const s = 0.06 * Math.sin(t * 0.7); prism.rotation.z = 0.3 + s; edges.rotation.z = 0.3 + s; });
    g.add(beam([-10, 6.5, -7.5], PZ.toArray(), 0.12, '#ffffff'));
    P.headBeams = [];
    const HC = ['#5fe3ff', '#ff5fa2', '#ffc864', '#8dff8a'];
    [[-3.6, -2.6], [-1.2, -3.6], [1.6, -3.4], [3.8, -2.2]].forEach(([x, z], k) => {
      const b = beam(PZ.toArray(), [x, 0.05, z], 0.07, HC[k]); g.add(b);
      const pl = pool(0.7, HC[k]); pl.position.set(x, 0.013, z); g.add(pl);
      const lab = wordCard(`head ${k + 1}`, 0.7, 0.3, HC[k]); lab.position.set(x, 0.75, z - 0.25); g.add(lab);
      P.headBeams.push([b, pl, k]);
    });
    // mirror panels (glassy, framed in the head colours)
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.84 + (i / 5) * Math.PI * 0.68, d = 7.2;
      const mp = new THREE.Group();
      mp.add(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 4.2), new THREE.MeshStandardMaterial({ color: '#c9d6ff', roughness: 0.05, metalness: 0.9, transparent: true, opacity: 0.55 })));
      for (const [w, h, x, y] of [[1.66, 0.04, 0, 2.12], [1.66, 0.04, 0, -2.12], [0.04, 4.28, 0.82, 0], [0.04, 4.28, -0.82, 0]]) mp.add(box(w, h, 0.03, glow(HC[i % 4], 1.4), x, y, 0.01));
      mp.position.set(Math.cos(a) * d, 2.3, Math.sin(a) * d); mp.rotation.y = -a - Math.PI / 2; g.add(mp);
    }
    for (let i = 0; i < 8; i++) { // small floating prisms
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.36, 3), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, roughness: 0.05, emissive: HC[i % 4], emissiveIntensity: 0.6 }));
      const a = Math.PI * (1.1 + i * 0.1), d = 3.6 + r() * 2.0;
      P._float(sp, V(Math.cos(a) * d, 2.6 + r() * 1.6, Math.sin(a) * d * 0.8 - 0.5), 0.15, 0.5 + r() * 0.3, r() * TAU, 0.9); g.add(sp);
    }
  }

  // ---------------- transformer tower (rap) ----------------
  {
    const g = (P.sets.layers = new THREE.Group());
    const glass = (rr, col, op) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, 0.06, 64), new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity: op, roughness: 0.6, metalness: 0.0, depthWrite: false })); return m; };
    const stage = glass(3.4, '#9fdcff', 0.32); stage.position.y = -0.03; g.add(stage);
    const ring0 = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.035, 8, 96), glow('#5fe3ff', 1.8)); ring0.rotation.x = Math.PI / 2; g.add(ring0);
    const SUB = [['ATTENTION', '#5fe3ff'], ['ADD & NORM', '#ffffff'], ['FFN', '#ffc864'], ['ADD & NORM', '#ffffff']];
    P.layerRings = [];
    for (const y of [-11, -5.5, 5.5, 11]) {
      const L = new THREE.Group(); L.position.y = y;
      if (y < 0) { const d = glass(4.6, '#7f9cff', 0.18); L.add(d); }
      const rg = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.04, 8, 120), glow(y < 0 ? '#9b85ff' : '#5fe3ff', 1.6)); rg.rotation.x = Math.PI / 2; L.add(rg);
      if (y > 0) SUB.forEach(([txt, c], k) => { const a = Math.PI * (1.15 + k * 0.23); const cd = wordCard(txt, 1.4, 0.36, c); cd.position.set(Math.cos(a) * 4.6, 0.45, Math.sin(a) * 4.6); cd.rotation.y = -a - Math.PI / 2; L.add(cd); });
      g.add(L); P.layerRings.push(rg);
    }
    // residual stream: four vertical light pipes through every layer, sparks flowing upward
    const sparkG = new THREE.SphereGeometry(0.07, 10, 8);
    for (let k = 0; k < 4; k++) {
      const a = Math.PI * (1.12 + k * 0.25), x = Math.cos(a) * 5.4, z = Math.sin(a) * 5.4;
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 30, 12, 1, true), shaftMat('#ff7ab8')); pipe.position.set(x, 0, z); g.add(pipe);
      for (let i = 0; i < 7; i++) { const s = new THREE.Mesh(sparkG, glow('#ffd1ec', 2.4)); g.add(s); const ph = i / 7 + k * 0.11; P.anim.push((t) => { const u = (t * 0.12 + ph) % 1; s.position.set(x, -14 + u * 28, z); }); }
    }
  }

  // ---------------- lantern lake at dawn (bridge) ----------------
  {
    const g = (P.sets.dawn = new THREE.Group());
    const water = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float time; varying vec3 vW;
        void main(){ float d = length(vW.xz); float far = smoothstep(4.0, 60.0, d);
          vec3 nearC = vec3(0.025, 0.02, 0.06), farC = vec3(0.55, 0.28, 0.26);
          vec3 c = mix(nearC, farC, pow(far, 0.8));
          float rip = sin(vW.x * 1.7 + time * 0.9) * sin(vW.z * 2.3 - time * 0.7) + 0.6 * sin((vW.x + vW.z) * 3.1 + time * 1.3);
          float sp = smoothstep(1.35, 1.6, rip) * (0.25 + 0.75 * far);
          c += vec3(1.0, 0.62, 0.35) * sp * 0.35;
          gl_FragColor = vec4(c, 1.0); }`,
      toneMapped: true,
    }));
    water.rotation.x = -Math.PI / 2; water.position.y = -0.18; water.userData.grass = true; g.add(water); P.water = water;
    const deck = cyl(3.5, 3.5, 0.2, std('#9b6b44', { roughness: 0.8 }), 0, -0.1, 0, 64); g.add(deck);
    for (let i = -6; i <= 6; i++) { const l = box(7.0 * Math.sqrt(Math.max(0, 1 - (i / 7) ** 2)), 0.004, 0.02, std('#6e4a2e'), 0, 0.002, i * 0.5); g.add(l); }
    const edge = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.05, 8, 96), std('#6e4a2e')); edge.rotation.x = Math.PI / 2; g.add(edge);
    for (let i = 0; i < 6; i++) { const a = Math.PI * (0.15 + i * 0.14) + (i > 2 ? Math.PI * 0.3 : 0); const lt = smallLantern(); lt.position.set(Math.cos(a) * 3.2, 0.12, Math.sin(a) * 3.2); g.add(lt); }
    // sun on the horizon
    const sun = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.MeshBasicMaterial({ map: radial, color: new THREE.Color('#ffd2a0').multiplyScalar(1.4), transparent: true, depthWrite: false, toneMapped: false })); sun.position.set(6, 3, -70); g.add(sun);
    // rising lanterns (deterministic loop)
    for (let i = 0; i < 46; i++) {
      const lt = smallLantern(0.9 + r() * 0.8); g.add(lt); P.small.push(lt);
      const a = -Math.PI * 0.95 + r() * Math.PI * 0.9, d = 6 + r() * 26, ph = r(), sp = 0.012 + r() * 0.01, x = Math.cos(a) * d, z = Math.sin(a) * d - 2;
      P.anim.push((t) => { const u = (t * sp + ph) % 1; lt.position.set(x + Math.sin(t * 0.3 + ph * 9) * 0.4, -0.1 + u * 16, z); lt.visible = u > 0.01; });
    }
    // candidate next words: glow = P(next | context)
    const probs = nextProbs();
    P.cands = [];
    const spots = [[0.4, 2.5, -2.0], [-0.9, 2.15, -2.7], [1.6, 2.0, -2.5], [-2.2, 2.8, -3.3], [2.7, 2.9, -3.4]];
    NEXT.cands.forEach((w, k) => {
      const big = new THREE.Group(); const L = smallLantern(2.2, probs[k]); big.add(L);
      const cd = wordCard(w, 0.8, 0.4, '#ffcf6e', probs[k].toFixed(2)); cd.position.set(0, -0.62, 0.05); big.add(cd);
      const halo = new THREE.Mesh(new THREE.CircleGeometry(0.9, 32), new THREE.MeshBasicMaterial({ map: radial, color: new THREE.Color('#ffb060').multiplyScalar(0.4 + 1.6 * probs[k]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); halo.position.z = -0.05; big.add(halo);
      g.add(big); P._float(big, V(...spots[k]), 0.08, 0.6, k * 1.3, 0.0); P.cands.push({ big, p: probs[k], halo });
    });
  }

  // ---------------- iris stage (choruses) ----------------
  {
    const g = (P.sets.iris = new THREE.Group());
    const s = steps('#15122a', '#ff4f9a', 3, 9, 1.0, 0.24); s.position.set(0, 0, -3.2); g.add(s);
    const iris = new THREE.Group(); iris.position.set(0, 5.2, -9.5);
    iris.add(new THREE.Mesh(new THREE.TorusGeometry(5.0, 0.09, 10, 128), glow('#ff4f9a', 1.8)));
    iris.add(new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.03, 8, 128), glow('#ffc864', 1.4)));
    const blades = new THREE.Group(); iris.add(blades);
    for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; const b = box(0.08, 2.1, 0.05, glow(i % 2 ? '#5fe3ff' : '#8f7bff', 1.5), 0, 0, 0); b.position.set(Math.cos(a) * 3.15, Math.sin(a) * 3.15, 0); b.rotation.z = a - Math.PI / 2 + 0.5; blades.add(b); }
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(1.6, 64), new THREE.MeshBasicMaterial({ map: radial, color: new THREE.Color('#ffd27a').multiplyScalar(1.3), transparent: true, depthWrite: false, toneMapped: false })); pupil.position.z = 0.02; iris.add(pupil);
    const core = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.08, 64), glow('#ffffff', 1.6)); core.position.z = 0.03; iris.add(core);
    g.add(iris); P.iris = { blades, pupil, core };
    P.irisPillars = [];
    for (const [x, z, c, w] of [[-6.0, 0.4, '#ff4f9a', 'cat'], [6.0, 0.4, '#5fe3ff', 'it'], [-6.6, -4.6, '#5fe3ff', 'Q'], [6.6, -4.6, '#ff4f9a', 'K']]) {
      const p = pillar(c, 6); p.position.set(x, 0, z); g.add(p); P.irisPillars.push(p);
      const cd = wordCard(w, 0.8, 0.36, c); cd.position.set(x, 6.7, z); g.add(cd);
    }
  }
}

function smallLantern(s = 1, p = 0.5) { // rounded paper lantern: glowing body, dark rims, soft halo
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.12 * s, 18, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff8a3a').multiplyScalar(0.9 + 1.1 * p), toneMapped: false }));
  body.scale.set(1, 1.25, 1); g.add(body);
  for (const y of [0.145, -0.145]) { const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.065 * s, 0.065 * s, 0.025 * s, 14), std('#5a1e12')); rim.position.y = y * s; g.add(rim); }
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: radial, color: new THREE.Color('#ff9a4a').multiplyScalar(0.35 + 0.9 * p), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  halo.scale.setScalar(0.75 * s); g.add(halo);
  return g;
}

// per-frame updates for the Attention sets; o: {bp, t, q}
export function updateAttnSets(P, name, t, o = {}) {
  const bp = o.bp || 0;
  if (name === 'theatre' && P.spots) {
    const n = P.spots.length, q = o.spotQ ?? Math.floor(t / 2.137) % n; // query sweeps every 4 beats unless fixed
    const row = P.spotA[q];
    P.spots.forEach((s, j) => {
      const w = row[j], isQ = j === q;
      s.cone.material.uniforms.amt.value = 0.04 + 0.5 * Math.sqrt(w);
      s.cone.material.uniforms.color.value.set(isQ ? '#8fe9ff' : '#fff1d0');
      s.pl.material.opacity = 0.1 + 0.6 * Math.sqrt(w); s.pl.material.color.set(isQ ? '#8fe9ff' : '#ffe7b8');
      s.card.scale.setScalar(isQ ? 1.15 : 0.92 + 0.3 * w);
      s.mark.material.color.set(isQ ? '#8fe9ff' : '#ffcf6e').multiplyScalar(isQ ? 1.8 : 0.6 + 1.4 * w);
    });
  }
  if (name === 'prism' && P.headBeams) P.headBeams.forEach(([b, pl, k]) => { const a = 0.75 + 0.25 * Math.sin(t * 2.4 + k * 1.6) + 0.3 * bp; b.material.uniforms.amt.value = a; pl.material.opacity = 0.5 * a; });
  if (name === 'layers' && P.layerRings) P.layerRings.forEach((rg, i) => rg.scale.setScalar(1 + 0.012 * bp * (i % 2 ? 1 : -1)));
  if (name === 'dawn' && P.water) {
    P.water.material.uniforms.time.value = t;
    const pick = o.pick || 0;
    P.cands.forEach((c, k) => { c.halo.scale.setScalar(1 + (k === 0 ? 0.6 * pick : -0.3 * pick)); c.big.children[1].material.opacity = k === 0 ? 1 : 1 - 0.55 * pick; c.big.children[0].scale.setScalar(k === 0 ? 1 + 0.15 * pick : 1); });
  }
  if (name === 'iris' && P.iris) {
    P.iris.blades.rotation.z = t * 0.12;
    const s = 1 + 0.1 * bp; P.iris.pupil.scale.setScalar(s); P.iris.core.scale.setScalar(0.95 + 0.12 * bp);
    for (const p of P.irisPillars) p.userData.bands.forEach((b, i) => b.scale.setScalar(1 + 0.25 * bp * ((i + Math.floor(t * 2)) % 2)));
  }
}
