// 2D drawing kit for the CPU content studio. Everything is a pure function of time on a 1080x1920 design grid, scaled to the output size.
// Every piece of text is recorded (string, box, size, role), so the layout audit can prove sizes, margins, reading time and reveal time.
export const W = 1080, H = 1920;
export const FAMILY = { pre: 'Pretendard', han: 'BlackHan', do: 'DoHyeon', ser: 'GowunBatang', pen: 'NanumPen', mono: 'JetBrains, Pretendard', gas: 'Gasoek' };
export const FACES = [['Pretendard', 500, 'Pretendard-Medium.otf'], ['Pretendard', 600, 'Pretendard-SemiBold.otf'], ['Pretendard', 700, 'Pretendard-Bold.otf'], ['Pretendard', 800, 'Pretendard-ExtraBold.otf'], ['BlackHan', 400, 'BlackHanSans-Regular.ttf'], ['DoHyeon', 400, 'DoHyeon-Regular.ttf'], ['GowunBatang', 700, 'GowunBatang-Bold.ttf'], ['NanumPen', 400, 'NanumPenScript-Regular.ttf'], ['JetBrains', '100 800', 'JetBrainsMono-VF.ttf'], ['Gasoek', 400, 'GasoekOne-Regular.ttf']];
export const NAME = { seol: '설', bomi: '보미', haeon: '해온', yul: '율' };
export const INK = { seol: '#2F5FB3', bomi: '#D8486B', haeon: '#2E7D5B', yul: '#B3261E' };

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const out = (x) => 1 - (1 - clamp(x)) ** 3;
export const back = (x) => { x = clamp(x); const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
export const ramp = (t, a, b) => smooth((t - a) / (b - a));
export const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
export const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };

export class Pen {
  constructor(ctx, k, images) { this.g = ctx; this.k = k; this.img = images; this.rec = null; this.cache = new Map(); this.lay = new Map(); this.t = 0; }
  begin(t, rec) { this.t = t; this.rec = rec || null; this.g.setTransform(this.k, 0, 0, this.k, 0, 0); this.g.globalAlpha = 1; this.g.filter = 'none'; }
  // run f in a moved / scaled / rotated / clipped / faded group
  group({ x = 0, y = 0, s = 1, sx, sy, r = 0, a = 1, clip }, f) { const g = this.g; if (a <= 0.003) return; g.save(); g.translate(x, y); if (r) g.rotate(r); g.scale(sx ?? s, sy ?? s); g.globalAlpha *= a; if (clip) { g.beginPath(); if (typeof clip === 'function') clip(g); else if (Array.isArray(clip[0])) clip.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q)); else g.rect(...clip); g.clip(); } f(); g.restore(); }
  rect(x, y, w, h, fill, o = {}) {
    const g = this.g, path = (dx = 0, dy = 0) => { g.beginPath(); if (o.r) g.roundRect(x + dx, y + dy, w, h, o.r); else g.rect(x + dx, y + dy, w, h); };
    if (o.sh) { path(o.sh[0], o.sh[1]); g.fillStyle = o.sh[2]; g.fill(); }
    path(); if (fill) { g.fillStyle = fill; g.fill(); } if (o.st) { g.strokeStyle = o.st; g.lineWidth = o.lw || 4; g.lineJoin = o.r ? 'round' : 'miter'; g.stroke(); }
  }
  poly(P, fill, o = {}) { const g = this.g; g.beginPath(); P.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q)); if (!o.open) g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (o.st) { g.strokeStyle = o.st; g.lineWidth = o.lw || 4; g.lineJoin = o.join || 'round'; g.lineCap = o.cap || 'round'; if (o.dash) g.setLineDash(o.dash); g.stroke(); g.setLineDash([]); } }
  circle(x, y, r, fill, o = {}) { const g = this.g; g.beginPath(); g.ellipse(x, y, Math.max(0, r), Math.max(0, o.ry ?? r), o.rot || 0, o.a0 ?? 0, o.a1 ?? 7); if (o.pie) { g.lineTo(x, y); g.closePath(); } if (fill) { g.fillStyle = fill; g.fill(); } if (o.st) { g.strokeStyle = o.st; g.lineWidth = o.lw || 4; g.lineCap = 'round'; g.stroke(); } }
  line(x0, y0, x1, y1, c, lw = 4, o = {}) { this.poly([[x0, y0], [x1, y1]], null, { st: c, lw, open: true, ...o }); }
  path(d, fill, o = {}) { const g = this.g, p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (o.st) { g.strokeStyle = o.st; g.lineWidth = o.lw || 4; g.lineCap = g.lineJoin = 'round'; g.stroke(p); } }
  arrow(x0, y0, x1, y1, c, lw = 8, head = 26) { const a = Math.atan2(y1 - y0, x1 - x0), q = (d) => [x1 - head * Math.cos(a + d), y1 - head * Math.sin(a + d)]; this.line(x0, y0, x1 - head * 0.6 * Math.cos(a), y1 - head * 0.6 * Math.sin(a), c, lw); this.poly([[x1, y1], q(0.5), q(-0.5)], c); }
  // offscreen drawing cached for the whole episode
  cached(key, w, h, f) { let c = this.cache.get(key); if (!c) { c = new OffscreenCanvas(Math.ceil(w * this.k), Math.ceil(h * this.k)); const g = c.getContext('2d'); g.scale(this.k, this.k); f(g); this.cache.set(key, c); } return c; }
  // print screen: dots whose size runs from r0 (top) to r1 (bottom)
  dots(x, y, w, h, c, { gap = 18, r0 = 5, r1 = 5, side = false } = {}) {
    const k = `dots${w | 0}x${h | 0}${c}${gap}${r0}${r1}${side}`; this.g.drawImage(this.cached(k, w, h, (g) => { g.fillStyle = c; for (let j = 0, yy = 0; yy < h + gap; j++, yy += gap / 2) for (let xx = (j % 2) * (gap / 2); xx < w + gap; xx += gap) { const r = lerp(r0, r1, side ? xx / w : yy / h); if (r > 0.3) { g.beginPath(); g.arc(xx, yy, r, 0, 7); g.fill(); } } }), x, y, w, h);
  }
  font(f, w, s) { return `${f === 'pre' || f === 'mono' ? w : f === 'ser' ? 700 : 400} ${s}px ${FAMILY[f]}`; }
  // width of code text: Latin glyphs of the mono face are exactly 0.6 em, Korean comes from the text face
  cw(s, size) { const g = this.g; g.font = this.font('mono', 700, size); return g.measureText(s).width; }
  // break into lines at spaces (words stay whole; only a word longer than the line is split). **x** marks highlighted words
  layout(str, o) {
    const key = str + '|' + o.f + o.w + '|' + o.s + '|' + o.max + '|' + o.lines + '|' + (o.min || 0), hit = this.lay.get(key); if (hit) return hit; const g = this.g;
    const measure = (s, size) => { g.font = this.font(o.f, o.w, size); g.letterSpacing = '0px'; return g.measureText(s).width; };
    const at = (size) => {
      const lines = []; for (const para of str.split('\n')) {
        let line = [], width = 0, hl = false; const sp = measure(' ', size), push = () => { lines.push({ runs: line, w: width }); line = []; width = 0; };
        for (const word of para.split(' ')) {
          const runs = []; word.split('**').forEach((x, i) => { if (i) hl = !hl; if (x) runs.push({ s: x, hl }); }); let w = runs.reduce((a, r) => a + (r.w = measure(r.s, size)), 0);
          if (line.length && width + sp + w > o.max) push();
          if (w > o.max) { for (const r of runs) for (const ch of r.s) { const cw = measure(ch, size); if (width + cw > o.max) push(); const l = line[line.length - 1]; if (l && l.hl === r.hl) { l.s += ch; l.w += cw; } else line.push({ s: ch, hl: r.hl, w: cw }); width += cw; } continue; }
          if (line.length) { const l = line[line.length - 1]; if (runs[0] && l.hl === runs[0].hl) { l.s += ' ' + runs[0].s; l.w += sp + runs[0].w; line.push(...runs.slice(1)); } else { if (l.hl) { runs[0] && (runs[0].s = ' ' + runs[0].s, runs[0].w += sp); } else { l.s += ' '; l.w += sp; } line.push(...runs); } width += sp + w; } else { line.push(...runs); width = w; }
        } push();
      } return lines;
    };
    let size = o.s, lines = at(size); const min = o.min || Math.max(30, o.s * 0.72); while ((lines.length > o.lines || Math.max(...lines.map((l) => l.w)) > o.max + 1) && size > min) { size -= 1; lines = at(size); }
    // no lonely last word: tighten the width a little when the last line is much shorter
    const r = { size, lines, over: lines.length > o.lines || Math.max(...lines.map((l) => l.w)) > o.max + 1, w: Math.max(...lines.map((l) => l.w)) }; this.lay.set(key, r); return r;
  }
  balance(str, o) { let best = this.layout(str, o); if (best.lines.length < 2 || str.includes('\n')) return best; for (let m = o.max * 0.95; m > o.max * 0.45; m -= 16) { const c = this.layout(str, { ...o, max: m, s: best.size, min: best.size }); if (c.over || c.lines.length > best.lines.length) break; best = c; } return best; }
  text(str, x, y, o = {}) {
    o = { f: 'pre', w: 700, s: 46, c: '#111', a: 'left', max: 960, lines: 9, lh: 1.3, va: 'top', ...o }; str = String(str); if (!str) return { w: 0, h: 0 };
    const L = o.bal ? this.balance(str, o) : this.layout(str, o), g = this.g, lh = L.size * o.lh, h = lh * L.lines.length, y0 = o.va === 'mid' ? y - h / 2 : o.va === 'bottom' ? y - h : y, ax = o.a === 'center' ? 0.5 : o.a === 'right' ? 1 : 0;
    if (o.dry) return { ...L, h };
    g.font = this.font(o.f, o.w, L.size); g.textBaseline = 'alphabetic'; g.textAlign = 'left'; let left = o.typed === undefined ? 1e9 : Math.round(o.typed);
    const asc = o.f === 'han' || o.f === 'do' || o.f === 'gas' ? 0.86 : 0.885;
    for (const pass of o.stroke ? [0, 1] : [1]) { let n = left; L.lines.forEach((l, i) => { let xx = x - l.w * ax; const by = y0 + i * lh + (lh - L.size) / 2 + L.size * asc - L.size * 0.06; for (const r of l.runs) { const s = n >= r.s.length ? r.s : r.s.slice(0, Math.max(0, n)); n -= r.s.length; if (!s) continue; if (!pass) { g.strokeStyle = o.stroke[0]; g.lineWidth = o.stroke[1] * 2; g.lineJoin = 'round'; g.strokeText(s, xx, by); } else { if (r.hl && o.mark) { g.fillStyle = o.mark; g.fillRect(xx - 4, by - L.size * 0.34, r.w + 8, L.size * 0.42); } g.fillStyle = r.hl ? o.hl || o.c : o.c; g.fillText(s, xx, by); } xx += r.w; } }); }
    if (this.rec && g.globalAlpha > 0.35 && left > 0) { const m = g.getTransform(), k = this.k, q = (px, py) => [(m.a * px + m.c * py + m.e) / k, (m.b * px + m.d * py + m.f) / k], c = [q(x - L.w * ax, y0), q(x + L.w * (1 - ax), y0), q(x + L.w * (1 - ax), y0 + h), q(x - L.w * ax, y0 + h)], xs = c.map((v) => v[0]), ys = c.map((v) => v[1]); this.rec.push({ s: str.replaceAll('**', ''), x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), size: L.size * Math.hypot(m.a, m.b) / k, role: o.role || 'text', over: L.over, a: g.globalAlpha, f: o.f, partial: left < str.length }); }
    return { w: L.w, h, size: L.size, n: L.lines.length };
  }
  mark(role, s = '') { if (this.rec) this.rec.push({ role, s, x0: 100, y0: 400, x1: 101, y1: 401, size: 99, a: 1 }); }

  // ---------- characters ----------
  // natural blinks: about every 3 s, each member with an own rhythm; mouths flap while talking
  state(who, talk) { const h = hash(who) % 97 / 97, per = 2.7 + h * 1.1, u = (this.t + h * 5) % per; if (u < 0.12) return 'blink'; if (talk) { const a = Math.sin(this.t * 17 + h * 9) + 0.6 * Math.sin(this.t * 11.3 + h * 4); return a > 0.15 ? 'talk' : 'open'; } return 'open'; }
  sprite(key) { const i = this.img[key]; if (!i) throw new Error('sprite not loaded: ' + key); return i; }
  // x = centre, y = bottom, h = height of the whole 1440x1800 picture. since = seconds since the pose changed (small hop)
  char(who, pose, o) {
    const { x, y, h, outfit = 'academy', view = 'bust', talk = false, flip = false, since = 9, filter, rot = 0, breathe = true, still } = o, g = this.g;
    const key = `${who}/${outfit}/${pose}.${view}.${still || this.state(who, talk)}`, im = o.gray ? this.grayOf(key) : this.sprite(key), w = h * im.width / im.height;
    const hop = since < 0.32 ? Math.sin(Math.PI * clamp(since / 0.32)) : 0, br = breathe ? 0.004 * Math.sin(this.t * 1.9 + hash(who) % 7) : 0;
    g.save(); g.translate(x, y - hop * h * 0.018); if (rot) g.rotate(rot); g.scale(flip ? -1 : 1, 1 + br + hop * 0.012); if (filter) g.filter = filter; if (o.a !== undefined) g.globalAlpha *= o.a; g.imageSmoothingQuality = 'high';
    if (o.sil) { const c = this.sil(who, outfit, pose, view, o.sil, 0); g.drawImage(c, -w / 2, -h, w, h); }
    else { if (o.outline) { const c = this.sil(who, outfit, pose, view, o.outline, o.olw || 14); g.drawImage(c, -w / 2, -h, w, h); } g.drawImage(im, -w / 2, -h, w, h); }
    g.restore();
  }
  // manga ink version of a character picture, made once
  grayOf(key) { const k = 'gray' + key; let c = this.cache.get(k); if (!c) { const im = this.sprite(key); c = new OffscreenCanvas(im.width, im.height); const g = c.getContext('2d'); g.filter = 'grayscale(1) contrast(1.22) brightness(1.04)'; g.drawImage(im, 0, 0); this.cache.set(k, c); } return c; }
  // one-colour silhouette, optionally grown by n picture pixels (die-cut sticker edge)
  sil(who, outfit, pose, view, color, n) {
    const k = `sil${who}${outfit}${pose}${view}${color}${n}`; let c = this.cache.get(k); if (c) return c; const im = this.sprite(`${who}/${outfit}/${pose}.${view}.open`); c = new OffscreenCanvas(im.width, im.height); const g = c.getContext('2d');
    if (n) for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; g.drawImage(im, n * Math.cos(a), n * Math.sin(a)); } g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); this.cache.set(k, c); return c;
  }
  // square face picture (profile photo), clipped to a shape
  avatar(who, x, y, s, { bg = INK[who], pose = 'smile', outfit = 'soft', r = 0.28 } = {}) {
    const g = this.g, im = this.sprite(`${who}/${outfit}/${pose}.face.open`), k = 1.02; g.save(); g.beginPath(); g.roundRect(x, y, s, s, s * r); g.clip(); g.fillStyle = bg; g.fillRect(x, y, s, s); const w = s * k * 1.28, h = w * im.height / im.width; g.imageSmoothingQuality = 'high'; g.drawImage(im, x + s / 2 - w / 2, y + s * 0.52 - h * 0.5, w, h); g.restore();
  }
}
// O and X marks of the quiz formats
export function verdict(p, ok, x, y, r, u, c) { const e = back(u); if (u <= 0) return; p.group({ x, y, s: e }, () => { if (ok) p.circle(0, 0, r, null, { st: c, lw: r * 0.3 }); else { const d = r * 0.78; p.line(-d, -d, d, d, c, r * 0.3); p.line(d, -d, -d, d, c, r * 0.3); } }); }
