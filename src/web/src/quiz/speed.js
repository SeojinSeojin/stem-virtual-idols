// Speed quiz: five four-option questions, exactly 3 s to think, a short reveal, then "how many did you get?".
// Same engine as the mystery quiz: this file only turns questions into a timeline (rounds, picks, acting clips) and draws the card.
import { Board, CARD, rr, font, para, hexA, tr } from './board.js';

export const SPEED = { enter: 0.4, think: 3, reveal: 1.9, outro: 3.4 }; // seconds; everything is fully visible when "think" starts
export const TOPICS = { general: 'General knowledge', science: 'Science', math: 'Mathematics', geography: 'Geography', history: 'History', technology: 'Technology', language: 'Language', misconceptions: 'Common misconceptions' };
const r3 = (x) => Math.round(x * 1000) / 1000, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };

export function validateSpeed(e) {
  const err = [], need = (c, m) => { if (!c) err.push(m); };
  need(/^[a-z0-9-]+$/.test(e.id || ''), 'id: lowercase letters, digits and dashes'); need(TOPICS[e.category], `category: one of ${Object.keys(TOPICS).join(', ')}`);
  need(e.questions?.length === 5, 'questions: exactly 5'); need(e.cast?.members?.length >= 1 && e.cast.members.length <= 2, 'cast.members: one or two idols');
  (e.questions || []).forEach((q, i, all) => {
    const n = `question ${i + 1}`; need(q.q && q.q.length <= 60, `${n}: 1 to 60 characters`); need(q.options?.length === 4 && new Set(q.options).size === 4, `${n}: four different options`);
    need((q.options || []).every((o) => o.length <= 22), `${n}: options up to 22 characters`); need((q.options || []).filter((o) => o === q.answer).length === 1, `${n}: the answer must be exactly one option`);
    need(!q.note || q.note.length <= 46, `${n}: note up to 46 characters`); need(!i || q.difficulty >= all[i - 1].difficulty, `${n}: easier than the one before`);
  });
  need(new Set((e.questions || []).map((q) => q.id)).size === 5, 'questions: the same question twice');
  return err;
}

// Acting is chosen from the reaction presets, never written per episode: thinking gets deeper with difficulty, reactions rotate so nobody
// repeats themselves, one member sometimes gets it first, and starts are staggered. `results: {bomi: [1,1,0,1,0]}` fixes who is right.
const THINK = [['curious', 'looking_at_question'], ['looking_at_question', 'curious', 'thinking'], ['thinking', 'uncertain'], ['deep_thinking', 'thinking', 'uncertain'], ['deep_thinking', 'uncertain']];
const RIGHT = ['celebrate', 'confident', 'impressed', 'eureka'], WRONG = ['wrong_answer', 'embarrassed', 'confused'];
const AVOID = { haeon: { uncertain: ['lips', 'sway'] } }; // the fidgeting-fingers variant crosses HAEON's fingers when it follows another gesture quickly
export function direct(e, rounds) {
  const R = rng((e.seed || 1) * 7919 + (e.acting || 0) * 31), ids = e.cast.members.map((m) => m.id), last = {}, beat = {}, clips = Object.fromEntries(ids.map((m) => [m, []])), results = {}, used = {};
  // `at` names the moment: two idols shoulder to shoulder must not both celebrate with wide hands in the same moment
  const choose = (m, pool, at) => { const n = used[m] || (used[m] = {}), best = pool.filter((r) => r !== last[m] && !(r === 'celebrate' && beat[at])).map((r) => [(n[r] || 0) + R() * 0.5, r]).sort((a, b) => a[0] - b[0])[0][1]; n[best] = (n[best] || 0) + 1; last[m] = best; if (best === 'celebrate') beat[at] = true; return best; };
  for (const [k, m] of ids.entries()) {
    results[m] = e.results?.[m]?.map(Boolean) || rounds.map((_, i) => R() < 0.97 - 0.13 * i);
    if (!e.results?.[m] && results[m].every(Boolean)) results[m][k ? 3 : 4] = false; // nobody is perfect: a viewer can win
  }
  rounds.forEach((q, i) => {
    const order = i % 2 ? ids.slice().reverse() : ids, turn = ids[(i >> 1) % ids.length], early = i % 2 === 1 && [turn, ...ids].find((m) => results[m][i]); // rounds 2 and 4: one of them realises first, taking turns
    order.forEach((m, k) => {
      clips[m].push({ t0: r3(i ? q.t0 + 0.12 + 0.3 * k : 0), r: choose(m, THINK[i]) });
      if (m === early) { clips[m].push({ t0: r3(q.think + 1.75), r: 'eureka' }); last[m] = 'eureka'; }
      clips[m].push({ t0: r3(q.reveal + (results[m][i] ? 0.08 : 0.2) + 0.14 * k), r: choose(m, results[m][i] ? RIGHT.filter((r) => !(m === early && r === 'eureka')) : WRONG, i) });
    });
  });
  const score = Object.fromEntries(ids.map((m) => [m, results[m].filter(Boolean).length]));
  return { clips, results, score, closing: Object.fromEntries(ids.map((m) => [m, choose(m, score[m] >= 4 ? ['celebrate', 'confident'] : ['embarrassed', 'uncertain'], 'end')])) };
}

export function compileSpeed(e, finishClips) {
  const err = validateSpeed(e); if (err.length) throw new Error(`episode ${e.id || '?'}:\n  ` + err.join('\n  '));
  const S = { ...SPEED, ...e.timing }, slot = S.enter + S.think + S.reveal;
  const rounds = e.questions.map((q, i) => { const t0 = i * slot; return { ...q, i, t0: r3(t0), think: r3(t0 + S.enter), reveal: r3(t0 + S.enter + S.think), t1: r3(t0 + slot) }; });
  const out = r3(slot * rounds.length), duration = r3(out + S.outro), { clips, results, score, closing } = direct(e, rounds), ids = Object.keys(clips);
  ids.forEach((m, k) => { clips[m].push({ t0: r3(out + 0.1 + 0.3 * k), r: closing[m] }, { t0: r3(out + 1.75 + 0.25 * k), r: 'looking_at_camera' }); const n = {}; for (const c of clips[m]) { const v = AVOID[m]?.[c.r]; if (v) c.variant = v[(n[c.r] = (n[c.r] ?? -1) + 1) % v.length]; } clips[m] = finishClips(m, clips[m], duration); });
  const picks = ids.flatMap((m, k) => rounds.map((q) => { const wrong = q.options.filter((o) => o !== q.answer); return { who: m, round: q.i, t0: q.reveal, option: results[m][q.i] ? q.answer : wrong[(q.i + (e.seed || 0) + k) % 3] }; })); // shown with the answer, so they give nothing away
  const lines = ids.map((m, k) => ({ who: m, t0: r3(out + 0.25 + 1.35 * k), t1: r3(out + 0.25 + 1.35 * (k + 1)), text: tr(e.L, 'I got {0}!', score[m]) }));
  return { spec: e, phases: { outro: [out, duration] }, duration, clips, lines, picks, steps: [], rounds, score };
}

export class SpeedBoard extends Board {
  draw(ctx, W, H, t, heads) {
    const g = ctx, T = this.T, k = W / 1080, R = this.ep.rounds, out = this.ep.phases.outro[0]; g.save(); g.scale(k, k);
    const cur = t >= out ? R.length : R.findIndex((q) => t < q.t1), t0 = cur < R.length ? R[cur].t0 : out, u = t - t0; this.header(g, Math.min(cur, R.length - 1), cur >= R.length);
    g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 40 * k; g.shadowOffsetY = 12 * k; g.fillStyle = hexA(T.card, 0.9); rr(g, CARD.x, CARD.y, CARD.w, CARD.h, CARD.r); g.fill(); g.restore();
    g.strokeStyle = hexA(T.accent2, 0.35); g.lineWidth = 2; rr(g, CARD.x, CARD.y, CARD.w, CARD.h, CARD.r); g.stroke();
    g.save(); rr(g, CARD.x, CARD.y, CARD.w, CARD.h, CARD.r); g.clip();
    const page = (i, dx, a) => { if (a <= 0) return; g.save(); g.translate(dx, 0); g.globalAlpha = a; if (i < R.length) this.round(g, R[i], t); else this.finish(g, t - out); g.restore(); };
    if (cur > 0 && u < 0.2) page(cur - 1, -260 * smooth(u / 0.2), 1 - smooth(u / 0.2)); // the old card slides out while the new one slides in
    const q = cur === 0 && t === 0 ? 1 : smooth((u - (cur ? 0.08 : 0)) / 0.28); page(cur, 260 * (1 - q), q);
    g.restore(); g.globalAlpha = 1; this.dialogue(g, t, heads); g.restore();
  }
  header(g, i, done) {
    const e = this.ep.spec, T = this.T, title = 'STEM POP SPEED QUIZ'; g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 8;
    font(g, 30, 800); g.textAlign = 'left'; g.textBaseline = 'middle'; g.letterSpacing = '3px'; g.fillStyle = '#fff'; g.fillText(title, 60, 112); const w = g.measureText(title).width; g.letterSpacing = '0px';
    font(g, 28, 600); g.fillStyle = 'rgba(255,255,255,.82)'; g.fillText(tr(e.L, TOPICS[e.category]), 60 + w + 22, 113);
    g.shadowBlur = 0; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(1016 - (4 - k) * 24, 112, 7, 0, 7); g.fillStyle = done || k <= i ? T.accent : 'rgba(255,255,255,.28)'; g.fill(); }
  }
  round(g, q, t) {
    const T = this.T, x = CARD.x + 44, w = CARD.w - 88, A = g.globalAlpha, rv = t >= q.reveal ? smooth((t - q.reveal) / 0.18) : 0, top = CARD.y + 40;
    rr(g, x, top, 168, 68, 34); g.fillStyle = T.accent; g.fill(); font(g, 42, 800); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = T.card; g.fillText(`${q.i + 1} / 5`, x + 84, top + 37);
    font(g, 66, 800); para(g, q.q, x, top + 104, w, 66, { color: T.ink, hi: T.accent, weight: 800, max: 3, lh: 1.18 });
    // countdown: a full-width bar that empties in exactly the thinking time; the fact takes its place with the answer
    const by = CARD.y + 404, left = clamp((q.reveal - t) / (q.reveal - q.think)), sec = Math.ceil(left * (q.reveal - q.think) - 1e-6), hot = sec <= 1;
    if (rv < 1) {
      g.globalAlpha = A * (1 - rv); rr(g, x, by + 14, w - 86, 28, 14); g.fillStyle = hexA(T.ink, 0.16); g.fill();
      if (left > 0.01) { g.save(); rr(g, x, by + 14, w - 86, 28, 14); g.clip(); g.fillStyle = hot ? T.bad : T.accent; g.fillRect(x, by + 14, (w - 86) * left, 28); g.restore(); }
      font(g, 60, 800); g.textAlign = 'center'; g.fillStyle = hot ? T.bad : T.accent; g.textBaseline = 'middle'; g.fillText(String(Math.max(1, sec)), x + w - 32, by + 31);
    }
    if (rv > 0 && q.note) { g.globalAlpha = A * rv; para(g, q.note, x, by + 4, w, 42, { color: T.accent2, weight: 700, align: 'center', max: 1 }); }
    g.globalAlpha = A; const cw = (w - 20) / 2, ch = 138, oy = CARD.y + CARD.h - 40 - 2 * ch - 20;
    q.options.forEach((o, i) => {
      const right = o === q.answer, ox = x + (i % 2) * (cw + 20), y = oy + (i >> 1) * (ch + 20), s = right && rv ? 1 + 0.045 * Math.sin(clamp((t - q.reveal) / 0.4) * Math.PI) : 1;
      g.save(); g.translate(ox + cw / 2, y + ch / 2); g.scale(s, s); g.translate(-cw / 2, -ch / 2); g.globalAlpha = A * (right ? 1 : 1 - 0.62 * rv);
      rr(g, 0, 0, cw, ch, 30); g.fillStyle = hexA(T.ink, 0.1); g.fill(); if (right && rv) { g.globalAlpha = A * rv; g.fillStyle = T.good; g.fill(); g.globalAlpha = A; }
      g.lineWidth = right && rv ? 6 : 2.5; g.strokeStyle = right && rv ? '#ffffff' : hexA(T.ink, 0.3); g.stroke(); const col = right && rv > 0.5 ? T.card : T.ink;
      g.beginPath(); g.arc(60, ch / 2, 32, 0, 7); g.fillStyle = right && rv > 0.5 ? hexA(T.card, 0.16) : hexA(T.ink, 0.16); g.fill(); font(g, 38, 800); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText('ABCD'[i], 60, ch / 2 + 3);
      let px = 50; do { font(g, px, 700); px -= 2; } while (g.measureText(o).width > cw - 134 && px > 28); g.textAlign = 'left'; g.fillText(o, 112, ch / 2 + 3);
      this.picks(g, cw, { id: o }, { t, round: q.i }); g.restore();
    });
  }
  finish(g, u) {
    const T = this.T, L = this.ep.spec.L, x = CARD.x + 44, w = CARD.w - 88, A = g.globalAlpha;
    const h = para(g, tr(L, 'How many did **you** get?'), x, CARD.y + 150, w, 104, { color: T.ink, hi: T.accent, weight: 800, align: 'center', max: 2, lh: 1.14 });
    const y = CARD.y + 190 + h, bw = 118, x0 = x + (w - 6 * bw - 5 * 20) / 2;
    for (let i = 0; i <= 5; i++) { const s = smooth((u - 0.25 - i * 0.07) / 0.25); if (s <= 0) continue; g.save(); g.globalAlpha = A * s; g.translate(x0 + i * (bw + 20) + bw / 2, y + bw / 2); g.scale(0.7 + 0.3 * s, 0.7 + 0.3 * s); rr(g, -bw / 2, -bw / 2, bw, bw, 30); g.fillStyle = i === 5 ? T.accent : hexA(T.ink, 0.13); g.fill(); font(g, 64, 800); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = i === 5 ? T.card : T.ink; g.fillText(String(i), 0, 5); g.restore(); }
    g.globalAlpha = A * smooth((u - 0.7) / 0.3); para(g, tr(L, 'Tell us your score in the comments'), x, y + bw + 50, w, 44, { color: hexA(T.ink, 0.86), weight: 600, align: 'center', max: 1 }); g.globalAlpha = A;
  }
}
