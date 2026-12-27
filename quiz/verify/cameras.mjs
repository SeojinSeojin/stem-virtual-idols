// Enumerate every world consistent with the clues: one of the two clocks is off by exactly `error` minutes, fast or slow.
export function check(p) {
  const mm = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; }, worlds = [];
  p.cams.forEach((_, wrong) => { for (const d of [p.error, -p.error]) { const t = p.cams.map((c, i) => mm(c.time) + (i === wrong ? d : 0)); worlds.push(t[0] === t[1] ? 'same' : t[0] < t[1] ? p.cams[0].who : p.cams[1].who); } });
  const kinds = [...new Set(worlds)];
  return { answers: [{ verdict: kinds.length === 1 ? kinds[0] : 'unknown' }], detail: `${worlds.length} consistent worlds: ${worlds.join(', ')}` };
}
