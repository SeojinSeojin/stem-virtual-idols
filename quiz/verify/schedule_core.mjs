// Greedy list scheduling, exactly as the board states it: whenever a robot is free it takes the first task on the list
// whose prerequisites are finished. Used by the drawing and by the check, so they show and prove the same schedule.
export function simulate(data, upgraded) {
  const T = data.tasks.map((q) => ({ ...q, min: upgraded && q.id === data.upgrade.task ? data.upgrade.min : q.min }));
  const end = {}, free = Array(data.robots).fill(0), jobs = []; let t = 0;
  while (jobs.length < T.length) {
    for (let r = 0; r < data.robots; r++) {
      if (free[r] > t) continue;
      const q = T.find((z) => end[z.id] === undefined && (z.needs || []).every((n) => end[n] !== undefined && end[n] <= t));
      if (q) { end[q.id] = t + q.min; free[r] = t + q.min; jobs.push({ id: q.id, robot: r, t0: t, t1: t + q.min }); }
    }
    if (jobs.length < T.length) { const nx = Object.values(end).filter((e) => e > t); if (!nx.length) throw new Error('schedule deadlock'); t = Math.min(...nx); }
  }
  return { jobs, end: Math.max(...Object.values(end)) };
}
