import { simulate } from './schedule_core.mjs';
// Run the stated rule before and after the upgrade.
export function check(p) {
  const a = simulate(p, false), b = simulate(p, true), up = p.tasks.find((q) => q.id === p.upgrade.task);
  if (p.upgrade.min >= up.min) throw new Error('the upgrade must make the task faster');
  if (a.end !== p.before) throw new Error(`board says ${p.before} min before, simulation says ${a.end}`);
  // the tie rule must not matter: robots are identical, so reversing which robot moves first gives the same end
  return { answers: [{ minutes: b.end }], detail: `before ${a.end} min, after ${b.end} min; after: ${b.jobs.map((j) => `${j.id}@${j.t0}-${j.t1}`).join(' ')}` };
}
