// Browser side of the studio: draws any frame of a compiled episode, and audits its layout without drawing pixels to disk.
import { Pen, FACES, W, H, hash } from './core.js'; import { FORMATS } from '../formats/index.js';
const S = {};
async function init(ep, scale, ws) {
  await Promise.all(FACES.map(async ([f, w, file]) => { const x = new FontFace(f, `url(/assets/fonts/${file})`, { weight: String(w) }); document.fonts.add(await x.load()); }));
  S.ep = ep; S.k = scale; const img = {};
  await Promise.all(ep.sprites.flatMap((s) => ['open', 'blink', 'talk'].map(async (st) => { const r = await fetch(`/assets/generated/studio/${s}.${st}.webp`); if (!r.ok) throw new Error(`missing character picture ${s}.${st}`); img[`${s}.${st}`] = await createImageBitmap(await r.blob()); })));
  const c = S.c = document.createElement('canvas'); c.width = W * scale; c.height = H * scale; document.body.replaceChildren(c); S.g = c.getContext('2d', { willReadFrequently: true, alpha: false }); S.pen = new Pen(S.g, scale, img);
  if (ws) { S.ws = new WebSocket(ws); S.ws.binaryType = 'arraybuffer'; await new Promise((ok, no) => { S.ws.onopen = ok; S.ws.onerror = no; }); }
}
function draw(t, rec) { S.pen.begin(t, rec); FORMATS[S.ep.spec.format].draw(S.pen, t, S.ep); }
async function frames(a, b, fps) { for (let n = a; n < b; n++) { draw(n / fps); const d = S.g.getImageData(0, 0, S.c.width, S.c.height).data; while (S.ws.bufferedAmount > 1e8) await new Promise((r) => setTimeout(r, 2)); S.ws.send(d.buffer); } }
// text records at a regular step: [t, records]
function audit(step) { const o = []; for (let t = 0; t < S.ep.duration - 1e-6; t += step) { const rec = []; draw(t, rec); o.push([Math.round(t * 1000) / 1000, rec]); } return o; }
function still(t, q = 0.92) { draw(t); return S.c.toDataURL('image/jpeg', q); }
window.STUDIO = { init, draw, frames, audit, still, S };
