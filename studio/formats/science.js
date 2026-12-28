// E. Science and maths intuition as a printed magazine page: serif question, a living diagram, options like exam lines.
import { W, H, NAME, INK, clamp, out, back } from '../engine/core.js'; import { VIZ } from '../engine/viz.js'; import { planRounds, acting, poseAt, checkRounds } from '../lib/quiz.mjs';
const PAPER = { beige: '#F4E8CF', ice: '#DDEBEA', cream: '#FFF6E2' }, G = '#1D4D3B', CO = '#E85D45', K = '#17231D';
export default {
  validate(e) { const er = checkRounds(e.rounds); if (!PAPER[e.paper]) er.push(`paper "${e.paper}"`); for (const r of e.rounds || []) { if (!VIZ[r.viz]) er.push(`diagram "${r.viz}"`); if (!r.given) er.push('given: state the assumption on screen'); } if (e.cast?.length !== 1) er.push('cast: one member'); return er; },
  compile(e) { const P = planRounds(e.rounds, { extra: () => 1.6, last: 1.6 }), acts = { [e.cast[0]]: acting(e.id, e.cast[0], P.rounds) }; return { ...P, acts, sprites: acts[e.cast[0]].map((x) => `${e.cast[0]}/soft/${poseSoft(x.pose)}.bust`) }; },
  draw(p, t, ep) {
    const e = ep.spec, r = ep.rounds.findLast((x) => t >= x.t0), u = t - r.t0, v = t - r.reveal, done = v >= 0, m = e.cast[0]; p.rect(0, 0, W, H, PAPER[e.paper]); p.rect(0, 0, 22, H, G);
    const Q = p.text(r.q, 72, 112, { f: 'ser', s: 78, c: K, hl: CO, bal: true, max: 950, lines: 3, lh: 1.24, min: 56 }), g = p.text(r.given, 72, 112 + Q.h + 12, { s: 40, w: 600, c: G, max: 940, lines: 2 }); let y = 112 + Q.h + g.h + 40; p.line(72, y, 1030, y, K, 4, { cap: 'butt' });
    const n = r.options.length, rh = 92, oy = 1420 - n * rh; p.group({ clip: [22, y + 2, W - 22, oy - y - 4] }, () => VIZ[r.viz](p, u, v, [72, y + 26, 958, oy - y - 60])); p.line(72, oy, 1030, oy, K, 4, { cap: 'butt' });
    r.options.forEach((o, i) => { const yy = oy + i * rh, hit = done && i === r.answer; if (hit) p.rect(72, yy, 958 * out(v / 0.25), rh, CO); p.group({ a: done && !hit ? 0.4 : 1 }, () => { p.circle(116, yy + rh / 2, 25, null, { st: hit ? '#FFFFFF' : K, lw: 5 }); p.text(String(i + 1), 116, yy + rh / 2, { s: 34, w: 800, c: hit ? '#FFFFFF' : K, a: 'center', va: 'mid', role: 'deco' }); p.text(o, 172, yy + rh / 2, { s: 50, w: 700, c: hit ? '#FFFFFF' : K, va: 'mid', max: 820, lines: 1, role: hit ? 'answer' : 'text' }); }); p.line(72, yy + rh, 1030, yy + rh, K, i === n - 1 ? 4 : 2, { cap: 'butt' }); });
    p.poly([[560, H], [1080, H], [1080, 1470], [820, 1440]], done ? CO : G); const a = poseAt(ep.acts[m], t); p.char(m, poseSoft(a.pose), { x: 838, y: 1950, h: 590, outfit: 'soft', since: t - a.t, talk: done && v < 2.5 });
    if (!done) { const f = clamp((r.reveal - t) / (r.reveal - r.think0)), c = 'ABC'; p.circle(150, 1515, 58, null, { st: '#C9BD9F', lw: 14 }); p.circle(150, 1515, 58, null, { st: CO, lw: 14, a0: -Math.PI / 2, a1: -Math.PI / 2 + Math.PI * 2 * f }); p.text(String(Math.ceil(Math.min(r.reveal - t, r.reveal - r.think0))), 150, 1515, { f: 'han', s: 62, c: K, a: 'center', va: 'mid', role: 'deco' }); }
    else p.group({ a: out((v - 0.2) / 0.25) }, () => p.text(r.why, 72, 1436, { s: 42, w: 700, c: K, hl: CO, max: 560, lines: 4, lh: 1.28, min: 40 }));
  },
};
import { SETS } from '../sprites.mjs'; import { poseOf } from '../sprites.mjs'; const poseSoft = (q) => poseOf(q, 'soft');
