// A. Idol group chat. The upper part is the messenger, the lower part shows the member whose phone it is, reacting live.
import { clamp, ramp, out, back, lerp, NAME, INK, W } from '../engine/core.js'; import { read, r2, chars } from '../lib/time.mjs'; import { poseOf, wear } from '../sprites.mjs'; import { drawSet, SKIN } from '../engine/sets.js';
const THEME = {
  ice: { bg: '#BFE1EA', head: '#FFF6E3', mine: '#F5D21F', low: '#1E4FBF', lowInk: '#FFFFFF' }, lemon: { bg: '#F7DC4B', head: '#FFFFFF', mine: '#1F49B6', mineInk: '#FFFFFF', low: '#E33D3D', lowInk: '#FFFFFF' },
  coral: { bg: '#F58B73', head: '#FFF3E2', mine: '#1D4D3E', mineInk: '#FFFFFF', low: '#F3DFB8', lowInk: '#161616' }, green: { bg: '#2C6A53', head: '#F6E9D0', mine: '#F7C64B', low: '#F0E0C2', lowInk: '#161616', sys: '#FFFFFF' },
  night: { bg: '#17245A', head: '#F7F2E4', mine: '#FFC93A', low: '#2F78F0', lowInk: '#FFFFFF', sys: '#FFFFFF' }, cherry: { bg: '#E2394E', head: '#FFF5E9', mine: '#BFE6F2', low: '#BFE6F2', lowInk: '#161616', sys: '#FFFFFF' },
};
const TOP = 236, BOT = 1118, SIZE = 47, MAXW = 640, OUT = 'casual', C = (m) => wear(OUT, m);
export default {
  validate(e) { const er = []; if (!THEME[e.theme]) er.push(`theme "${e.theme}"`); if (!NAME[e.pov]) er.push('pov must be a member'); for (const [i, s] of (e.script || []).entries()) { if (!Object.keys(s).some((k) => ['say', 'draft', 'sticker', 'photo', 'sys', 'react', 'cut', 'think', 'wait'].includes(k))) er.push(`script ${i}: nothing to do`); if (s.who && !NAME[s.who]) er.push(`script ${i}: who "${s.who}"`); if (s.say && chars(s.say) > 46) er.push(`script ${i}: message longer than 46 characters`); if (s.say && !s.who) er.push(`script ${i}: message without a sender`); } if ((e.script || []).length < 8) er.push('a chat needs at least 8 beats'); return er; },
  compile(e) {
    const items = [], reacts = [{ t: 0, pose: poseOf(e.mood || 'neutral', OUT) }], thinks = [], cuts = [], cues = [], drafts = []; let t = 0, first = true, busy = 0;
    for (const s of e.script) {
      const mine = s.who === e.pov; let hold = 0;
      if (s.wait) t += s.wait;
      if (s.say || s.sticker || s.photo) {
        const len = s.say || '', ty = first ? 0 : s.fast ? 0.12 : mine ? clamp(chars(len) * 0.06, 0.45, 1.5) : clamp(0.3 + chars(len) * 0.035, 0.5, 1.25); const at = r2(Math.max(t, busy + ty));
        const it = { t: at, who: s.who, mine, say: s.say, sticker: s.sticker && poseOf(s.sticker, OUT), photo: s.photo, ty: at - ty, unread: s.unread, big: s.big }; items.push(it); if (mine && s.say && !s.fast) drafts.push({ t0: at - ty, t1: at, text: s.say, sent: true });
        cues.push({ t: at, name: 'pop', midi: { seol: 79, bomi: 84, haeon: 76, yul: 74 }[s.who], g: mine ? 0.5 : 0.62 }); hold = s.say ? read(s.say) * (s.fast ? 0.8 : 0.92) : 1.5; busy = at; t = at + hold; first = false;
      }
      if (s.sys) { items.push({ t: r2(t), sys: s.sys }); cues.push({ t: r2(t), name: 'thump', g: 0.5 }); busy = t; t += read(s.sys); }
      if (s.draft) { const w = clamp(chars(s.draft) * 0.07, 0.5, 1.8), a = r2(t); drafts.push({ t0: a, t1: a + w, t2: a + w + read(s.draft) * 0.6, t3: a + w + read(s.draft) * 0.6 + 0.35, text: s.draft }); for (let i = 0; i < w; i += 0.12) cues.push({ t: a + i, name: 'tick', midi: 74, g: 0.16 }); t = a + w + read(s.draft) * 0.6 + 0.5; busy = t; }
      if (s.react) reacts.push({ t: r2(items.length ? Math.max(items[items.length - 1].t + 0.18, s.say || s.sticker || s.sys || s.photo ? 0 : t) : t), pose: poseOf(s.react, OUT) });
      if (s.think) { const a = r2(s.say || s.sticker || s.sys || s.photo ? items[items.length - 1].t + 0.35 : t); thinks.push({ t: a, text: s.think }); t = Math.max(t, a + read(s.think) + 0.1); }
      if (s.cut) { const d = read(s.cut.text) + 0.5, a = r2(t); cuts.push({ t0: a, t1: r2(a + d), ...s.cut, pose: poseOf(s.cut.pose, OUT) }); cues.push({ t: a, name: 'thump', g: 0.8 }, { t: a, name: 'whoosh', g: 0.5 }); t = a + d; busy = t; }
    }
    thinks.forEach((x, i) => { x.t1 = Math.min(thinks[i + 1]?.t ?? 1e9, x.t + read(x.text) + 1.6); });
    const duration = r2(t + 1.3), sprites = new Set(['seol', 'bomi', 'haeon', 'yul'].map((m) => `${m}/soft/smile.face`)); for (const r of reacts) sprites.add(`${e.pov}/${C(e.pov)}/${r.pose}.bust`); for (const i of items) if (i.sticker) sprites.add(`${i.who}/${C(i.who)}/${i.sticker}.bust`); for (const c of cuts) sprites.add(`${c.who}/${C(c.who)}/${c.pose}.face`);
    return { duration, items, reacts, thinks, cuts, drafts, cues, sprites: [...sprites], answers: [] };
  },
  draw(p, t, ep) {
    const e = ep.spec, T = THEME[e.theme], ink = '#161616'; p.rect(0, 0, W, 1920, T.bg);
    // heights first, then place everything from the bottom up
    const seen = ep.items.filter((i) => i.t <= t), rows = []; let y = 0;
    seen.forEach((it, i) => {
      const prev = seen[i - 1], cont = prev && prev.who === it.who && !prev.sys && !it.sys, gap = i ? (it.sys || prev?.sys ? 26 : cont ? 14 : 30) : 0; let h, L;
      if (it.sys) { L = p.text(it.sys, 0, 0, { s: 36, w: 600, max: 820, dry: true }); h = L.h + 16; } else if (it.say) { L = p.text(it.say, 0, 0, { s: it.big ? 74 : SIZE, w: 600, max: MAXW, lh: 1.28, bal: true, dry: true }); h = L.h + 36; } else if (it.photo) h = 96 + it.photo.lines.length * 46; else h = 300;
      const name = !it.mine && !it.sys && !cont ? 46 : 0, u = out((t - it.t) / 0.22); rows.push({ it, y: y + gap * u, h, name, L, cont, u }); y += (gap + h + name) * u;
    });
    const typing = ep.items.find((i) => !i.mine && !i.sys && i.ty < t && i.t > t && t - i.ty > 0.02), off = BOT - 34 - y - (typing ? 92 : 0);
    p.group({ clip: [0, TOP, W, BOT - TOP] }, () => {
      const base = y < BOT - TOP - 90 ? TOP + 30 : off;
      for (const r of rows) {
        const Y = base + r.y; if (Y + r.h + r.name < TOP - 60) continue; const { it } = r, s = 0.86 + 0.14 * back((t - it.t) / 0.24);
        if (it.sys) { p.text(it.sys, W / 2, Y + 8, { s: 36, w: 600, c: T.sys || ink, a: 'center', max: 820 }); continue; }
        if (!it.mine && !r.cont) { p.avatar(it.who, 40, Y, 104); p.rect(40, Y, 104, 104, null, { st: ink, lw: 5, r: 29 }); p.text(NAME[it.who], 170, Y - 6, { s: 36, w: 700, c: T.sys || ink }); }
        const bw = it.say ? r.L.w + 56 : it.photo ? 620 : 0, x = it.mine ? 1036 - bw : 168, by = Y + r.name;
        p.group({ x: it.mine ? 1036 : 168, y: by, s }, () => {
          const X = it.mine ? -bw : 0, fill = it.mine ? T.mine : '#FFFFFF';
          if (it.sticker) p.group({ clip: [it.mine ? -330 : 0, -70, 330, 370] }, () => p.char(it.who, it.sticker, { x: it.mine ? -170 : 170, y: 440, h: 560, outfit: C(it.who), outline: '#FFFFFF', olw: 22, still: 'open', since: t - it.t }));
          else if (it.photo) { p.rect(X, 0, bw, r.h, '#FFFDF4', { st: ink, lw: 5 }); p.rect(X, 0, bw, 62, it.photo.bar || '#1F49B6'); p.text(it.photo.title, X + 24, 8, { s: 34, w: 700, c: '#FFFFFF', max: bw - 48, lines: 1 }); it.photo.lines.forEach((l, i) => p.text(l.replace(/^!/, ''), X + 24, 78 + i * 46, { f: 'mono', s: 34, w: 600, c: /^!/.test(l) ? '#D0202E' : ink, max: bw - 44, lines: 1 })); }
          else { p.g.beginPath(); p.g.roundRect(X, 0, bw, r.h, it.mine ? [20, r.cont ? 20 : 2, 20, 20] : [r.cont ? 20 : 2, 20, 20, 20]); p.g.fillStyle = fill; p.g.fill(); p.g.lineWidth = 5; p.g.strokeStyle = ink; p.g.stroke(); p.text(it.say, X + 28, 18, { s: it.big ? 74 : SIZE, w: 600, c: it.mine ? T.mineInk || ink : ink, max: MAXW, lh: 1.28, bal: true }); }
        });
        if (it.unread && t - it.t > 0.3) p.text(String(it.unread), it.mine ? 1036 - bw - 16 : 168 + bw + 16, by + r.h - 42, { s: 32, w: 800, c: T.sys || '#C2202E', a: it.mine ? 'right' : 'left', role: 'deco' });
      }
      if (typing) { const Y = base + y + 26; p.avatar(typing.who, 40, Y, 70); p.rect(40, Y, 70, 70, null, { st: ink, lw: 4, r: 20 }); p.rect(128, Y, 128, 66, '#FFFFFF', { st: ink, lw: 5, r: 20 }); for (let i = 0; i < 3; i++) p.circle(164 + i * 28, Y + 33 - 8 * Math.max(0, Math.sin(t * 9 - i * 0.9)), 8, ink); }
    });
    // room header
    p.rect(0, 0, W, TOP - 8, T.head); p.rect(0, TOP - 8, W, 8, ink); p.text(e.room.name, 44, 128, { f: 'do', s: 62, c: ink, max: 860, lines: 1, min: 40 }); p.text(e.clock || '', 1036, 142, { s: 38, w: 700, c: ink, a: 'right', role: 'deco' });
    // the phone's owner
    const low = 1206; p.rect(0, low, W, 1920 - low, T.low); p.dots(0, low + 330, W, 1920 - low - 330, 'rgba(0,0,0,.13)', { gap: 30, r0: 0, r1: 12 });
    const ri = ep.reacts.findLastIndex((r) => r.t <= t), R = ep.reacts[ri], th = ep.thinks.find((x) => t >= x.t && t < x.t1); p.char(e.pov, R.pose, { x: th ? lerp(540, 310, out((t - th.t) / 0.25)) : ep.thinks.some((x) => t >= x.t1 && t < x.t1 + 0.3) ? lerp(310, 540, ramp(t, ep.thinks.find((x) => t >= x.t1 && t < x.t1 + 0.3).t1, ep.thinks.find((x) => t >= x.t1 && t < x.t1 + 0.3).t1 + 0.3)) : 540, y: e.pov === 'bomi' ? 2090 : 1960, h: e.pov === 'bomi' ? 980 : 900, outfit: C(e.pov), since: t - R.t });
    if (th) p.group({ x: 560, y: 1290, s: back((t - th.t) / 0.25) }, () => { const L = p.text(th.text, 0, 0, { f: 'pen', s: 74, c: T.lowInk, max: 440, lh: 1.08, lines: 4, min: 60 }); p.poly([[0, L.h + 16], [Math.min(420, L.w), L.h + 8]], null, { st: T.lowInk, lw: 5, open: true }); });
    // input bar with what the owner is typing (and deleting)
    p.rect(0, BOT, W, low - BOT, '#FFFFFF'); p.rect(0, BOT, W, 6, ink); p.rect(0, low - 6, W, 6, ink); const d = ep.drafts.find((x) => t >= x.t0 && t < (x.t3 ?? x.t1)); const bl = Math.floor(t * 2) % 2 ? '|' : '';
    if (d) { const n = d.text.length, k = d.sent || t < d.t1 ? ((t - d.t0) / (d.t1 - d.t0)) * (n + 1) : t < d.t2 ? n : n * (1 - (t - d.t2) / (d.t3 - d.t2)); p.text(d.text, 44, BOT + 18, { s: 42, w: 600, c: ink, max: 850, lines: 1, min: 34, typed: Math.max(0, k), role: 'draft' }); } else p.rect(44, BOT + 24, 5, 44, bl ? ink : '#FFFFFF');
    p.poly([[968, BOT + 20], [1034, BOT + 47], [968, BOT + 74], [982, BOT + 47]], d ? '#1F49B6' : '#B9B9B9');
    // full-screen reaction cut
    const c = ep.cuts.find((x) => t >= x.t0 && t < x.t1); if (c) { const u = out((t - c.t0) / 0.16); drawSet(p, c.set || 'speed', 0, 0, W, 1920, { ...SKIN.pop, light: '#FFFFFF', c: T.mine }); p.char(c.who, c.pose, { x: 540, y: 1990, h: lerp(1750, 1650, u) + 40 * (t - c.t0), view: 'face', outfit: C(c.who), talk: c.talk, since: t - c.t0 }); p.text(c.text, 540, 330, { f: 'han', s: 118, c: '#FFFFFF', stroke: [ink, 13], a: 'center', max: 940, va: 'mid', lines: 3, bal: true, lh: 1.14 }); }
  },
};
