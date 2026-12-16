import { FONT } from "./hud.js";

// Center formulas explain themselves. Each line is a token list; a token can
// carry a tone (constant, fixed, zero...) and a small Korean label under it.
const TONES = {
  base: "#ffe8c2", hi: "#ffd36a", const: "#8fd8ff", fixed: "#ffab5e", zero: "#ff6f93",
  term: "#ffe8c2", result: "#fff0c4", cool: "#93c6ff", note: "#e9f1ff", cond: "#ffbe72",
  head: "#ffe39a",
};
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function mixColor(a, b, u) {
  const [x, y] = [rgb(a), rgb(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * u)).join(",")})`;
}
const rgba = (hex, a) => `rgba(${rgb(hex).join(",")},${a})`;

function plot(ctx, x, y, width, height, scale, charles) {
  const margin = 12 * scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 2 * scale;
  ctx.strokeStyle = "#b8ccd9";
  ctx.beginPath();
  ctx.moveTo(margin, 0);
  ctx.lineTo(margin, height - margin);
  ctx.lineTo(width, height - margin);
  ctx.stroke();
  ctx.beginPath();
  ctx.strokeStyle = charles ? "#bce7ff" : "#fbd19d";
  ctx.lineWidth = 3 * scale;
  for (let i = 0; i <= 32; i++) {
    const u = i / 32;
    const v = charles ? u * .79 : .85 / (1 + 4.5 * u);
    const px = margin + u * (width - margin);
    const py = (height - margin) * (1 - v);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.font = `600 ${16 * scale}px ${FONT}`;
  ctx.fillStyle = "#eaf2fb";
  ctx.textAlign = "left";
  ctx.fillText(charles ? "V" : "P", -4 * scale, 5 * scale);
  ctx.textAlign = "right";
  ctx.fillText(charles ? "T (K)" : "V", width + 2 * scale, height + 6 * scale);
  ctx.restore();
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const d = i % 2 ? r * .22 : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fill();
}

// Twinkling four-point glints around a text box. Deterministic in t.
function sparkles(ctx, left, top, width, height, t, seed, alpha, scale) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 7; i++) {
    const k = seed * 17 + i;
    const phase = t * (2.2 + 1.6 * hash(k + .3)) + 6.28 * hash(k + .7);
    const tw = Math.pow(Math.max(0, Math.sin(phase)), 5);
    if (tw < .02) continue;
    // Glints sit on the box outline only, never over a symbol (a star on
    // "=" would read as "≠").
    const u = hash(k) * 2 * (width + height);
    const x = u < width ? left + u : u < width + height ? left + width
      : u < 2 * width + height ? left + (2 * width + height - u) : left;
    const y = u < width ? top : u < width + height ? top + (u - width)
      : u < 2 * width + height ? top + height : top + (2 * (width + height) - u);
    ctx.globalAlpha = alpha * tw;
    ctx.fillStyle = i % 3 ? "#fff6dc" : "#cfeeff";
    star(ctx, x, y, (11 + 9 * hash(k + .9)) * scale * (.6 + .4 * tw));
  }
  ctx.restore();
}

// Measure a token, typesetting "_B" as a lowered capital B.
function pieces(ctx, text, size, weight) {
  return text.split(/(_B)/).filter(Boolean).map((part) => {
    const sub = part === "_B";
    ctx.font = `${weight} ${sub ? size * .62 : size}px ${FONT}`;
    const shown = sub ? "B" : part;
    return { text: shown, font: ctx.font, dy: sub ? size * .16 : 0, width: ctx.measureText(shown).width };
  });
}

const tokensOf = (line) => line.tokens.map((tok) => typeof tok === "string" ? { text: tok }
  : Array.isArray(tok) ? { text: tok[0], tone: tok[1], label: tok[2], at: tok[3] } : tok);

// One glowing formula line centered on (cx, y). Returns its box for sparkles.
function drawLine(ctx, line, t, cx, y, size, scale, alpha, maxWidth, seed) {
  const weight = line.weight || 800;
  const tokens = tokensOf(line).map((tok) => ({ ...tok, runs: pieces(ctx, tok.text, size, weight) }));
  let total = tokens.reduce((sum, tok) => sum + tok.runs.reduce((s, r) => s + r.width, 0), 0);
  if (total > maxWidth) {
    const shrink = maxWidth / total;
    size *= shrink;
    for (const tok of tokens) tok.runs = pieces(ctx, tok.text, size, weight);
    total = maxWidth;
  }
  const base = TONES[line.tone || "base"];
  const baseline = y + size * .36;
  const left = cx - total / 2;
  const pulse = .5 + .5 * Math.sin(t * 3.1 + seed);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  let x = left;
  for (const tok of tokens) {
    const width = tok.runs.reduce((s, r) => s + r.width, 0);
    const on = tok.tone ? (tok.at == null ? 1 : smooth((t - tok.at + .12) / .24)) : 0;
    const toneHex = TONES[tok.tone] || base;
    const color = mixColor(base, toneHex, on);
    const glowHex = tok.tone ? toneHex : (line.glow || base);
    let rx = x;
    for (const run of tok.runs) {
      ctx.font = run.font;
      // Soft colored halo first, then the dark outline and crisp fill.
      ctx.shadowColor = rgba(glowHex, .55 + .3 * pulse + .15 * on);
      ctx.shadowBlur = size * (.16 + .08 * pulse + .08 * on);
      ctx.fillStyle = color;
      ctx.fillText(run.text, rx, baseline + run.dy);
      ctx.shadowBlur = 0;
      ctx.shadowColor = "transparent";
      ctx.lineWidth = size * .05;
      ctx.strokeStyle = "rgba(6, 4, 20, .72)";
      ctx.strokeText(run.text, rx, baseline + run.dy);
      ctx.fillText(run.text, rx, baseline + run.dy);
      rx += run.width;
    }
    if (tok.label && on > 0) {
      const labelSize = (line.labelSize || 34) * scale;
      ctx.save();
      ctx.globalAlpha = alpha * on;
      ctx.fillStyle = toneHex;
      ctx.shadowColor = "#040815";
      ctx.shadowBlur = 8 * scale;
      ctx.fillRect(x + width * .08, baseline + size * .10, width * .84, 4 * scale);
      ctx.font = `700 ${labelSize}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.fillText(tok.label, x + width / 2, baseline + size * .10 + labelSize * 1.12);
      ctx.restore();
    }
    x += width;
  }
  // A light band sweeps across the glyphs only (gradient fill on the text).
  const sweep = ((t * .55 + hash(seed)) % 1.5) - .25;
  const band = ctx.createLinearGradient(left - size, 0, left + total + size, 0);
  const at = clamp01(sweep);
  band.addColorStop(0, "rgba(255,255,255,0)");
  band.addColorStop(Math.max(0, at - .09), "rgba(255,255,255,0)");
  band.addColorStop(at, "rgba(255,255,255,.85)");
  band.addColorStop(Math.min(1, at + .09), "rgba(255,255,255,0)");
  band.addColorStop(1, "rgba(255,255,255,0)");
  if (sweep > -.1 && sweep < 1.1) {
    ctx.fillStyle = band;
    x = left;
    for (const tok of tokens) for (const run of tok.runs) {
      ctx.font = run.font;
      ctx.fillText(run.text, x, baseline + run.dy);
      x += run.width;
    }
  }
  ctx.restore();
  if (line.sparkle !== false) {
    sparkles(ctx, left - size * .2, y - size * .7, total + size * .4, size * 1.3, t, seed, alpha, scale);
  }
  return { left, width: total, top: y - size * .6, bottom: y + size * .6 };
}

// Row layout for the explanation cues. Portrait keeps faces in the upper third.
const ROWS = {
  landscape: { head: [.235, 84], main: [.43, 150], result: [.62, 128], note: [.735, 44] },
  portrait: { head: [.33, 76], main: [.43, 118], result: [.535, 104], note: [.615, 42] },
};

function lineAlpha(line, cue, t) {
  const from = line.from ?? cue.t0;
  const to = line.to ?? cue.t1;
  const enter = line.keepIn ? 1 : smooth((t - from) / .22);
  const leave = line.keepOut && to === cue.t1 ? 1 : 1 - smooth((t - to + .2) / .2);
  return t < from ? 0 : enter * leave;
}

function explain(ctx, width, height, cue, portrait, t, scale) {
  const layout = ROWS[portrait ? "portrait" : "landscape"];
  const live = cue.lines.filter((line) => lineAlpha(line, cue, t) > 0);
  if (!live.length) return;
  // A soft dark pool behind the formula pulls focus to the center.
  const focus = Math.max(...live.map((line) => lineAlpha(line, cue, t)));
  const cy = height * (layout.main[0] + layout.result[0]) / 2;
  ctx.save();
  ctx.translate(width / 2, cy);
  ctx.scale(1, portrait ? .55 : .62);
  const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, width * (portrait ? .62 : .42));
  pool.addColorStop(0, `rgba(4, 6, 20, ${.34 * focus})`);
  pool.addColorStop(1, "rgba(4, 6, 20, 0)");
  ctx.fillStyle = pool;
  ctx.fillRect(-width, -width, width * 2, width * 2);
  ctx.restore();
  cue.lines.forEach((line, i) => {
    const alpha = lineAlpha(line, cue, t);
    if (alpha <= 0) return;
    const [rowY, rowSize] = layout[line.row || "main"];
    const size = (line.size || rowSize) * scale * (.94 + .06 * alpha);
    const y = height * rowY + (1 - alpha) * size * .12;
    const maxWidth = width * (portrait ? .9 : .86);
    drawLine(ctx, line, t, width / 2, y, size, scale, alpha, maxWidth, i + 3 * Math.round(cue.t0));
  });
}

// Keep each definition directly under its symbol, including the unsung constant.
function definitionStrip(ctx, width, height, portrait, scale, times, t) {
  const [, v, n, temp] = times;
  const active = t < v ? 'P' : t < n ? 'V' : t < temp ? 'n' : 'T';
  const labels = ['절대압력', '부피', '', '몰수', '기체 상수', '절대온도 (K)'];
  const gap = (portrait ? 165 : 206) * scale;
  const y = height * (portrait ? .14 : .126);
  const alpha = Math.min(1, (t - times[0] + .12) / .12);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.globalAlpha = alpha;
  const starts = { P: times[0], V: v, n, T: temp };
  const pulse = .5 + .5 * Math.sin(t * 6.4);
  [...'PV=nRT'].forEach((letter, i) => {
    const x = width / 2 + (i - 2.5) * gap;
    const lit = letter === active;
    const pop = lit ? Math.exp(-7 * Math.max(0, t - starts[letter])) : 0;
    const size = (lit ? 114 : 96) * scale * (1 + .25 * pop);
    ctx.font = `800 ${size}px ${FONT}`;
    // Two glow passes so the strip reads over bright set lights.
    ctx.fillStyle = lit ? '#ffcf6e' : '#f4f7ff';
    ctx.shadowColor = lit ? `rgba(255, 196, 90, ${.8 + .2 * pulse})` : 'rgba(255, 226, 180, .55)';
    ctx.shadowBlur = size * (lit ? .42 + .12 * pulse : .22);
    ctx.fillText(letter, x, y);
    ctx.shadowBlur = size * (lit ? .16 : .08);
    ctx.fillText(letter, x, y);
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = size * .04;
    ctx.strokeStyle = 'rgba(6, 4, 20, .6)';
    ctx.strokeText(letter, x, y);
    ctx.fillText(letter, x, y);
    const sweep = ((t * .7 + i * .06) % 1.4) - .2;
    if (Math.abs(sweep - i / 5) < .12) {
      ctx.fillStyle = `rgba(255, 255, 255, ${.75 * (1 - Math.abs(sweep - i / 5) / .12)})`;
      ctx.fillText(letter, x, y);
    }
    ctx.fillStyle = lit ? '#ffcf6e' : '#f4f7ff';
    ctx.shadowColor = '#040815';
    ctx.shadowBlur = 10 * scale;
    if (lit) ctx.fillRect(x - gap * .32, y + 10 * scale, gap * .64, 4 * scale);
    ctx.font = `700 ${(portrait ? 31 : 34) * scale}px ${FONT}`;
    ctx.fillText(labels[i], x, y + 51 * scale, gap * .97);
  });
  ctx.restore();
  sparkles(ctx, width / 2 - 3 * gap, y - 110 * scale, 6 * gap, 120 * scale, t, 5, alpha, scale);
}

// Boyle multiplies, Charles divides: two columns, each with its graph.
function laws(ctx, width, height, cue, portrait, t, scale) {
  cue.columns.forEach((col, i) => {
    const alpha = smooth((t - col.from) / .25) * (1 - smooth((t - cue.t1 + .2) / .2));
    if (alpha <= 0) return;
    const cx = width * (i ? (portrait ? .74 : .70) : (portrait ? .26 : .30));
    const top = height * (portrait ? .49 : .27);
    const colW = width * (portrait ? .40 : .34);
    drawLine(ctx, { tokens: [col.name], tone: "head", sparkle: false }, t, cx, top, 66 * scale, scale, alpha, colW, 40 + i);
    drawLine(ctx, { tokens: col.formula }, t, cx, top + 118 * scale, 104 * scale, scale, alpha, colW, 42 + i);
    drawLine(ctx, { tokens: [col.cond], tone: "cond", sparkle: false, weight: 700 }, t, cx,
      top + 206 * scale, 40 * scale, scale, alpha, colW, 44 + i);
    ctx.save();
    ctx.globalAlpha = alpha;
    const chartW = 200 * scale, chartH = 96 * scale;
    plot(ctx, cx - chartW / 2, top + 250 * scale, chartW, chartH, scale, i === 1);
    ctx.restore();
  });
}

// "Remember the fixed conditions first": the song's formulas, condition first.
function summary(ctx, width, height, cue, portrait, t, scale) {
  const out = 1 - smooth((t - cue.fadeOut) / .4);
  const enter = smooth((t - cue.t0) / .3);
  const alpha = enter * out;
  if (alpha <= 0) return;
  const size = (portrait ? 35 : 36) * scale;
  const rowH = size * 1.36;
  const rows = cue.rows;
  const titleSize = size * 1.75;
  const blockH = titleSize * 1.3 + rows.length * rowH;
  const top = height * (portrait ? .545 : .47) - blockH / 2;
  const cardW = portrait ? width * .86 : width * .31;
  ctx.save();
  ctx.globalAlpha = alpha * .78;
  const card = ctx.createLinearGradient(0, top, 0, top + blockH);
  card.addColorStop(0, "rgba(10, 10, 34, .62)");
  card.addColorStop(1, "rgba(6, 8, 24, .70)");
  ctx.fillStyle = card;
  ctx.strokeStyle = rgba("#ffd9a0", .55);
  ctx.lineWidth = 2 * scale;
  ctx.shadowColor = rgba("#ffcf8a", .45);
  ctx.shadowBlur = 30 * scale;
  ctx.beginPath();
  ctx.roundRect(width / 2 - cardW / 2, top - size * .7, cardW, blockH + size * 1.0, 26 * scale);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  drawLine(ctx, { tokens: [cue.title], glow: "#ffd36a" }, t, width / 2, top + titleSize * .45,
    titleSize, scale, alpha, cardW * .9, 60);
  // The condition column brightens on 조건부터 and pulses with the beat after it.
  const stress = smooth((t - cue.stress + .1) / .3);
  const gutter = width / 2 - cardW * .06;
  rows.forEach(([cond, formula], i) => {
    const a = alpha * smooth((t - cue.t0 - .25 - i * cue.step) / .2);
    if (a <= 0) return;
    const y = top + titleSize * 1.3 + (i + .5) * rowH;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.lineJoin = "round";
    ctx.font = `800 ${size * (cond.length > 8 ? .86 : 1)}px ${FONT}`;
    ctx.textAlign = "right";
    const glow = .35 + .45 * stress * (.6 + .4 * Math.sin(t * 8 + i));
    ctx.shadowColor = rgba(TONES.fixed, glow);
    ctx.shadowBlur = size * (.2 + .3 * stress);
    ctx.fillStyle = mixColor(TONES.cond, "#ffd9a8", stress * .5);
    ctx.fillText(cond, gutter, y + size * .36);
    ctx.restore();
    const runs = pieces(ctx, formula, size, 800);
    const w = runs.reduce((s, r) => s + r.width, 0);
    drawLine(ctx, { tokens: [formula], sparkle: false }, t, gutter + size * .55 + w / 2, y, size,
      scale, a, cardW * .58, 61 + i);
  });
}

export function drawPVEquation(ctx, width, height, cue, portrait, t) {
  if (!cue) return;
  const scale = portrait ? width / 1080 : height / 1080;
  if (cue.definitions) {
    // Avoid flashing a second formula in the gap between sung lines.
    if (t > cue.definitions[0] - .12) definitionStrip(ctx, width, height, portrait, scale, cue.definitions, t);
    return;
  }
  if (cue.kind === "laws") return laws(ctx, width, height, cue, portrait, t, scale);
  if (cue.kind === "summary") return summary(ctx, width, height, cue, portrait, t, scale);
  if (cue.lines) explain(ctx, width, height, cue, portrait, t, scale);
}
