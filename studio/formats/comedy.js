// B. Personality comedy in the manner of Korean variety shows: one situation in the strip on top, staged shots, fat hand-cut captions.
import { W, H, out, back, clamp } from '../engine/core.js'; import { planPage, drawPage, shotSprites, shotCues } from '../engine/shot.js'; import { SKIN } from '../engine/sets.js'; import { read, r2 } from '../lib/time.mjs';
const THEME = {
  cherry: { strip: '#E1283F', ink: '#FFF6E6', skin: { a: '#BFE3EE', c: '#E1283F', wall: '#FFF2DA', b: '#BFE3EE' }, cap: '#FFFFFF', hl: '#FFD93B' }, cobalt: { strip: '#1E46C2', ink: '#FFF6E6', skin: { a: '#F6D032', c: '#1E46C2', wall: '#FFF7DF', b: '#F6D032', wall2: '#E9C34A', floor: '#D7864E' }, cap: '#FFE14A', hl: '#FFFFFF' },
  lemon: { strip: '#F8D51E', ink: '#151515', skin: { a: '#1E46C2', c: '#F8D51E', wall: '#FBF3DE', b: '#9CCFE8', floor: '#C96F4B' }, cap: '#FFFFFF', hl: '#F8D51E' }, forest: { strip: '#1F5B47', ink: '#F8EBD0', skin: { a: '#F0826A', c: '#1F5B47', wall: '#F3E4C4', b: '#CFE3C8', wall2: '#DDB877', floor: '#B4754B' }, cap: '#FFF1D2', hl: '#FFB19C' },
};
const TOP = 300;
export default {
  validate(e) { const er = []; if (!THEME[e.theme]) er.push(`theme "${e.theme}"`); if (!e.situation) er.push('situation missing'); if ((e.scenes || []).length < 3) er.push('needs at least 3 scenes'); return er; },
  compile(e) { let t = 0; const pages = e.scenes.map((s) => { const q = planPage(s, t, e.outfit || 'casual'); t = q.t1; return q; }), shots = pages.flatMap((x) => x.shots); return { duration: r2(Math.max(t, read(e.situation) + 1) + 0.5), pages, sprites: [...new Set(shots.flatMap(shotSprites))], cues: shots.flatMap(shotCues), answers: [] }; },
  draw(p, t, ep) {
    const e = ep.spec, T = THEME[e.theme], look = { skin: { ...SKIN.pop, ...T.skin }, bubble: { fill: '#FFFFFF', ink: '#151515', lw: 6, r: 26 }, capFill: T.cap, capHl: T.hl, capInk: '#151515', accent: '#E1283F', hot: '#FFE14A', gutter: 16, lw: 10 };
    const q = ep.pages.findLast((x) => t >= x.t0); p.rect(0, 0, W, H, '#151515'); drawPage(p, t, q, [0, TOP, W, H - TOP], look);
    p.rect(0, 0, W, TOP, T.strip); p.rect(0, TOP - 10, W, 10, '#151515'); p.text(e.situation, 540, 196, { f: 'han', s: 82, c: T.ink, a: 'center', va: 'mid', max: 960, lines: 2, bal: true, lh: 1.14, role: 'title', min: 54 });
  },
};
