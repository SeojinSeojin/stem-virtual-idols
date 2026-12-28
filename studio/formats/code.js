// D. Programming quiz: a printed code listing on electric blue, big key-cap options, two members guessing underneath.
import { W, H, NAME, INK, clamp, out, back } from '../engine/core.js'; import { planRounds, acting, poseAt, checkRounds } from '../lib/quiz.mjs'; import { chars } from '../lib/time.mjs';
const C = { bg: '#1238C8', deep: '#0B1C5E', gold: '#FFC928', paper: '#FFFBEE', ink: '#111526', kw: '#1238C8', str: '#C2321E', num: '#0C7A5E', com: '#7C7A70' };
const KW = { python: /^(def|for|in|return|print|if|else|not|and|or|True|False|None|import|from|while|len|range)$/, js: /^(let|const|var|console|log|typeof|return|function|if|else|true|false|null)$/, git: /^(git|add|commit|push|echo|revert|reset|rm)$/ };
function tokens(line, lang) { const o = []; const re = /(#.*|\/\/.*)|("[^"]*"|'[^']*')|([A-Za-z_가-힣]+)|(\d+(?:\.\d+)?)|(\s+)|(.)/g; let m; while ((m = re.exec(line))) o.push([m[0], m[1] ? C.com : m[2] ? C.str : m[3] ? (KW[lang]?.test(m[3]) ? C.kw : C.ink) : m[4] ? C.num : C.ink]); return o; }
export default {
  validate(e) { const er = checkRounds(e.rounds); if (!e.cast?.length || e.cast.length > 2) er.push('cast: one or two members'); for (const [i, r] of (e.rounds || []).entries()) for (const l of (r.code || '').trimEnd().split('\n')) if (l.length > 30) er.push(`round ${i + 1}: code line longer than 30 characters cannot be read on a phone: ${l}`); return er; },
  compile(e) { const P = planRounds(e.rounds, { extra: (r) => (r.code || '').trimEnd().split('\n').reduce((s, l) => s + 0.35 + chars(l) / 26, 0) }), acts = Object.fromEntries(e.cast.map((m) => [m, acting(e.id, m, P.rounds)])); return { ...P, acts, sprites: Object.entries(acts).flatMap(([m, a]) => a.map((x) => `${m}/academy/${x.pose}.bust`)) }; },
  draw(p, t, ep) {
    const e = ep.spec, r = ep.rounds.findLast((x) => t >= x.t0), u = t - r.t0, done = t >= r.reveal; p.rect(0, 0, W, H, C.bg); p.rect(0, 1330, W, H - 1330, C.gold); p.poly([[0, 1330], [W, 1250], [W, 1340], [0, 1340]], C.gold);
    const Q = p.text(r.q, 60, 118, { f: 'do', s: r.code ? 84 : 92, c: '#FFFFFF', hl: C.gold, max: 960, bal: true, lines: 3, lh: 1.18, min: 60 }); let y = 118 + Q.h + 34;
    if (r.code) {
      const L = r.code.trimEnd().split('\n'), size = Math.min(56, 880 / (Math.max(...L.map((l) => l.length), 14) * 0.6)), lh = size * 1.52, h = L.length * lh + 56, s = out(u / 0.3); p.group({ x: (1 - s) * 80, a: s }, () => {
        p.rect(48, y, 984, h, C.paper, { sh: [14, 14, C.deep] }); p.rect(48, y, 74, h, C.gold);
        L.forEach((l, i) => { const yy = y + 28 + i * lh, hot = done && r.hot?.includes(i + 1); if (hot) p.rect(122, yy, 910, lh, '#FFE28A'); p.text(String(i + 1), 85, yy, { f: 'mono', s: Math.min(40, size), w: 700, c: C.ink, a: 'center', lh: lh / Math.min(40, size), role: 'deco' }); let x = 146; for (const [s1, c] of tokens(l, r.lang)) { if (s1.trim()) p.text(s1, x, yy, { f: 'mono', s: size, w: 700, c, lh: 1.52, max: 2000, role: 'deco' }); x += p.cw(s1, size); } });
      }); y += h + 44;
    } else y += 10;
    const n = r.options.length, m = Math.max(...r.options.map(chars)), cols = n === 3 && m <= 6 ? 3 : n !== 3 && m <= 10 ? 2 : 1, h = r.code ? 116 : 142, g = 22, w = (984 - (cols - 1) * g) / cols;
    r.options.forEach((o, i) => { const x = 48 + (i % cols) * (w + g), yy = y + Math.floor(i / cols) * (h + g), hit = done && i === r.answer, s = back((u - 0.25 - i * 0.07) / 0.25) * (hit ? 1 + 0.06 * Math.max(0, 1 - (t - r.reveal) / 0.3) : 1); if (s <= 0) return; p.group({ x: x + w / 2, y: yy + h / 2, s, a: done && !hit ? 0.38 : 1 }, () => { p.rect(-w / 2, -h / 2, w, h, hit ? C.gold : '#FFFFFF', { sh: [0, 12, C.deep], r: 8 }); p.text('ABCD'[i], -w / 2 + 48, 0, { f: 'han', s: 62, c: hit ? C.ink : C.bg, a: 'center', va: 'mid', role: 'deco' }); p.text(o, 40, 0, { f: /[가-힣]/.test(o) ? 'pre' : 'mono', s: 50, w: 800, c: C.ink, a: 'center', va: 'mid', max: w - 130, lines: 1, min: 34, role: hit ? 'answer' : 'text' }); }); });
    y += Math.ceil(n / cols) * (h + g) + 10;
    if (!done) { const f = clamp((r.reveal - t) / (r.reveal - r.think0)); p.rect(48, y + 8, 984, 22, C.deep); p.rect(48, y + 8, 984 * f, 22, C.gold); }
    else { const a = out((t - r.reveal - 0.15) / 0.25); p.group({ a, y: (1 - a) * 24 }, () => p.text(r.why, 48, y - 2, { bal: true, s: 50, w: 700, c: '#FFFFFF', hl: C.gold, max: 984, lines: 3, lh: 1.32, min: 42 })); }
    e.cast.forEach((m, i) => { const a = poseAt(ep.acts[m], t), x = e.cast.length === 1 ? 760 : [290, 790][i]; p.char(m, a.pose, { x, y: 1950, h: 700, since: t - a.t }); if (done && r.picks?.[m] !== undefined) { const s = back((t - r.reveal - 0.1) / 0.25), ok = r.picks[m] === r.answer; p.group({ x: x + (i ? 190 : -190), y: 1480, s, r: i ? 0.06 : -0.06 }, () => { p.rect(-74, -52, 148, 104, '#FFFFFF', { st: C.ink, lw: 6, r: 8 }); p.text('ABCD'[r.picks[m]], -26, 2, { f: 'han', s: 68, c: INK[m], a: 'center', va: 'mid', role: 'deco' }); p.text(ok ? 'O' : 'X', 34, 2, { f: 'han', s: 56, c: ok ? '#0C7A5E' : '#C2321E', a: 'center', va: 'mid', role: 'deco' }); }); } });
    if (ep.rounds.length > 1) ep.rounds.forEach((_, i) => p.circle(W - 60 - (ep.rounds.length - 1 - i) * 38, 86, 11, i <= r.i ? C.gold : null, { st: C.gold, lw: 4 }));
  },
};
