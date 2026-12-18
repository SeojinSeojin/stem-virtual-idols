// Seconds in the approved mix. Pure snapshots support scrubbing and chunked rendering.
export function gitState(f,t) {
  const p=(a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a)));
  const times=[[0,'base'],[7.19,'clone'],[8.06,'branch'],[10.28,'add'],[11.79,'commit'],
    [14.85,'push'],[15.55,'fetch'],[15.86,'beforePull'],[16.86,'pull'],[17.28,'fork'],[19.66,'resolved'],
    [21.42,'merge'],[21.92,'fork'],[23.08,'squash'],[23.5,'fork'],[25.04,'rebase'],
    [26.62,'merge'],[35.18,'revert'],[36.46,'final']];
  const state=times.filter(([a])=>a<=t).at(-1)[1];
  const variant=t<21.92?'merge':t<23.5?'squash':t<26.62?'rebase':'merge';
  const active=['A','D','B','C','E'];
  if (state==='merge'||t>=26.62) active.push('M');
  if (state==='squash') active.push('Q');
  if(variant==='rebase') for(const [i,x] of ['B2','C2','E2'].entries()) if(t>=24.0+i*.52)active.push(x);
  if(t>=35.18)active.push('R');
  const hashes=active.map(x=>f.ids[x]);
  const edges=hashes.flatMap(h=>f.parents[h].filter(v=>hashes.includes(v)).map(v=>[v,h]));
  return {state,refs:{...f.states[state].refs,...(state==="beforePull"&&t>=16.13?{"origin/main":f.ids.D}:{})},variant,active,edges,hashes,ids:f.ids,
    send:p(14.19,14.85),receive:p(14.90,15.55),integrate:p(16.13,16.86),
    combine:p(20.62,21.42),compress:p(22.18,23.08),replay:p(23.5,25.04),inverse:p(34.76,35.18)};
}
