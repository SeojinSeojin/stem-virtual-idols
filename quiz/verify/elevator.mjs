// Breadth-first search over every floor the elevator can reach without leaving the building.
export function check(p) {
  const seen = new Set([p.start]), q = [p.start];
  while (q.length) { const f = q.shift(); for (const n of [f + p.up, f - p.down]) if (n >= 1 && n <= p.floors && !seen.has(n)) { seen.add(n); q.push(n); } }
  for (let i = 1; i < p.demoPath.length; i++) { const d = p.demoPath[i] - p.demoPath[i - 1]; if ((d !== p.up && d !== -p.down) || !seen.has(p.demoPath[i])) throw new Error(`demoPath step ${i} is not a legal press`); }
  if (p.demoPath[0] !== p.start) throw new Error('demoPath must begin at the start floor');
  if ([...seen].some((f) => (f - p.start) % 3)) throw new Error('the stated invariant (steps of 3) is false');
  if ([...seen].some((f) => !p.demoPath.includes(f))) throw new Error('demoPath should visit every reachable floor');
  const bad = p.photos.filter((f) => !seen.has(f));
  return { answers: bad.map((f) => ({ floor: f })), detail: `reachable floors: ${[...seen].sort((a, b) => a - b).join(', ')}; impossible photos: ${bad.join(', ')}` };
}
