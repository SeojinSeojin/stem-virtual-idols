// Load-time colourway for a costume (songs/<id>/cast.json "recolor"). Only the listed cloth materials are touched and only in
// memory; the approved VRM files, faces, hair and eyes stay as they are.
//   { "match": "<regex on material name>", "to": "#rrggbb", "mix": 0..1, "gain": 1 }: keeps the painted folds (luminance), replaces hue
//   "flat": 0..1 (default 1): how much of the painted light/dark survives; low values hide panels painted in different greys
//   "solid": true: fill the transparent margin around the UV islands, so seams have no pinholes (not for cloth cut out by alpha)
//   "front": 1..n: this outer layer wins where it touches the cloth under it (no specks of a skirt through a jacket hem)
import * as THREE from 'three';
export function recolorOutfit(vrm, rules) {
  const done = new Map(), log = [];
  const tint = (tex, r, dark) => { if (!tex || !tex.image) return tex; const k = tex.uuid + r.match + dark; if (done.has(k)) return done.get(k);
    const im = tex.image, cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, cv.width, cv.height), q = d.data, c = new THREE.Color(r.to).convertLinearToSRGB(), m = r.mix ?? 1;
    let sum = 0, n = 0; for (let i = 0; i < q.length; i += 64) if (q[i + 3] > 128) { sum += 0.3 * q[i] + 0.59 * q[i + 1] + 0.11 * q[i + 2]; n++; } const mean = Math.max(8, sum / Math.max(1, n));
    for (let i = 0; i < q.length; i += 4) { const l = (1 + ((0.3 * q[i] + 0.59 * q[i + 1] + 0.11 * q[i + 2]) / mean - 1) * (r.flat ?? 1)) * (dark ? r.shade ?? 0.72 : 1) * (r.gain ?? 1); q[i] += (Math.min(255, l * c.r * 255) - q[i]) * m; q[i + 1] += (Math.min(255, l * c.g * 255) - q[i + 1]) * m; q[i + 2] += (Math.min(255, l * c.b * 255 + (dark ? 8 : 0)) - q[i + 2]) * m; }
    if (r.solid) for (let i = 0; i < q.length; i += 4) if (q[i + 3] < 250) { const k2 = (dark ? r.shade ?? 0.72 : 1) * 255; q[i] = c.r * k2; q[i + 1] = c.g * k2; q[i + 2] = c.b * k2; q[i + 3] = 255; }
    g.putImageData(d, 0, 0); const out = tex.clone(); out.source = new THREE.Source(cv); out.needsUpdate = true; done.set(k, out); return out; }; // base and shade maps share one image: never write in place
  vrm.scene.traverse((o) => { if (!o.isMesh) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) for (const r of rules) if (new RegExp(r.match).test(m.name) && /CLOTH/i.test(m.name)) { if (r.front) { m.polygonOffset = true; m.polygonOffsetFactor = -r.front; m.polygonOffsetUnits = -60 * r.front; } const a = m.map, b = m.shadeMultiplyTexture; m.map = tint(a, r, false); if (b) m.shadeMultiplyTexture = tint(b, r, true); if (r.outline && m.outlineColorFactor) m.outlineColorFactor.set(r.outline); log.push(m.name); } });
  return log;
}
