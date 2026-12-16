import { FONT } from "./hud.js";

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
  ctx.fillText(charles ? "V" : "P abs.", -4 * scale, 5 * scale);
  ctx.textAlign = "right";
  ctx.fillText(charles ? "T (K)" : "V", width + 2 * scale, height + 6 * scale);
  ctx.restore();
}

// Keep each definition directly under its symbol, including the unsung constant.
function definitionStrip(ctx, width, height, portrait, scale, times, t) {
  const [, v, n, temp] = times;
  const active = t < v ? 'P' : t < n ? 'V' : t < temp ? 'n' : 'T';
  const labels = ['절대압력', '부피', '', '몰수', '기체 상수', '절대온도 (K)'];
  const gap = (portrait ? 165 : 206) * scale;
  const y = height * (portrait ? .14 : .126);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = '#040815';
  ctx.shadowBlur = 10 * scale;
  ctx.globalAlpha = Math.min(1, (t - times[0] + .12) / .12);
  [...'PV=nRT'].forEach((letter, i) => {
    const x = width / 2 + (i - 2.5) * gap;
    const lit = letter === active;
    ctx.fillStyle = lit ? '#ffcf6e' : '#f4f7ff';
    ctx.font = `800 ${(lit ? 114 : 96) * scale}px ${FONT}`;
    ctx.fillText(letter, x, y);
    if (lit) ctx.fillRect(x - gap * .32, y + 10 * scale, gap * .64, 4 * scale);
    ctx.font = `700 ${(portrait ? 31 : 34) * scale}px ${FONT}`;
    ctx.fillText(labels[i], x, y + 51 * scale, gap * .97);
  });
  ctx.restore();
}

export function drawPVEquation(ctx, width, height, cue, portrait, t) {
  if (!cue) return;
  const scale = portrait ? width / 1080 : height / 1080;
  if (cue.definitions) {
    // Avoid flashing a second formula in the gap between sung lines.
    if (t > cue.definitions[0] - .12) definitionStrip(ctx, width, height, portrait, scale, cue.definitions, t);
    return;
  }
  const center = width / 2;
  const graph = cue.formula.startsWith("Boyle");
  const lines = graph ? cue.formula.split(/ {2,}/) : [cue.formula];
  // Clear the center for the piston insert and the following reaction close-ups.
  const insert = cue.formula.startsWith("V → V/2") && t >= 14.14;
  const limit = insert ? 103 : portrait ? 182 : 204;
  ctx.save();
  ctx.textAlign = "center";
  ctx.shadowColor = "#040815";
  ctx.shadowBlur = 15 * scale;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(6, 4, 20, .72)";
  ctx.font = `800 ${limit * scale}px ${FONT}`;
  const longest = Math.max(...lines.map(line => ctx.measureText(line).width));
  const size = limit * scale * Math.min(1, width * .91 / longest);
  const mid = height * (insert ? .108 : .535);
  ctx.font = `800 ${size}px ${FONT}`;
  ctx.lineWidth = size * .056;
  ctx.fillStyle = "#ffe8c2";
  lines.forEach((line, i) => {
    const y = mid + size * (.36 + (i - (lines.length - 1) / 2) * 1.05);
    // Typeset the Boltzmann constant with a true lowered capital B.
    const pieces = line.split(/(_B)/);
    const font = part => `800 ${part === "_B" ? size * .62 : size}px ${FONT}`;
    const runs = pieces.map(part => {
      ctx.font = font(part);
      const text = part === "_B" ? "B" : part;
      return { text, width: ctx.measureText(text).width, font: ctx.font, y: y + (part === "_B" ? size * .16 : 0) };
    });
    let x = center - runs.reduce((sum, run) => sum + run.width, 0) / 2;
    for (const run of runs) {
      ctx.font = run.font;
      ctx.strokeText(run.text, x + run.width / 2, run.y);
      ctx.fillText(run.text, x + run.width / 2, run.y);
      x += run.width;
    }
  });
  const conditionY = height * (insert ? .20 : portrait ? .11 : .068);
  ctx.fillStyle = "#f0f6ff";
  ctx.font = `600 ${32 * scale}px ${FONT}`;
  ctx.fillText(cue.conditions, center, conditionY, width * .89);
  if (graph) {
    const chartW = 178 * scale;
    const chartH = 83 * scale;
    plot(ctx, center - chartW - 29 * scale, conditionY + 26 * scale, chartW, chartH, scale, false);
    plot(ctx, center + 29 * scale, conditionY + 26 * scale, chartW, chartH, scale, true);
  }
  ctx.restore();
}
