// Who owns an object at time t, and how strongly a hand is committed to a contact. Pure functions (tested in tests/maze).
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export function ownerAt(prop, contacts, t) {
  let owner = prop.owner, grip = prop.grip || 'palm', last = null;
  for (const c of contacts.filter((k) => k.prop === prop.id && (k.kind === 'handoff' || k.kind === 'place' || k.kind === 'take')).sort((a, b) => a.tr - b.tr)) {
    if (t < c.tr) break;
    if (c.kind === 'take') { // out of a holder at a fixed position, into a hand
      if (JSON.stringify(owner) !== JSON.stringify(c.at)) throw new Error(`${prop.id}: ${c.taker} takes it from ${c.at} at ${c.tr}s but the owner is ${owner}`);
      owner = c.taker; grip = c.grip || 'side'; last = c; continue;
    }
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
// Machines driven by a hand ('press' | 'lever'): the mesh and the wrist goal read the same value, so they cannot drift apart.
// 0 at rest .. 1 fully pressed / pulled. A button springs back when the hand leaves; a lever stays where it was pulled.
export function deviceState(c, t) {
  if (c.kind === 'lever') return smooth((t - c.tm) / (c.tr - c.tm));
  return smooth((t - c.tm) / 0.09) * (1 - smooth((t - c.tr) / 0.16));
}
// lever knob for a pivot, length and swing (radians from vertical, about the x axis; + = toward +z)
export function leverKnob(c, t) { const a = c.a0 + (c.a1 - c.a0) * deviceState(c, t); return [c.pivot[0], c.pivot[1] + Math.cos(a) * c.len, c.pivot[2] + Math.sin(a) * c.len, a]; }
