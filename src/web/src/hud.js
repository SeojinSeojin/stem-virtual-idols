// 2D overlay: bilingual subtitles, concept tags, title cards and science panels.
// Color language (consistent everywhere): forward/activation = cyan, gradient/backward = magenta,
// parameter update = gold, data = white.
import { lrPath, overfitData } from './nn.js';

export const FONT = "Pretendard, 'Noto Sans CJK KR', 'DejaVu Sans', sans-serif";
export const COL = { cyan: '#5fe3ff', mag: '#ff5fa2', gold: '#ffcf6e', white: '#f4f2ff', dim: 'rgba(230,225,255,0.55)', grid: 'rgba(180,170,255,0.16)', violet: '#9b85ff' };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

export function f(ctx, w, s, size) { ctx.font = `${w} ${Math.round(size * s)}px ${FONT}`; }

// ---------- Subtitles ----------
function drawRich(ctx, text, terms, x, y, color, accent) {
  // highlight occurrences of terms in accent color
  const spans = [];
  let i = 0;
  const lower = text.toLowerCase();
  while (i < text.length) {
    let hit = null;
    for (const t of terms) if (t && lower.startsWith(t.toLowerCase(), i) && (!hit || t.length > hit.length)) hit = t;
    if (hit) { spans.push([text.substr(i, hit.length), accent]); i += hit.length; }
    else {
      const last = spans[spans.length - 1];
      if (last && last[1] === color) last[0] += text[i]; else spans.push([text[i], color]);
      i++;
    }
  }
  let cx = x;
  for (const [s, c] of spans) {
    if (ctx.lineWidth > 1) ctx.strokeText(s, cx, y);
    ctx.fillStyle = c; ctx.fillText(s, cx, y); cx += ctx.measureText(s).width;
  }
  return cx - x;
}
function measureRich(ctx, text) { return ctx.measureText(text).width; }

// PV = nRT chant (owner 2026-12-15: make it catch the eye). Each letter pops
// and bursts into glints as it is sung; the line carries a gold halo, a light
// band sweeping across the glyphs and twinkles on its outline.
function chantStar(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, d = i % 2 ? r * .22 : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath(); ctx.fill();
}
function drawChant(ctx, text, hits, t, cx, baseline, size, s) {
  const slots = { 0: 0, 1: 1, 3: 2, 5: 3, 6: 4, 7: 5 };  // character -> sung word
  const chars = [...text];
  ctx.font = `800 ${size}px ${FONT}`;
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0);
  const left = cx - total / 2;
  const mid = baseline - size * .36;
  const pulse = .5 + .5 * Math.sin(t * 6.4);
  ctx.save();
  ctx.shadowOffsetY = 0;
  // Warm bloom behind the whole line.
  const halo = ctx.createRadialGradient(cx, mid, 0, cx, mid, total * .62);
  halo.addColorStop(0, `rgba(255, 196, 110, ${.16 + .05 * pulse})`);
  halo.addColorStop(1, 'rgba(255, 196, 110, 0)');
  ctx.fillStyle = halo;
  ctx.save(); ctx.translate(cx, mid); ctx.scale(1, .42); ctx.translate(-cx, -mid);
  ctx.fillRect(cx - total, mid - total, total * 2, total * 2); ctx.restore();
  let x = left;
  const centers = [];
  chars.forEach((c, i) => {
    const w = widths[i];
    centers.push(x + w / 2);
    if (c === ' ') { x += w; return; }
    const slot = slots[i];
    const hit = slot === undefined ? Infinity : hits[slot];
    const since = t - hit;
    const sung = since >= 0;
    const current = sung && (slot === 5 || t < hits[slot + 1]);
    const pop = sung ? Math.exp(-7 * since) : 0;
    const k = 1 + .32 * pop;
    ctx.save();
    ctx.translate(x + w / 2, baseline - size * .3);
    ctx.scale(k, k);
    ctx.translate(-(x + w / 2), -(baseline - size * .3));
    const color = current ? '#ffd66e' : sung ? '#fff1d2' : '#f4f2ff';
    ctx.shadowColor = current ? `rgba(255, 196, 90, ${.85 + .15 * pulse})` : `rgba(255, 214, 150, ${sung ? .6 : .35})`;
    ctx.shadowBlur = size * (current ? .30 + .10 * pulse : .16);
    ctx.fillStyle = color;
    ctx.fillText(c, x, baseline);
    ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    ctx.lineWidth = size * .04; ctx.strokeStyle = 'rgba(6,4,20,.6)';
    ctx.strokeText(c, x, baseline);
    ctx.fillText(c, x, baseline);
    ctx.restore();
    // Burst of glints flying out from the letter on its beat.
    if (sung && since < .5) {
      const u = since / .5;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 1 - u;
      ctx.fillStyle = '#fff3cf';
      for (let j = 0; j < 8; j++) {
        // Fan up and down only, so no glint crosses the neighbouring "=".
        const a = (j < 4 ? -1 : 1) * Math.PI * (.22 + .56 * (j % 4) / 3);
        const r = size * (.28 + .55 * Math.sqrt(u));
        chantStar(ctx, x + w / 2 + Math.cos(a) * r, mid + Math.sin(a) * r * .8, size * .07 * (1 - .5 * u));
      }
      ctx.restore();
    }
    x += w;
  });
  // A light band sweeps across the glyphs.
  const sweep = ((t * .7) % 1.4) - .2;
  if (sweep > -.1 && sweep < 1.1) {
    const band = ctx.createLinearGradient(left, 0, left + total, 0);
    const at = Math.min(1, Math.max(0, sweep));
    band.addColorStop(0, 'rgba(255,255,255,0)');
    band.addColorStop(Math.max(0, at - .08), 'rgba(255,255,255,0)');
    band.addColorStop(at, 'rgba(255,255,255,.8)');
    band.addColorStop(Math.min(1, at + .08), 'rgba(255,255,255,0)');
    band.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = band;
    ctx.fillText(text, left, baseline);
  }
  // Twinkles on the outline of the line, never over a glyph.
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) {
    const h = (v) => { const q = Math.sin(v * 127.1 + 311.7) * 43758.5453; return q - Math.floor(q); };
    const tw = Math.pow(Math.max(0, Math.sin(t * (2.4 + 1.5 * h(i + .3)) + 6.28 * h(i + .7))), 5);
    if (tw < .02) continue;
    const top = i % 2 === 0;
    const px = left - size * .15 + h(i) * (total + size * .3);
    const py = top ? mid - size * .72 : mid + size * .62;
    ctx.globalAlpha = tw;
    ctx.fillStyle = i % 3 ? '#fff6dc' : '#cfeeff';
    chantStar(ctx, px, py, size * (.06 + .04 * h(i + .9)) * (.6 + .4 * tw));
  }
  ctx.restore();
}

export function drawSubtitle(ctx, W, H, cue, t, place = 'bl', layout = 'landscape', lower = false) {
  if (!cue) return;
  const s = layout === 'portrait' ? W / 1080 : H / 1080;
  const fin = clamp((t - cue.start) / 0.18), fout = clamp((cue.end - t) / 0.18);
  const a = Math.min(fin, fout);
  if (a <= 0) return;
  const ko = cue.original;
  const norm = (x) => (x || '').toLowerCase().replace(/[^a-z]/g, '');
  const en = norm(cue.english) === norm(cue.original) ? '' : cue.english;
  const equation = ko === 'PV = nRT';
  const standalone = ko === 'Q = mcΔT' || ko === 'ΔU = Q − W';
  const portrait = layout === 'portrait';
  const kSize = equation ? (portrait ? 213 : 242) : standalone ? 112 : portrait ? 54 : 50;
  const eSize = portrait ? 36 : 33;
  f(ctx, 700, s, kSize); const kw = measureRich(ctx, ko);
  f(ctx, 500, s, eSize); const ew = measureRich(ctx, en);
  const bw = Math.max(kw, ew);
  const margin = (layout === 'portrait' ? 70 : 110) * s;
  let x, yK, yE;
  const bottom = layout === 'portrait' ? H - (lower ? 356 : 430) * s : H - (lower ? 43 : 92) * s; // portrait: avoid platform UI
  yE = bottom; yK = bottom - eSize * s * 1.45;
  if (place === 'tc') { yK = (layout === 'portrait' ? 330 : 120) * s; yE = yK + eSize * s * 1.45; }
  if (!en) yK = place === 'tc' ? yK : yE;
  if (equation) yK = H * (lower && cue.start > 0 ? (portrait ? .615 : .565) : .555) + kSize * s * .36;
  if (place === 'bc' || place === 'tc' || layout === 'portrait') x = (W - bw) / 2; else if (place === 'br') x = W - margin - bw; else x = margin;
  const dy = (1 - ease(fin)) * 10 * s;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textBaseline = 'alphabetic';
  // no backing box: legibility from a soft dark halo + thin outline
  ctx.shadowColor = 'rgba(4,2,16,0.85)'; ctx.shadowBlur = 16 * s; ctx.shadowOffsetY = 2 * s;
  ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(6,4,20,0.55)'; ctx.lineWidth = (equation ? 9 : 5) * s;
  const chant = equation && cue.words?.length === 6;
  const active = chant && cue.words.findLastIndex(word => t >= word.start);
  const terms = chant && active >= 0 ? ['PV=nRT'[active]] : cue.highlight_terms || [];
  f(ctx, 700, s, kSize);
  if (chant) drawChant(ctx, ko, cue.words.map((w) => w.start), t, W / 2, yK + dy, kSize * s, s);
  else drawRich(ctx, ko, terms, place === 'bc' || place === 'tc' || layout === 'portrait' ? (W - kw) / 2 : place === 'br' ? W - margin - kw : x, yK + dy, COL.white, COL.gold);
  f(ctx, 500, s, eSize);
  drawRich(ctx, en, terms, place === 'bc' || place === 'tc' || layout === 'portrait' ? (W - ew) / 2 : place === 'br' ? W - margin - ew : x, yE + dy, 'rgba(235,232,255,0.92)', COL.gold);
  ctx.restore();
}

// ---------- Concept tag (top-left), e.g. "BACKWARD PASS  역전파" ----------
export function drawTag(ctx, W, H, tag, t, layout) {
  if (!tag) return;
  const s = layout === 'portrait' ? W / 1080 : H / 1080;
  const ui = clamp((t - tag.t0) / 0.45), uo = clamp((t - (tag.t1 - 0.4)) / 0.4);
  const a = (1 - Math.pow(1 - ui, 3)) * (1 - uo * uo);
  if (a <= 0.001) return;
  const x = (layout === 'portrait' ? 70 : 96) * s + (1 - ui) * -14 * s - uo * 10 * s, y = (layout === 'portrait' ? 250 : 92) * s;
  ctx.save(); ctx.globalAlpha = a;
  if (ui < 1 || uo > 0) ctx.filter = `blur(${(((1 - ui) * 4 + uo * 5) * s).toFixed(1)}px)`;
  const col = COL[tag.color] || tag.color || COL.cyan;
  ctx.fillStyle = col; ctx.fillRect(x, y - 30 * s, 4 * s, 76 * s * ui);
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 8 * s;
  ctx.letterSpacing = `${3 * s}px`; f(ctx, 800, s, 28); ctx.fillStyle = col; ctx.fillText(tag.en, x + 20 * s, y);
  ctx.letterSpacing = '0px'; f(ctx, 600, s, 26); ctx.fillStyle = COL.white; ctx.fillText(tag.ko, x + 20 * s, y + 36 * s);
  if (tag.formula) { f(ctx, 500, s, 24); ctx.fillStyle = COL.dim; ctx.fillText(tag.formula, x + 20 * s, y + 70 * s); }
  ctx.restore();
}

// Opening title: stacked, letter-spaced; sharpens in from a soft blur, holds, then leaves with a gentle
// scale-up + blur dissolve while the scene emerges.
export function drawTitle(ctx, W, H, t, t0, t1, layout, text = { en: 'BACKPROPAGATION', ko: '역전파' }) {
  if (t < t0 || t > t1) return;
  const s = layout === 'portrait' ? W / 1080 : H / 1080;
  const inD = 1.0, outD = 1.1;
  const ui = clamp((t - t0) / inD), uo = clamp((t - (t1 - outD)) / outD);
  const eIn = 1 - Math.pow(1 - ui, 3), eOut = uo * uo;
  const a = eIn * (1 - eOut);
  if (a <= 0.001) return;
  const scale = 1.04 - 0.04 * eIn + 0.07 * eOut;
  const blur = (1 - eIn) * 10 + eOut * 14;
  const cy = layout === 'portrait' ? H * 0.42 : H * 0.44;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(W / 2, cy); ctx.scale(scale, scale); ctx.translate(-W / 2, -cy);
  if (blur > 0.3) ctx.filter = `blur(${(blur * s).toFixed(1)}px)`;
  ctx.textAlign = 'center';
  // thin light rule that draws outward
  const rw = 420 * s * eIn;
  const g = ctx.createLinearGradient(W / 2 - rw, 0, W / 2 + rw, 0);
  g.addColorStop(0, 'rgba(255,95,162,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(95,227,255,0)');
  ctx.fillStyle = g; ctx.fillRect(W / 2 - rw, cy - 96 * s, rw * 2, 2 * s);
  ctx.shadowColor = 'rgba(160,120,255,0.55)'; ctx.shadowBlur = 26 * s;
  ctx.letterSpacing = `${14 * s}px`; f(ctx, 700, s, 26); ctx.fillStyle = 'rgba(200,236,255,0.92)';
  ctx.fillText('STEM POP', W / 2 + 7 * s, cy - 118 * s);
  ctx.letterSpacing = `${6 * s}px`; f(ctx, 800, s, layout === 'portrait' ? 92 : 108); ctx.fillStyle = '#ffffff';
  ctx.fillText(text.en, W / 2 + 3 * s, cy + 6 * s);
  ctx.letterSpacing = `${18 * s}px`; f(ctx, 600, s, 40); ctx.fillStyle = 'rgba(255,214,236,0.95)'; ctx.shadowBlur = 14 * s;
  ctx.fillText(text.ko, W / 2 + 9 * s, cy + 74 * s);
  ctx.restore();
}

// ---------- Panels (draw into any ctx rectangle) ----------
export function card(ctx, x, y, w, h, s, title, sub) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,8,30,0.78)';
  ctx.strokeStyle = 'rgba(160,150,255,0.35)'; ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 22 * s); ctx.fill(); ctx.stroke();
  if (title) { f(ctx, 800, s, 34); ctx.fillStyle = COL.white; ctx.fillText(title, x + 34 * s, y + 58 * s); }
  if (sub) { f(ctx, 600, s, 24); ctx.fillStyle = COL.dim; ctx.fillText(sub, x + 34 * s, y + 92 * s); }
  ctx.restore();
}
export function arrow(ctx, x1, y1, x2, y2, col, s, w = 4) {
  const a = Math.atan2(y2 - y1, x2 - x1), hl = 16 * s;
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = w * s;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(a) * hl * 0.8, y2 - Math.sin(a) * hl * 0.8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - hl * Math.cos(a - 0.4), y2 - hl * Math.sin(a - 0.4)); ctx.lineTo(x2 - hl * Math.cos(a + 0.4), y2 - hl * Math.sin(a + 0.4)); ctx.fill();
}

// Chain rule along one path w -> h -> ŷ -> L, gradient revealed right-to-left by p (0..1).
export function panelChainRule(ctx, x, y, w, h, s, p, vals) {
  card(ctx, x, y, w, h, s, 'Chain rule   연쇄 법칙', 'one path through the network: weight w → hidden h → prediction ŷ → loss L');
  const nodes = [['w', COL.white], ['h', COL.cyan], ['ŷ', COL.gold], ['L', COL.mag]];
  const cy = y + h * 0.47, x0 = x + w * 0.14, dx = w * 0.24;
  // forward arrows
  for (let i = 0; i < 3; i++) arrow(ctx, x0 + dx * i + 46 * s, cy - 18 * s, x0 + dx * (i + 1) - 46 * s, cy - 18 * s, 'rgba(95,227,255,0.7)', s, 3);
  nodes.forEach(([n, c], i) => {
    ctx.beginPath(); ctx.arc(x0 + dx * i, cy, 40 * s, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20,16,50,1)'; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 4 * s; ctx.stroke();
    f(ctx, 800, s, 40); ctx.fillStyle = c; ctx.textAlign = 'center'; ctx.fillText(n, x0 + dx * i, cy + 14 * s); ctx.textAlign = 'left';
  });
  f(ctx, 600, s, 22); ctx.fillStyle = COL.cyan;
  ctx.fillText('forward  순전파 →', x0, cy - 66 * s);
  // backward local derivatives, appear from right to left
  const loc = [['∂h/∂w', vals?.dhdw], ['∂ŷ/∂h', vals?.dydh], ['∂L/∂ŷ', vals?.dLdy]];
  for (let k = 0; k < 3; k++) {
    const i = 2 - k; // reveal L->ŷ first
    const a = ease((p - k * 0.22) / 0.2);
    if (a <= 0) continue;
    ctx.save(); ctx.globalAlpha = a;
    arrow(ctx, x0 + dx * (i + 1) - 46 * s, cy + 30 * s, x0 + dx * i + 46 * s, cy + 30 * s, COL.mag, s, 5);
    f(ctx, 700, s, 30); ctx.fillStyle = COL.mag; ctx.textAlign = 'center';
    ctx.fillText(loc[i][0], x0 + dx * i + dx / 2, cy + 76 * s);
    if (loc[i][1] !== undefined) { f(ctx, 600, s, 24); ctx.fillStyle = COL.dim; ctx.fillText(loc[i][1].toFixed(3), x0 + dx * i + dx / 2, cy + 108 * s); }
    ctx.textAlign = 'left'; ctx.restore();
  }
  const a = ease((p - 0.68) / 0.25);
  if (a > 0) {
    ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center';
    f(ctx, 800, s, 40); ctx.fillStyle = COL.white;
    const prod = vals ? `  =  ${(vals.dLdy * vals.dydh * vals.dhdw).toFixed(4)}` : '';
    ctx.fillText(`∂L/∂w  =  ∂L/∂ŷ  ∂ŷ/∂h  ∂h/∂w${prod}`, x + w / 2, y + h - 52 * s);
    ctx.textAlign = 'left'; ctx.restore();
  }
}

// Prediction vs target on a 0..1 number line; loss = squared error.
export function panelPredTarget(ctx, x, y, w, h, s, p, v) {
  card(ctx, x, y, w, h, s, 'Prediction vs target   예측과 정답', 'squared-error loss for one training example');
  const lx = x + 80 * s, rx = x + w - 80 * s, ly = y + h * 0.56;
  ctx.strokeStyle = COL.dim; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(rx, ly); ctx.stroke();
  f(ctx, 600, s, 22); ctx.fillStyle = COL.dim; ctx.textAlign = 'center';
  for (let k = 0; k <= 10; k++) { const xx = lx + ((rx - lx) * k) / 10; ctx.fillRect(xx - 1 * s, ly - 8 * s, 2 * s, 16 * s); if (k % 5 === 0) ctx.fillText((k / 10).toFixed(1), xx, ly + 42 * s); }
  const yh = v.yhat * ease(p / 0.4), X = (q) => lx + (rx - lx) * q;
  // target
  ctx.fillStyle = COL.white; ctx.beginPath(); ctx.moveTo(X(v.y), ly - 14 * s); ctx.lineTo(X(v.y) - 14 * s, ly - 40 * s); ctx.lineTo(X(v.y) + 14 * s, ly - 40 * s); ctx.fill();
  f(ctx, 700, s, 28); ctx.fillText(`target  y = ${v.y.toFixed(2)}`, X(v.y) - 60 * s, ly - 56 * s);
  // prediction
  ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(X(yh), ly, 14 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillText(`prediction  ŷ = ${v.yhat.toFixed(2)}`, X(yh), ly - 56 * s);
  const a = ease((p - 0.45) / 0.3);
  if (a > 0) {
    ctx.save(); ctx.globalAlpha = a;
    ctx.strokeStyle = COL.mag; ctx.lineWidth = 6 * s; ctx.beginPath(); ctx.moveTo(X(v.yhat), ly + 70 * s); ctx.lineTo(X(v.y), ly + 70 * s); ctx.stroke();
    f(ctx, 800, s, 32); ctx.fillStyle = COL.mag;
    ctx.fillText(`error  ŷ − y = ${(v.yhat - v.y).toFixed(2)}`, (X(v.yhat) + X(v.y)) / 2, ly + 112 * s);
    f(ctx, 800, s, 36); ctx.fillStyle = COL.white;
    ctx.fillText(`L = (ŷ − y)²  =  ${v.loss.toFixed(3)}`, x + w / 2, y + h - 40 * s);
    ctx.restore();
  }
  ctx.textAlign = 'left';
}

// Learning rate comparison on L(w)=w², p in [0,1] => number of steps shown.
export function panelLR(ctx, x, y, w, h, s, p, focus = -1) {
  card(ctx, x, y, w, h, s, 'Learning rate η   학습률', 'gradient descent on L(w) = w²  —  each dot is one update  w ← w − η·∂L/∂w');
  const cfg = [
    { lr: 0.04, en: 'too small  η = 0.04', ko: '너무 작음 → 느림', col: COL.cyan },
    { lr: 0.3, en: 'good  η = 0.3', ko: '적당함 → 수렴', col: COL.gold },
    { lr: 1.05, en: 'too large  η = 1.05', ko: '너무 큼 → 지나침, 발산', col: COL.mag },
  ];
  const pw = (w - 100 * s) / 3, ph = h - 190 * s;
  cfg.forEach((c, i) => {
    const px = x + 40 * s + i * (pw + 10 * s), py = y + 120 * s;
    ctx.save();
    if (focus >= 0 && focus !== i) ctx.globalAlpha = 0.35;
    // axes
    const X = (wv) => px + pw / 2 + (wv / 2.2) * (pw / 2 - 16 * s), Y = (lv) => py + ph - 30 * s - (lv / 4.84) * (ph - 60 * s);
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(px + 10 * s, Y(0)); ctx.lineTo(px + pw - 10 * s, Y(0)); ctx.moveTo(X(0), py + 10 * s); ctx.lineTo(X(0), Y(0)); ctx.stroke();
    f(ctx, 600, s, 18); ctx.fillStyle = COL.dim; ctx.fillText('w', px + pw - 24 * s, Y(0) + 24 * s); ctx.fillText('L', X(0) + 8 * s, py + 26 * s);
    ctx.strokeStyle = 'rgba(200,190,255,0.6)'; ctx.lineWidth = 3 * s; ctx.beginPath();
    for (let k = 0; k <= 60; k++) { const wv = -2.2 + (4.4 * k) / 60; k ? ctx.lineTo(X(wv), Y(wv * wv)) : ctx.moveTo(X(wv), Y(wv * wv)); }
    ctx.stroke();
    const path = lrPath(c.lr, 1.6, 10);
    const n = Math.floor(clamp(p) * 10 + 1e-6);
    ctx.strokeStyle = c.col; ctx.lineWidth = 3 * s; ctx.beginPath();
    for (let k = 0; k <= n; k++) { const wv = Math.max(-2.2, Math.min(2.2, path[k])); const yy = Math.max(py, Y(path[k] * path[k])); k ? ctx.lineTo(X(wv), yy) : ctx.moveTo(X(wv), yy); }
    ctx.stroke();
    for (let k = 0; k <= n; k++) { const wv = Math.max(-2.2, Math.min(2.2, path[k])); const yy = Math.max(py, Y(path[k] * path[k])); ctx.fillStyle = c.col; ctx.beginPath(); ctx.arc(X(wv), yy, (k === n ? 9 : 5) * s, 0, 7); ctx.fill(); }
    f(ctx, 800, s, 24); ctx.fillStyle = c.col; ctx.fillText(c.en, px + 12 * s, py + ph + 8 * s);
    f(ctx, 600, s, 21); ctx.fillStyle = COL.white; ctx.fillText(c.ko, px + 12 * s, py + ph + 38 * s);
    ctx.restore();
  });
}

// Overfitting vs generalization; stage: 0 train points, 1 +overfit curve, 2 +good curve, 3 +unseen data & errors
const OF = overfitData();
export function panelOverfit(ctx, x, y, w, h, s, p) {
  card(ctx, x, y, w, h, s, 'Overfitting vs generalization   과적합과 일반화', 'polynomial fits to the same 10 training points (illustrative data)');
  const px = x + 70 * s, py = y + 120 * s, pw = w - 140 * s, ph = h - 230 * s;
  const X = (v) => px + ((v + 1.05) / 2.1) * pw, Y = (v) => py + ph / 2 - (v / 2.0) * ph;
  ctx.strokeStyle = COL.grid; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.moveTo(px, Y(0)); ctx.lineTo(px + pw, Y(0)); ctx.moveTo(X(-1.05), py); ctx.lineTo(X(-1.05), py + ph); ctx.stroke();
  f(ctx, 600, s, 18); ctx.fillStyle = COL.dim; ctx.fillText('input x', px + pw - 70 * s, Y(0) + 26 * s); ctx.fillText('output y', X(-1.05) + 8 * s, py + 18 * s);
  const curve = (fn, col, a, lw) => {
    ctx.save(); ctx.beginPath(); ctx.rect(px, py - 10 * s, pw, ph + 20 * s); ctx.clip();
    ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = lw * s; ctx.beginPath();
    for (let k = 0; k <= 300; k++) { const xv = -1.02 + (2.04 * k) / 300; k ? ctx.lineTo(X(xv), Y(fn(xv))) : ctx.moveTo(X(xv), Y(fn(xv))); }
    ctx.stroke(); ctx.restore();
  };
  const stage = p * 4;
  if (stage > 1) curve(OF.over, COL.mag, ease(stage - 1), 4);
  if (stage > 2) curve(OF.good, COL.gold, ease(stage - 2), 5);
  for (const [xv, yv] of OF.train) { ctx.fillStyle = COL.cyan; ctx.beginPath(); ctx.arc(X(xv), Y(yv), 9 * s, 0, 7); ctx.fill(); }
  if (stage > 3) {
    const a = ease(stage - 3);
    ctx.save(); ctx.globalAlpha = a;
    for (const [xv, yv] of OF.test) {
      ctx.strokeStyle = 'rgba(255,95,162,0.7)'; ctx.lineWidth = 3 * s; ctx.setLineDash([6 * s, 6 * s]);
      ctx.beginPath(); ctx.moveTo(X(xv), Y(yv)); ctx.lineTo(X(xv), Y(Math.max(-1.9, Math.min(1.9, OF.over(xv))))); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = COL.white; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.arc(X(xv), Y(yv), 10 * s, 0, 7); ctx.stroke();
    }
    ctx.restore();
  }
  // legend
  const lg = [[COL.cyan, 'training data  훈련 데이터', 0], [COL.mag, 'overfit (degree 9)  과적합', 1], [COL.gold, 'generalizes (degree 3)  일반화', 2], [COL.white, 'unseen data  처음 보는 데이터', 3]];
  let lx = x + 40 * s;
  f(ctx, 700, s, 21);
  for (const [c, t, st] of lg) {
    if (stage < st + (st ? 0.2 : 0)) continue;
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(lx + 8 * s, y + h - 52 * s, 8 * s, 0, 7); ctx.fill();
    ctx.fillText(t, lx + 24 * s, y + h - 45 * s); lx += ctx.measureText(t).width + 64 * s;
  }
}

// Illustrative train vs validation loss over epochs.
export function panelTrainVal(ctx, x, y, w, h, s, p) {
  card(ctx, x, y, w, h, s, 'Training vs validation loss   훈련/검증 손실', 'illustrative curves (not measured)');
  const px = x + 80 * s, py = y + 120 * s, pw = w - 150 * s, ph = h - 220 * s;
  const X = (e) => px + e * pw, Y = (l) => py + ph - l * ph;
  ctx.strokeStyle = COL.dim; ctx.lineWidth = 2 * s;
  arrow(ctx, px, py + ph, px + pw + 20 * s, py + ph, COL.dim, s, 2); arrow(ctx, px, py + ph, px, py - 10 * s, COL.dim, s, 2);
  f(ctx, 600, s, 20); ctx.fillStyle = COL.dim; ctx.fillText('epoch  에포크 →', px + pw - 150 * s, py + ph + 34 * s); ctx.fillText('loss', px - 60 * s, py + 10 * s);
  const tr = (e) => 0.85 * Math.exp(-4.2 * e) + 0.05, va = (e) => 0.8 * Math.exp(-4.0 * e) + 0.16 + 0.45 * Math.max(0, e - 0.42) ** 1.6;
  const draw = (fn, col) => { ctx.strokeStyle = col; ctx.lineWidth = 5 * s; ctx.beginPath(); const n = Math.floor(200 * clamp(p)); for (let k = 0; k <= n; k++) { const e = k / 200; k ? ctx.lineTo(X(e), Y(fn(e))) : ctx.moveTo(X(e), Y(fn(e))); } ctx.stroke(); };
  draw(tr, COL.cyan); draw(va, COL.mag);
  f(ctx, 700, s, 22); ctx.fillStyle = COL.cyan; ctx.fillText('training  훈련', X(0.75), Y(tr(0.75)) + 36 * s);
  ctx.fillStyle = COL.mag; ctx.fillText('validation  검증', X(0.72), Y(va(0.72)) - 20 * s);
  if (p > 0.5) {
    ctx.save(); ctx.globalAlpha = ease((p - 0.5) / 0.2);
    ctx.setLineDash([8 * s, 8 * s]); ctx.strokeStyle = COL.gold; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.moveTo(X(0.42), py); ctx.lineTo(X(0.42), py + ph); ctx.stroke(); ctx.setLineDash([]);
    f(ctx, 700, s, 22); ctx.fillStyle = COL.gold; ctx.fillText('overfitting begins  과적합 시작', X(0.44), py + 30 * s);
    ctx.restore();
  }
}

export function panelUpdate(ctx, x, y, w, h, s, p, v) {
  card(ctx, x, y, w, h, s, 'Gradient descent update   경사 하강 업데이트', 'backprop computes ∂L/∂w; the optimizer then moves every weight a small step');
  ctx.textAlign = 'center';
  f(ctx, 800, s, 64); ctx.fillStyle = COL.white;
  const cx = x + w / 2, cy = y + h * 0.58;
  ctx.fillStyle = COL.gold; ctx.fillText('w  ←  w  −  η  ', cx - 90 * s, cy);
  ctx.fillStyle = COL.mag; ctx.fillText('∂L/∂w', cx + 230 * s, cy);
  if (v) { f(ctx, 600, s, 28); ctx.fillStyle = COL.dim; ctx.fillText(`epoch ${v.epoch}     loss ${v.loss.toFixed(3)}     η = ${v.lr}`, cx, cy + 80 * s); }
  ctx.textAlign = 'left';
}

// One artificial neuron with the real numbers of hidden unit h¹₁: z = Σ wᵢxᵢ + b, a = tanh(z)
export function panelNeuron(ctx, x, y, w, h, s, p, v) {
  card(ctx, x, y, w, h, s, 'One neuron   뉴런 하나', 'weighted sum of inputs plus bias, then an activation function');
  const cy = y + h * 0.52, xi = x + w * 0.12, xs = x + w * 0.5, xa = x + w * 0.72, xo = x + w * 0.9;
  const ys = [-1, 0, 1].map((k) => cy + k * h * 0.2);
  const rev = (k) => ease((p - k) / 0.15);
  ys.forEach((yy, i) => {
    ctx.globalAlpha = 1;
    arrow(ctx, xi + 40 * s, yy, xs - 60 * s, cy + (yy - cy) * 0.25, COL.cyan, s, 2 + 4 * Math.min(1, Math.abs(v.w[i])));
    ctx.beginPath(); ctx.arc(xi, yy, 36 * s, 0, 7); ctx.fillStyle = 'rgba(20,16,50,1)'; ctx.fill(); ctx.strokeStyle = COL.white; ctx.lineWidth = 3 * s; ctx.stroke();
    f(ctx, 700, s, 26); ctx.fillStyle = COL.white; ctx.textAlign = 'center'; ctx.fillText(`x${'₁₂₃'[i]}`, xi, yy + 9 * s);
    f(ctx, 600, s, 20); ctx.fillStyle = COL.dim; ctx.fillText(v.x[i].toFixed(2), xi, yy + 62 * s);
    ctx.save(); ctx.globalAlpha = rev(0.1 + i * 0.08);
    f(ctx, 700, s, 24); ctx.fillStyle = COL.cyan; ctx.fillText(`w${'₁₂₃'[i]} = ${v.w[i].toFixed(2)}`, (xi + xs) / 2 - 10 * s, (yy + cy + (yy - cy) * 0.25) / 2 - 14 * s);
    ctx.restore();
  });
  ctx.save(); ctx.globalAlpha = rev(0.35);
  ctx.beginPath(); ctx.arc(xs, cy, 58 * s, 0, 7); ctx.fillStyle = 'rgba(20,16,50,1)'; ctx.fill(); ctx.strokeStyle = COL.cyan; ctx.lineWidth = 4 * s; ctx.stroke();
  f(ctx, 800, s, 44); ctx.fillStyle = COL.white; ctx.textAlign = 'center'; ctx.fillText('Σ', xs, cy + 15 * s);
  f(ctx, 700, s, 24); ctx.fillStyle = COL.gold; ctx.fillText(`+ b (${v.b.toFixed(2)})`, xs, cy - 78 * s);
  arrow(ctx, xs + 62 * s, cy, xa - 66 * s, cy, COL.white, s, 3);
  f(ctx, 600, s, 22); ctx.fillStyle = COL.dim; ctx.fillText(`z = ${v.z.toFixed(2)}`, (xs + xa) / 2, cy + 40 * s);
  ctx.restore();
  ctx.save(); ctx.globalAlpha = rev(0.55);
  ctx.strokeStyle = COL.cyan; ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.roundRect(xa - 62 * s, cy - 46 * s, 124 * s, 92 * s, 14 * s); ctx.stroke();
  ctx.lineWidth = 3 * s; ctx.beginPath();
  for (let k = 0; k <= 40; k++) { const zz = -2.5 + (5 * k) / 40, px = xa - 50 * s + (100 * s * k) / 40, py = cy - Math.tanh(zz) * 32 * s; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
  ctx.stroke();
  f(ctx, 700, s, 20); ctx.fillStyle = COL.white; ctx.textAlign = 'center'; ctx.fillText('tanh', xa, cy + 72 * s);
  arrow(ctx, xa + 66 * s, cy, xo - 40 * s, cy, COL.white, s, 3);
  ctx.beginPath(); ctx.arc(xo, cy, 36 * s, 0, 7); ctx.fillStyle = `rgba(95,227,255,${0.25 + 0.6 * Math.abs(v.a)})`; ctx.fill();
  f(ctx, 800, s, 26); ctx.fillStyle = COL.white; ctx.fillText(v.a.toFixed(2), xo, cy + 9 * s);
  ctx.restore();
  ctx.save(); ctx.globalAlpha = rev(0.72); ctx.textAlign = 'center';
  f(ctx, 800, s, 36); ctx.fillStyle = COL.white; ctx.fillText('a = tanh( w₁x₁ + w₂x₂ + w₃x₃ + b )', x + w / 2, y + h - 40 * s);
  ctx.restore(); ctx.textAlign = 'left';
}

export const PANELS = { neuron: panelNeuron, chain: panelChainRule, pred: panelPredTarget, lr: panelLR, overfit: panelOverfit, trainval: panelTrainVal, update: panelUpdate };
