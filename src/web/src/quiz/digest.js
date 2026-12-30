// Per-frame fingerprints. The board is replayed into a recording context (every canvas call and property), and the
// idols are reduced to their final bones, eyes and morphs. Two frames with equal fingerprints render the same picture,
// so scripts/quiz.mjs re-renders only the chunks whose fingerprints changed.
export class Hash {
  constructor() { this.a = 0xdeadbeef; this.b = 0x41c6ce57; }
  add(s) { for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); this.a = Math.imul(this.a ^ c, 2654435761); this.b = Math.imul(this.b ^ c, 1597334677); } }
  hex() { let { a, b } = this; a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0'); }
}
const num = (x) => (typeof x === 'number' ? (Math.round(x * 100) / 100).toString() : typeof x === 'string' ? x : JSON.stringify(x));
export function recorder(real, hash) {
  let gid = 0; const grads = new WeakMap();
  return new Proxy(real, {
    get(o, k) {
      const v = o[k]; if (typeof v !== 'function') return v;
      return (...a) => {
        if (k === 'measureText') return o.measureText(...a);
        hash.add(k + '(' + a.map(num).join() + ')');
        if (/^create.*Gradient$/.test(k)) { const g = o[k](...a), id = ++gid, add = g.addColorStop.bind(g); g.addColorStop = (p, c) => { hash.add(`g${id}:${p}:${c}`); add(p, c); }; grads.set(g, id); return g; }
        if (/^(fill|stroke|fillText|strokeText|fillRect|drawImage)$/.test(k)) return undefined; // state is logged, pixels are not needed
        return o[k](...a);
      };
    },
    set(o, k, v) { hash.add(`${String(k)}=${typeof v === 'object' ? 'g' + grads.get(v) : num(v)};`); o[k] = v; return true; },
  });
}
export function idolDigest(idol, hash) {
  for (const n of Object.keys(idol.h.humanBones)) { const b = idol.b(n); if (b) hash.add(b.quaternion.toArray().map((x) => Math.round(x * 5000)).join()); }
  hash.add(idol.b('hips').position.toArray().map((x) => Math.round(x * 5000)).join());
  for (const [k, v] of Object.entries(idol.face.last || {})) hash.add(k + Math.round(v * 500));
  for (const s of ['leftEye', 'rightEye']) hash.add(idol.h.getRawBoneNode(s).quaternion.toArray().map((x) => Math.round(x * 5000)).join());
}
