// Quiz board: question card, options, timer, idol picks, dialogue. Drawn on a 1080x1920 layout, scaled to the output.
// Safe areas: nothing essential above y=90 or in the right 60 px; faces and captions start below y=1000.
import { VISUALS } from './visuals.js';
import { CATEGORIES } from './compile.js';

export const FONT = 'Pretendard, "Noto Sans CJK KR", sans-serif';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const backOut = (x) => { x = clamp(x); const c = 1.4; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
export const CARD = { x: 44, y: 148, w: 992, h: 842, r: 44 };

export const tr = (L, s, v) => (L?.[s] ?? s).replace('{0}', v ?? ''); // fixed on-screen words, translated by quiz/i18n
export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
export function font(g, px, w = 700) { g.font = `${w} ${px}px ${FONT}`; }
export function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
// "plain **highlight** plain" -> wrapped lines of words
export function layout(g, text, maxW) {
  const words = []; let hi = false;
  for (const part of text.split('**')) { const n = words.length; for (const w of part.split(/\s+/).filter(Boolean)) words.push({ w, hi, stuck: false }); if (!/\s$/.test(part) && words.length) words[words.length - 1].tight = true; if (words[n] && /^[가-힣.,!?:;]/.test(part)) words[n].stuck = true; hi = !hi; }
  const sp = g.measureText(' ').width, lines = [[]]; let x = 0;
  words.forEach((o, i) => {
    o.wd = g.measureText(o.w).width; const tight = i > 0 && words[i - 1].tight && (o.stuck || /^[.,!?:;)']/.test(o.w)), gap = x === 0 || tight ? 0 : sp;
    if (x > 0 && x + gap + o.wd > maxW) { const l = lines[lines.length - 1], back = tight && o.stuck && l.length > 1 ? l.pop() : null; lines.push(back ? [back] : []); if (back) { back.x = 0; o.x = back.wd; } else o.x = 0; } else { o.x = x + gap; }
    x = o.x + o.wd; lines[lines.length - 1].push(o);
  });
  return lines.map((l) => ({ words: l, w: l.length ? l[l.length - 1].x + l[l.length - 1].wd : 0 }));
}
export function para(g, text, x, y, maxW, px, { color = '#fff', hi = '#ffd45e', weight = 700, lh = 1.24, align = 'left', max = 4 } = {}) {
  let size = px, L;
  do { font(g, size, weight); L = layout(g, text, maxW); if (L.length <= max) break; size -= 2; } while (size > 26);
  if (L.length > max) throw new Error(`quiz: text does not fit in ${max} line(s): "${text}"`);
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  L.forEach((l, i) => { const x0 = align === 'center' ? x + (maxW - l.w) / 2 : x; for (const o of l.words) { g.fillStyle = o.hi ? hi : color; g.fillText(o.w, x0 + o.x, y + size * 0.86 + i * size * lh); } });
  return L.length * size * lh;
}

export class Board {
  constructor(ep, theme, roster) { this.ep = ep; this.T = theme; this.roster = roster; this.V = VISUALS[ep.spec.visual?.type]; if (!this.V && ep.spec.format !== 'speed') throw new Error(`quiz: unknown visual "${ep.spec.visual.type}"`); }
  state(t) {
    const P = this.ep.phases, u = (p) => clamp((t - P[p][0]) / Math.max(1e-3, P[p][1] - P[p][0]));
    const steps = this.ep.steps, si = steps.findIndex((s) => t >= s.t0 && t < s.t1), last = t >= P.explain[1] ? steps.length - 1 : si;
    return { t, P, u, L: this.ep.spec.L, think: u('think'), reveal: t - P.reveal[0], explain: t - P.explain[0], step: last, stepT: last >= 0 ? t - steps[last].t0 : 0, stepU: last >= 0 ? clamp((t - steps[last].t0) / (steps[last].t1 - steps[last].t0)) : 0, outro: t - P.outro[0] };
  }
  draw(ctx, W, H, t, heads) {
    const g = ctx, T = this.T, e = this.ep.spec, st = this.state(t), k = W / 1080;
    g.save(); g.scale(k, k);
    this.header(g, st);
    // card
    g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 40 * k; g.shadowOffsetY = 12 * k; g.fillStyle = hexA(T.card, 0.9); rr(g, CARD.x, CARD.y, CARD.w, CARD.h, CARD.r); g.fill(); g.restore();
    g.strokeStyle = hexA(T.accent2, 0.35); g.lineWidth = 2; rr(g, CARD.x, CARD.y, CARD.w, CARD.h, CARD.r); g.stroke();
    g.save(); rr(g, CARD.x, CARD.y, CARD.w, CARD.h, CARD.r); g.clip();
    const x = CARD.x + 44, w = CARD.w - 88, turn = smooth(st.explain / 0.45);
    if (turn < 1) { g.globalAlpha = 1 - turn; this.question(g, x, w, st); }
    if (turn > 0) { g.globalAlpha = turn; this.explanation(g, x, w, st); }
    g.restore(); g.globalAlpha = 1;
    if (st.explain < 0) this.timer(g, st);
    this.dialogue(g, t, heads);
    g.restore();
  }
  header(g, st) {
    const e = this.ep.spec, T = this.T;
    font(g, 30, 800); g.textAlign = 'left'; g.textBaseline = 'middle'; g.letterSpacing = '3px'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 8;
    g.fillText('STEM POP QUIZ LAB', 60, 112); const w = g.measureText('STEM POP QUIZ LAB').width; g.letterSpacing = '0px';
    font(g, 28, 600); g.fillStyle = 'rgba(255,255,255,.82)'; g.fillText(tr(e.L, CATEGORIES[e.category]), 60 + w + 22, 113);
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(1016 - (4 - i) * 24, 112, 7, 0, 7); g.fillStyle = i < e.difficulty ? T.accent : 'rgba(255,255,255,.28)'; g.fill(); }
    g.shadowBlur = 0;
  }
  question(g, x, w, st) {
    const e = this.ep.spec, T = this.T; let y = CARD.y + 40;
    y += para(g, e.question.text, x, y, w, 56, { color: T.ink, hi: T.accent, weight: 800, max: 3, lh: 1.2 });
    if (e.question.sub) y += 8 + para(g, e.question.sub, x, y + 8, w, 38, { color: hexA(T.ink, 0.86), hi: T.accent2, weight: 600, max: 3 });
    y += 22;
    const oh = this.V.optionHeight || 84, rows = this.V.optionRows ?? Math.ceil(e.options.length / 2), ot = CARD.y + CARD.h - 40 - rows * oh - (rows - 1) * 16;
    this.V.draw(g, { x, y, w, h: ot - y - 22 }, { ...st, mode: 'question', data: e.puzzle, vis: e.visual, T });
    this.options(g, x, ot, w, oh, rows, st);
  }
  options(g, x, y, w, oh, rows, st) {
    const e = this.ep.spec, T = this.T, cols = Math.ceil(e.options.length / rows), cw = (w - (cols - 1) * 16) / cols;
    e.options.forEach((o, i) => {
      const pop = backOut((st.t - 0.15 - i * 0.09) / 0.35), ox = x + (i % cols) * (cw + 16), oy = y + Math.floor(i / cols) * (oh + 16), right = o.id === e.answer, rv = st.reveal >= 0 ? smooth(st.reveal / 0.3) : 0;
      if (st.t < 0.02 || pop <= 0) { if (st.t > 0) return; }
      const s = st.t === 0 ? 1 : Math.max(0.6, pop) * (right && rv ? 1 + 0.035 * Math.sin(clamp(st.reveal / 0.5) * Math.PI) : 1);
      g.save(); g.translate(ox + cw / 2, oy + oh / 2); g.scale(s, s); g.translate(-cw / 2, -oh / 2); g.globalAlpha *= right ? 1 : 1 - 0.62 * rv;
      rr(g, 0, 0, cw, oh, 24); g.fillStyle = right && rv ? hexA(T.good, 0.16 + 0.12 * rv) : hexA(T.ink, 0.09); g.fill();
      g.lineWidth = right && rv ? 5 : 2; g.strokeStyle = right && rv ? T.good : hexA(T.ink, 0.28); g.stroke();
      if (this.V.option) this.V.option(g, cw, oh, o, { ...st, T, right, rv, data: e.puzzle });
      else {
        g.beginPath(); g.arc(46, oh / 2, 25, 0, 7); g.fillStyle = right && rv ? T.good : hexA(T.ink, 0.16); g.fill();
        font(g, 32, 800); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = right && rv ? T.card : T.ink; g.fillText(o.id, 46, oh / 2 + 2);
        let px = 38; do { font(g, px, 700); px -= 1; } while (g.measureText(o.label).width > cw - 104 && px > 26);
        g.textAlign = 'left'; g.fillStyle = T.ink; g.fillText(o.label, 86, oh / 2 + 2);
      }
      this.picks(g, cw, o, st); g.restore();
    });
  }
  // an idol's current guess: name tag on the corner of the option (moves when they change their mind)
  picks(g, cw, o, st) {
    const cur = {}; for (const p of this.ep.picks) if (p.t0 <= st.t && p.round === st.round) cur[p.who] = p;
    let x = cw - 14;
    for (const p of Object.values(cur)) if (p.option === o.id) {
      const M = this.roster[p.who], s = backOut((st.t - p.t0) / 0.3); font(g, 26, 800); const name = tr(this.ep.spec.L, M.name), tw = g.measureText(name).width + 30;
      g.save(); g.translate(x - tw / 2, -2); g.scale(s, s); rr(g, -tw / 2, -21, tw, 42, 21); g.fillStyle = PICK[p.who] || M.accent; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 0, 2); g.restore(); x -= tw + 8;
    }
  }
  explanation(g, x, w, st) {
    const e = this.ep.spec, T = this.T, a = e.options.find((o) => o.id === e.answer), s = this.ep.steps[Math.max(0, st.step)];
    let y = CARD.y + 38; font(g, 32, 800); const lab = `${a.id}  ${a.label}`, lw = Math.min(w, g.measureText(lab).width + 48);
    rr(g, x, y, lw, 56, 28); g.fillStyle = T.good; g.fill(); g.fillStyle = T.card; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(lab, x + 24, y + 30); y += 80;
    const end = st.outro >= 0 ? smooth(st.outro / 0.4) : 0, fade = Math.min(smooth(st.stepT / 0.3), 1);
    const A = g.globalAlpha, textH = 180, foot = CARD.y + CARD.h - 40;
    if (end < 1) {
      g.globalAlpha = A * (1 - end) * fade; para(g, s.text, x, y, w, 46, { color: T.ink, hi: T.accent, weight: 700, max: 3 });
      g.globalAlpha = A * (1 - end); this.V.draw(g, { x, y: y + textH, w, h: foot - y - textH }, { ...st, mode: 'explain', show: s.show, data: e.puzzle, vis: e.visual, T, steps: this.ep.steps });
    }
    if (end > 0) {
      g.globalAlpha = A * end; const cy = CARD.y + 250; font(g, 30, 700); g.fillStyle = T.accent2; g.textAlign = 'center'; g.fillText(tr(e.L, 'THE IDEA'), x + w / 2, cy);
      const h = para(g, `**${e.concept.name}**`, x, cy + 34, w, 84, { hi: T.accent, weight: 800, align: 'center', max: 2, lh: 1.12 });
      const h2 = para(g, e.concept.text, x + 20, cy + 60 + h, w - 40, 46, { color: T.ink, hi: T.accent, weight: 600, align: 'center', max: 4 });
      if (e.outroQuestion) para(g, e.outroQuestion, x + 20, cy + 110 + h + h2, w - 40, 38, { color: hexA(T.ink, 0.8), hi: T.accent2, weight: 600, align: 'center', max: 2 });
    }
    g.globalAlpha = A;
  }
  timer(g, st) {
    const T = this.T, P = st.P, a = P.think[0], b = P.suspense[0]; if (st.t < a - 0.3 || st.t >= P.reveal[0]) return;
    const left = Math.max(0, b - st.t), u = clamp(left / (b - a)), urgent = left < 3, w = CARD.w - 120;
    g.globalAlpha = smooth((st.t - a + 0.3) / 0.3) * (1 - smooth((st.t - P.suspense[1] + 0.25) / 0.25));
    rr(g, CARD.x + 60, CARD.y + 14, w, 10, 5); g.fillStyle = hexA(T.ink, 0.16); g.fill();
    if (u > 0.004) { rr(g, CARD.x + 60, CARD.y + 14, w * u, 10, 5); g.fillStyle = urgent ? T.bad : T.accent; g.fill(); }
    g.globalAlpha = 1;
  }
  dialogue(g, t, heads) {
    const l = this.ep.lines.find((q) => t >= q.t0 && t < q.t1); if (!l) return;
    const a = Math.min(smooth((t - l.t0) / 0.18), smooth((l.t1 - t) / 0.18)), M = this.roster[l.who], [hx] = heads[l.who] || [0.5];
    font(g, 38, 700); const tw = g.measureText(l.text).width, bw = tw + 60, cx = clamp(hx * 1080, 44 + bw / 2, 1036 - bw / 2), y = 1012, h = 68;
    if (bw > 992) throw new Error(`quiz: line too long for one caption: "${l.text}"`);
    g.save(); g.globalAlpha = a; g.translate(0, (1 - a) * 10); g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = 18;
    g.fillStyle = '#fff'; rr(g, cx - bw / 2, y, bw, h, 34); g.fill(); g.beginPath(); const tx = clamp(hx * 1080, cx - bw / 2 + 44, cx + bw / 2 - 44); g.moveTo(tx - 15, y + h - 2); g.lineTo(tx + 15, y + h - 2); g.lineTo(tx, y + h + 17); g.fill(); g.shadowBlur = 0;
    g.lineWidth = 4; g.strokeStyle = PICK[l.who] || M.accent; rr(g, cx - bw / 2 + 5, y + 5, bw - 10, h - 10, 29); g.stroke();
    g.fillStyle = '#231b36'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(l.text, cx, y + h / 2 + 2); g.restore();
  }
}
// member colours for tags and captions: the roster accents, deepened for white text
export const PICK = { seol: '#3f68b0', bomi: '#c2556a', haeon: '#2f5ea8', yul: '#8c1f3c' };
