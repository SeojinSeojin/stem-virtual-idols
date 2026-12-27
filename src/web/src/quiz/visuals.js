// Diagrams for quiz boards. Each visual draws from the episode's `puzzle` data, the same object its executable check
// solves, so the picture and the proof cannot drift apart.
// draw(g, box, s): s.mode 'question' | 'explain', s.show (explain step key), s.stepT seconds into the step, s.T theme.
import { rr, font, para, hexA, tr } from './board.js';
import { simulate } from '../../../../quiz/verify/schedule_core.mjs';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const text = (g, s, x, y, px, col, w = 700, al = 'center') => { font(g, px, w); g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, x, y); };

export const VISUALS = {
  // ---------------- elevator: options are the security photos ----------------
  elevator: {
    optionHeight: 178, optionRows: 1,
    draw(g, b, s) { (s.mode === 'question' ? this.buttons : this.track)(g, b, s); },
    buttons(g, b, s) {
      const { T, data } = s, w = (b.w - 32) / 3, h = Math.min(b.h, 170), y = b.y + (b.h - h) / 2;
      [['UP', `+${data.up}`, T.accent2, 1], ['DOWN', `\u2212${data.down}`, T.accent, -1]].forEach(([l, v, c, d], i) => {
        const x = b.x + i * (w + 16), pr = Math.max(0, Math.sin((s.t - 0.6 - i * 0.7) * 2.6)) ** 8; rr(g, x, y, w, h, 28); g.fillStyle = hexA(c, 0.14 + 0.2 * pr); g.fill(); g.lineWidth = 3; g.strokeStyle = c; g.stroke();
        g.fillStyle = c; g.beginPath(); const ax = x + 62, ay = y + h / 2; g.moveTo(ax - 28, ay + 20 * d); g.lineTo(ax + 28, ay + 20 * d); g.lineTo(ax, ay - 26 * d); g.fill();
        text(g, v, x + 108, y + h / 2 + 3, 72, T.ink, 800, 'left');
      });
      const x = b.x + 2 * (w + 16); rr(g, x, y, w, h, 28); g.fillStyle = hexA(T.ink, 0.08); g.fill();
      text(g, tr(s.L, 'Starts on'), x + w / 2, y + 48, 34, hexA(T.ink, 0.8), 600); text(g, tr(s.L, 'floor {0}', data.start), x + w / 2, y + 100, 50, T.ink, 800); 
      if (h > 140) text(g, tr(s.L, '{0} floors in all', data.floors), x + w / 2, y + 144, 28, hexA(T.ink, 0.7), 600);
    },
    option(g, w, h, o, { T, L, right, rv, t }) { // security-camera still: doors, floor display
      const p = 12; g.save(); rr(g, p, p, w - 2 * p, h - 2 * p - 34, 14); g.clip(); g.fillStyle = '#0c1118'; g.fillRect(0, 0, w, h);
      const dy = 66, bw = w - 60; g.fillStyle = '#39424f'; g.fillRect(30, dy, bw, h); g.fillStyle = '#4b5666'; g.fillRect(36, dy + 6, bw / 2 - 8, h); g.fillRect(30 + bw / 2 + 2, dy + 6, bw / 2 - 8, h);
      g.fillStyle = '#05070b'; rr(g, w / 2 - 52, 18, 104, 50, 8); g.fill(); text(g, String(o.floor), w / 2, 45, 44, '#ff9d3c', 800);
      g.fillStyle = 'rgba(255,255,255,.05)'; for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2); g.restore();
      text(g, `${o.id}`, 34, h - 25, 30, right && rv ? T.good : T.ink, 800); text(g, tr(L, 'Floor {0}', o.floor), w / 2 + 14, h - 25, 30, T.ink, 700);
      if (right && rv) { g.save(); g.translate(w / 2, h / 2 - 12); g.rotate(-0.2); g.globalAlpha = rv; rr(g, -66, -28, 132, 56, 10); g.fillStyle = T.bad; g.fill(); text(g, tr(L, 'FAKE'), 0, 2, 40, '#fff', 800); g.restore(); }
    },
    track(g, b, s) {
      const { T, data, show, stepT } = s, N = data.floors, dx = b.w / N, X = (f) => b.x + (f - 0.5) * dx, y = b.y + b.h * 0.5, fake = data.photos.find((f) => (f - data.start) % 3);
      if (show === 'threes') {
        [[`+${data.up}`, data.up / 3, T.accent2, '+'], [`\u2212${data.down}`, data.down / 3, T.accent, '\u2212']].forEach(([l, n, c, sg], r) => {
          const yy = b.y + b.h * (0.24 + 0.42 * r); text(g, l, b.x + 110, yy, 84, c, 800); text(g, '=', b.x + 235, yy, 64, T.ink, 700);
          for (let i = 0; i < n; i++) { const a = smooth((stepT - 0.4 - 0.25 * i - 0.5 * r) / 0.3), x = b.x + 300 + i * 190; if (a <= 0) continue; g.save(); g.globalAlpha *= a; rr(g, x, yy - 52, 168, 104, 24); g.fillStyle = hexA(c, 0.22); g.fill(); g.lineWidth = 3; g.strokeStyle = c; g.stroke(); text(g, `${sg}3`, x + 84, yy + 2, 60, T.ink, 800); g.restore(); }
        });
        return;
      }
      const path = data.demoPath, hop = 0.42, at = show === 'hops' ? (stepT - 0.5) / hop : 99, on = new Set(path.slice(0, Math.max(1, Math.floor(at) + 1)));
      const reach = (f) => (f - data.start) % 3 === 0;
      for (let f = 1; f <= N; f++) { const lit = show === 'hops' ? on.has(f) : reach(f), ph = data.photos.includes(f), r = lit ? 21 : 17;
        g.beginPath(); g.arc(X(f), y, r, 0, 7); g.fillStyle = lit ? T.good : hexA(T.ink, 0.16); g.fill(); text(g, String(f), X(f), y + 1.5, 23, lit ? T.card : hexA(T.ink, 0.85), 800);
        if (ph && show === 'fake') { const bad = f === fake; g.lineWidth = 5; g.strokeStyle = bad ? T.bad : T.accent2; g.beginPath(); g.arc(X(f), y, r + 9, 0, 7); g.stroke(); if (bad) { const p = 1 + 0.12 * Math.sin(stepT * 6); g.save(); g.translate(X(f), y - 104); g.scale(p, p); rr(g, -84, -36, 168, 72, 18); g.fillStyle = T.bad; g.fill(); text(g, tr(s.L, 'never'), 0, 2, 44, '#fff', 800); g.restore(); g.fillStyle = T.bad; g.beginPath(); g.moveTo(X(f) - 14, y - 66); g.lineTo(X(f) + 14, y - 66); g.lineTo(X(f), y - 44); g.fill(); } else text(g, tr(s.L, 'photo'), X(f), y + 62, 28, T.accent2, 700); } }
      if (show === 'hops') for (let i = 0; i < path.length - 1; i++) { const u = clamp(at - i); if (u <= 0) break; const a = X(path[i]), c = X(path[i + 1]), up = path[i + 1] > path[i], ht = (up ? -1 : 1) * Math.min(b.h * 0.36, Math.abs(c - a) * 0.42);
        g.globalAlpha = at - i > 2.5 ? 0.35 : 1; g.strokeStyle = up ? T.accent2 : T.accent; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); for (let q = 0; q <= 24; q++) { const v = (q / 24) * smooth(u), px = a + (c - a) * v, py = y + (up ? -26 : 26) + ht * 4 * v * (1 - v); q ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); g.globalAlpha = 1; }
    },
  },

  // ---------------- two security cameras, one unreliable clock ----------------
  cameras: {
    optionHeight: 84,
    draw(g, b, s) { (s.mode === 'question' ? this.screens : this.cases).call(this, g, b, s); },
    figure(g, x, y, h, col) { // hooded visitor silhouette
      g.fillStyle = col; g.beginPath(); g.arc(x, y - h * 0.82, h * 0.15, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - h * 0.2, y); g.quadraticCurveTo(x - h * 0.24, y - h * 0.62, x, y - h * 0.7); g.quadraticCurveTo(x + h * 0.24, y - h * 0.62, x + h * 0.2, y); g.fill();
    },
    screens(g, b, s) {
      const { T, data } = s, w = (b.w - 20) / 2, h = b.h - 78;
      data.cams.forEach((c, i) => {
        const x = b.x + i * (w + 20), walk = smooth((s.t % 6) / 2.2); g.save(); rr(g, x, b.y, w, h, 22); g.clip();
        const q = g.createLinearGradient(0, b.y, 0, b.y + h); q.addColorStop(0, '#16222c'); q.addColorStop(1, '#2c3f4b'); g.fillStyle = q; g.fillRect(x, b.y, w, h);
        g.fillStyle = '#0b1218'; g.fillRect(x + w * 0.6, b.y + 62, w * 0.24, h); g.fillStyle = '#41586a'; g.fillRect(x, b.y + h - 24, w, 24);
        this.figure(g, x + w * (0.18 + 0.34 * walk), b.y + h - 12, h * 0.62, c.color);
        g.fillStyle = 'rgba(255,255,255,.045)'; for (let y = 0; y < h; y += 7) g.fillRect(x, b.y + y, w, 2);
        g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x, b.y, w, 56); text(g, c.name, x + 20, b.y + 30, 30, '#dfeaf2', 700, 'left'); text(g, c.time, x + w - 20, b.y + 30, 42, '#fff', 800, 'right'); g.restore();
        g.lineWidth = 3; g.strokeStyle = hexA(c.color, 0.9); rr(g, x, b.y, w, h, 22); g.stroke();
      });
      rr(g, b.x, b.y + h + 14, b.w, 62, 18); g.fillStyle = hexA(T.accent, 0.16); g.fill(); para(g, s.vis.note, b.x + 16, b.y + h + 27, b.w - 32, 34, { color: T.ink, hi: T.accent, weight: 700, align: 'center', max: 1 });
    },
    cases(g, b, s) {
      const { T, data, show, stepT } = s, mm = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; }, f = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
      if (show === 'sync') {
        const y = b.y + b.h * 0.42; data.cams.forEach((c, i) => { const x = b.x + b.w * (i ? 0.78 : 0.22); rr(g, x - 150, y - 86, 300, 172, 24); g.fillStyle = hexA(c.color, 0.2); g.fill(); g.lineWidth = 3; g.strokeStyle = c.color; g.stroke(); text(g, c.name, x, y - 34, 34, T.ink, 700); text(g, tr(s.L, 'same flash'), x, y + 28, 38, T.accent, 800); });
        const a = 0.5 + 0.5 * Math.sin(stepT * 4); g.globalAlpha *= 0.55 + 0.45 * a; g.fillStyle = T.accent; g.beginPath(); const cx = b.x + b.w / 2; g.moveTo(cx + 12, y - 74); g.lineTo(cx - 34, y + 12); g.lineTo(cx - 4, y + 12); g.lineTo(cx - 14, y + 74); g.lineTo(cx + 34, y - 14); g.lineTo(cx + 4, y - 14); g.fill(); return;
      }
      const rows = data.cams.flatMap((c, i) => [1, -1].map((d) => { const t = data.cams.map((q, k) => mm(q.time) + (k === i ? d * data.error : 0)); return { l: tr(s.L, d > 0 ? '{0} runs slow' : '{0} runs fast', c.name), t, first: t[0] < t[1] ? 0 : 1 }; })), rh = Math.min(92, b.h / 4 - 10);
      rows.forEach((r, i) => {
        const a = show === 'cases' ? smooth((stepT - 0.4 - i * 0.75) / 0.35) : 1; if (a <= 0) return; const y = b.y + i * (rh + 10), c = data.cams[r.first]; g.save(); g.globalAlpha *= a; rr(g, b.x, y, b.w, rh, 20); g.fillStyle = hexA(T.ink, 0.08); g.fill();
        text(g, r.l, b.x + 24, y + rh / 2 + 1, 34, T.ink, 700, 'left'); r.t.forEach((v, k) => text(g, f(v), b.x + 470 + k * 118, y + rh / 2 + 1, 36, data.cams[k].color, 800));
        rr(g, b.x + b.w - 250, y + 10, 234, rh - 20, 16); g.fillStyle = c.color; g.fill(); text(g, tr(s.L, '{0} first', tr(s.L, c.who)), b.x + b.w - 133, y + rh / 2 + 1, 34, '#10131c', 800); g.restore();
      });
    },
  },

  // ---------------- two robots, a task list and a greedy rule ----------------
  schedule: {
    optionHeight: 84, optionRows: 1,
    draw(g, b, s) {
      const { T, data } = s, before = simulate(data, false), after = simulate(data, true);
      if (s.mode === 'question') {
        const rh = Math.min(50, (b.h - 170) / 5), nameW = b.w * 0.6; // task list, left to right: name, needs, minutes
        data.tasks.forEach((q, i) => {
          const y = b.y + i * rh, up = data.upgrade.task === q.id; if (up) { rr(g, b.x - 8, y + 2, b.w + 16, rh - 4, 14); g.fillStyle = hexA(T.accent, 0.17); g.fill(); }
          rr(g, b.x + 2, y + rh / 2 - 15, 30, 30, 9); g.fillStyle = q.color; g.fill(); text(g, String(i + 1), b.x + 17, y + rh / 2 + 1, 22, '#1d1420', 800); text(g, q.name, b.x + 48, y + rh / 2 + 1, 35, T.ink, 700, 'left');
          if (q.needs?.length) text(g, tr(s.L, 'after {0}', data.tasks.find((z) => z.id === q.needs[0]).short), b.x + nameW - 30, y + rh / 2 + 1, 32, T.accent2, 700);
          if (up) { text(g, `${q.min}`, b.x + b.w - 214, y + rh / 2 + 1, 35, hexA(T.ink, 0.6), 700); g.strokeStyle = T.bad; g.lineWidth = 4; g.beginPath(); g.moveTo(b.x + b.w - 232, y + rh / 2 + 10); g.lineTo(b.x + b.w - 196, y + rh / 2 - 10); g.stroke(); text(g, tr(s.L, '{0} min', data.upgrade.min), b.x + b.w - 8, y + rh / 2 + 1, 37, T.accent, 800, 'right'); }
          else text(g, tr(s.L, '{0} min', q.min), b.x + b.w - 8, y + rh / 2 + 1, 35, T.ink, 700, 'right');
        });
        this.gantt(g, { x: b.x, y: b.y + 5 * rh + 14, w: b.w, h: b.h - 5 * rh - 14 }, before, s, { label: 'Before', upto: 99, scale: 8 });
      } else {
        const h = (b.h - 24) / 2, sweep = (d) => clamp((s.stepT - d) / 2.6) * 9;
        this.gantt(g, { x: b.x, y: b.y, w: b.w, h }, before, s, { label: 'Before', upto: s.show === 'before' ? sweep(0.3) : 99, scale: 8, hot: s.show === 'before' ? data.long : null });
        if (s.show !== 'before') this.gantt(g, { x: b.x, y: b.y + h + 24, w: b.w, h }, after, s, { label: 'After', upto: s.show === 'after' ? Math.min(3, sweep(0.3) * 0.7) : s.show === 'late' ? 3 + clamp((s.stepT - 0.3) / 1.8) * 6 : 99, scale: 8, hot: s.show === 'late' ? data.long : null });
      }
    },
    gantt(g, b, R, s, { label, upto, scale, hot }) {
      const { T, data } = s, lx = 128, u = (b.w - lx - 8) / scale, top = 0, rh = (b.h - 34) / 2;
      text(g, tr(s.L, label), b.x, b.y + rh + 0, 32, T.ink, 800, 'left');
      for (let r = 0; r < 2; r++) { rr(g, b.x + lx, b.y + top + r * rh + 3, scale * u, rh - 6, 10); g.fillStyle = hexA(T.ink, 0.06); g.fill(); }
      for (const j of R.jobs) {
        if (j.t0 >= upto) continue; const q = data.tasks.find((z) => z.id === j.id), x = b.x + lx + j.t0 * u, w = (Math.min(upto, j.t1) - j.t0) * u, y = b.y + top + j.robot * rh + 3; if (w < 2) continue;
        g.save(); rr(g, x + 2, y, w - 4, rh - 6, 10); g.fillStyle = q.color; g.fill(); if (hot === j.id) { g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke(); } g.clip(); if (w > 60) text(g, q.short, x + w / 2, y + rh / 2 - 2, Math.min(30, rh * 0.62), '#1d1420', 800); g.restore();
      }
      for (let m = 0; m <= scale; m++) text(g, String(m), b.x + lx + m * u, b.y + 2 * rh + 18, 24, hexA(T.ink, 0.7), 600);
      if (upto >= R.end) { const x = b.x + lx + R.end * u; g.strokeStyle = T.accent; g.lineWidth = 5; g.beginPath(); g.moveTo(x, b.y - 4); g.lineTo(x, b.y + 2 * rh + 4); g.stroke(); const t = tr(s.L, '{0} min', R.end); font(g, 30, 800); const w = g.measureText(t).width + 26, left = R.end >= scale; rr(g, left ? x - w - 6 : x + 10, b.y + rh * 1.5 - 22, w, 44, 14); g.fillStyle = T.accent; g.fill(); text(g, t, left ? x - 6 - w / 2 : x + 10 + w / 2, b.y + rh * 1.5 + 1, 30, T.card, 800); }
    },
  },
};
