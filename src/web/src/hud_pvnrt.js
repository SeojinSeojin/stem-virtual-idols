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

export function drawPVEquation(ctx, width, height, cue, lyric, portrait, t) {
  if (!cue) return;
  const scale = portrait ? width / 1080 : height / 1080;
  if (cue.definitions) {
    // Avoid flashing a second formula in the gap between sung lines.
    if (t > cue.definitions[0] - .12) definitionStrip(ctx, width, height, portrait, scale, cue.definitions, t);
    return;
  }
  const header = height * (portrait ? .093 : .105);
  const isGraph = cue.formula.startsWith("Boyle");
  const duplicate = lyric && cue.formula === lyric.original;
  ctx.save();
  ctx.textAlign = "center";
  ctx.shadowColor = "#040815";
  ctx.shadowBlur = 14 * scale;
  const center = width / 2;
  const formulaY = header + 50 * scale;
  if (!duplicate) {
    ctx.fillStyle = "#ffe8c2";
    const size = cue.formula === "PV = nRT" ? 138 : isGraph ? 63 : 92;
    ctx.font = `700 ${size * scale}px ${FONT}`;
    const fit = Math.min(1, width * .90 / ctx.measureText(cue.formula).width);
    ctx.font = `700 ${size * scale * fit}px ${FONT}`;
    ctx.fillText(cue.formula, center, formulaY, width * .90);
  }
  const conditionY = duplicate ? header + 23 * scale : formulaY + 44 * scale;
  ctx.fillStyle = "#e6f1fa";
  ctx.font = `600 ${26 * scale}px ${FONT}`;
  ctx.fillText(cue.conditions, center, conditionY, width * .86);
  if (isGraph) {
    const chartW = 178 * scale;
    const chartH = 83 * scale;
    plot(ctx, center - chartW - 29 * scale, conditionY + 26 * scale, chartW, chartH, scale, false);
    plot(ctx, center + 29 * scale, conditionY + 26 * scale, chartW, chartH, scale, true);
  }
  ctx.restore();
}
