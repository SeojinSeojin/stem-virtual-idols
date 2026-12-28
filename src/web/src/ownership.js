// Who owns an object at time t, and how strongly a hand is committed to a contact. Pure functions (tested in tests/maze).
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export function ownerAt(prop, contacts, t) {
  let owner = prop.owner, grip = prop.grip || 'palm', last = null;
  for (const c of contacts.filter((k) => k.prop === prop.id && (k.kind === 'handoff' || k.kind === 'place')).sort((a, b) => a.tr - b.tr)) {
    if (t < c.tr) break;
    if (owner !== c.giver) throw new Error(`${prop.id}: ${c.giver} hands it over at ${c.tr}s but the owner is ${owner}`);
    if (c.kind === 'handoff') { owner = c.taker; grip = 'side'; } else { owner = c.at; grip = null; }
    last = c;
  }
  return { owner, grip, last };
}
// 0 free .. 1 on the target. The giver is already extended when the taker arrives; the taker starts a little later.
export function contactWeight(c, role, t) {
  const start = role === 'taker' ? c.t0 + (c.tm - c.t0) * 0.22 : c.t0, full = role === 'giver' ? c.t0 + (c.tm - c.t0) * 0.7 : c.tm;
  const back = role === 'giver' ? c.tr + 0.05 : c.tr;
  return smooth((t - start) / (full - start)) * (1 - smooth((t - back) / (c.t1 - back)));
}
