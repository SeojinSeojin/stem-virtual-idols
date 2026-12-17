import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gitState} from '../../src/web/src/gitgraph.mjs';
const read=k=>JSON.parse(fs.readFileSync('songs/05-git-story/'+k+'.json'));
const fixture=read('git'),board=read('storyboard'),f=fixture.ids;
const seek=t=>gitState(fixture,t);
const linear=Array.from({length:1296},(_,i)=>seek(i/30));
for(let j=0;j<1296;j++){
  const i=j*853%1296, g=seek(i/30);
  assert.deepEqual(g,linear[i]);
  assert.equal(board.shots.filter(s=>i>=Math.round(s.t0*30)&&i<Math.round(s.t1*30)).length,1);
  for(const [a,b] of g.edges)assert(fixture.parents[b].includes(a));
}
for(const [t,k,len] of [[21.6,'M',2],[23.29,'Q',1],[25.17,'E2',1],[36,'R',1]]){
  const g=seek(t);
  assert.equal(g.edges.filter(([a,b])=>b===f[k]).length,len);
  assert(g.hashes.includes(f.E));
}
assert.deepEqual(seek(20.63).edges,seek(22).edges);
assert.deepEqual(seek(22).edges,seek(23.6).edges);
assert.equal(seek(15.6).refs.feature,f.local);
assert.equal(seek(15.6).refs['origin/feature'],f.E);
assert.equal(seek(16.95).refs.feature,f.P);
assert.equal(seek(36.9).refs['origin/main'],f.R);
for(const {t} of read('cast').wardrobe.changes)assert(board.shots.some(s=>s.t0===t));
assert(board.shots.every(s=>s.cam.p));
console.log('PASS · 1296 scrambled seeks, fixture edges, common forks, transfer refs, wardrobe cuts, independent cameras');

// Compare actual HUD draw commands in both layouts at arbitrary seek positions.
const src=fs.readFileSync('src/web/src/hud_git.js','utf8');
const {gitHUD}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
function draw(i,tall){
  const log=[];
  const ctx=new Proxy({},{
    get(target,key){return (...v)=>{
      assert(v.every(x=>typeof x!=='number'||Number.isFinite(x)));
      log.push([key,...v]);
      if(key==='createLinearGradient')return {addColorStop(...args){log.push(args)}};
    }},
    set(target,key,val){log.push([key,val]);return true}
  });
  const shot=board.shots.find(s=>s.t0<=i/30 && s.t1>i/30);
  gitHUD({ctx,W:tall?540:960,H:tall?960:540,git:fixture,gitFrame:seek(i/30)},shot,i/30);
  return JSON.stringify(log);
}
for(const tall of [true,false]){
  const reference=linear.map((_,i)=>draw(i,tall));
  for(let j=0;j<1296;j++){
    const i=j*853%1296;
    assert.equal(draw(i,tall),reference[i]);
  }
  for(const [t,key] of [[12.26,'E'],[15.61,'E'],[17.08,'P'],[26.22,'C2'],[39.79,'R']]){
    assert(reference[Math.round(30*t)].includes(f[key]));
  }
}
console.log('PASS · both orientations, 2592 HUD command lists repeat on seek and show fixture IDs');
