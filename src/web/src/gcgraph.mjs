// All times are absolute song seconds. Slots never move during tracing or sweep.
export class Heap {
  slots = Array(6).fill(null);
  edges = [];
  marked = [];
  allocate(slot, id) {
    if (!Number.isInteger(slot) || this.slots[slot] !== null || !id || id === 'Root' || this.slots.includes(id))
      throw Error('invalid allocation');
    this.slots[slot] = id;
  }
  link(a,b) {
    if (!b || !a || !this.slots.includes(b) || (a !== 'Root' && !this.slots.includes(a))) throw Error('invalid edge');
    this.edges.push([a,b]);
  }
  drop(a,b) { this.edges = this.edges.filter(([u,v]) => u !== a || v !== b); }
  trace() {
    const seen = new Set(['Root']), visits = [];
    for (const u of seen) for (const [a,b] of this.edges) {
      if (a !== u || seen.has(b)) continue;
      seen.add(b);
      visits.push([a,b]);
    }
    return visits;
  }
  collect() {
    this.marked = this.trace().map(e => e[1]);
    const dead = this.slots.filter(id => id && !this.marked.includes(id));
    this.slots = this.slots.map(id => dead.includes(id) ? null : id);
    this.edges = this.edges.filter(e => !e.some(id => dead.includes(id)));
    return dead;
  }
}
export const links = [['Root','A'],['A','B'],['Root','X'],['X','Y'],['Y','X'],['Root','Cache'],['Cache','L']];
// Collections the machine performs on screen: time and the slots it empties.
// Object A grows out of the heap on '태어나는' and is allocated when it is complete.
export const BIRTH = { from: 6.9, t: 7.86 };
export const SWEEPS = [{ t: 4, ids: { 0: 'P', 1: 'Q' } }, { t: 23.56, ids: { 2: 'X', 3: 'Y' } }];
// The cycle section first replays the moment Root lost X. Board and machine share this clock.
// It is timed so the link breaks on '끊기면'.
export const ROOT_CUT = 20.42;
export const isReplay = t => t >= 17.88 && t < 21.3;
export const viewTime = t => isReplay(t) ? 11.22 + (t - 17.88) * .4 / (ROOT_CUT - 17.88) + 1e-9 : t;
export function stateAt(t) {
  const h = new Heap();
  if (t < 6) {
    h.allocate(0,'P'); h.allocate(1,'Q'); h.link('P','Q');
    if (t < 2.95) h.link('Root','P');
    if (t >= 4) h.collect();
    return h;
  }
  ['A','B','X','Y','Cache','L'].forEach((id,i) => {
    if (t >= [BIRTH.t,8.52,8.58,8.64,8.7,10.1][i]) h.allocate(i,id);
  });
  links.forEach(([a,b],i) => { if (t >= 10.48 + i*.118) h.link(a,b); });
  if (t >= 11.62) h.drop('Root','X');
  if (t >= 23.56) h.collect();
  if (t >= 29.25) h.allocate(2,'C');
  if (t >= 29.85) h.allocate(3,'D');
  if (t >= 34.22) h.collect();
  h.unneeded = t >= 31.3;
  const start = t >= 32.5 ? 32.5 : 12.44;
  const step = start > 30 ? .36 : .59;
  const progress = (t-start)/step;
  const visits = h.trace();
  h.marked = visits.slice(0, Math.max(0,Math.floor(progress))).map(e => e[1]);
  if (visits[Math.floor(progress)]) h.pulse = [...visits[Math.floor(progress)], progress%1];
  return h;
}
