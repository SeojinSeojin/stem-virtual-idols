import assert from 'node:assert/strict';
import {Heap,stateAt} from '../src/web/src/gcgraph.mjs';
const h = stateAt(11.35);
assert.throws(()=>h.allocate(1,'E'));
assert.throws(()=>h.link('A','Z'));
assert.deepEqual(h.collect(),[]);
assert.equal(h.marked.length,6);
h.drop('Root','X');
assert.equal(h.slots[2],'X');
assert.deepEqual(h.collect(),['X','Y']);
assert.deepEqual(h.slots,['A','B',null,null,'Cache','L']);
assert.deepEqual(h.slots,stateAt(24).slots);
assert.deepEqual(stateAt(30).slots.slice(2,4),['C','D']);
assert.deepEqual(stateAt(35).slots,h.slots);
assert.deepEqual(stateAt(35).marked,['A','Cache','B','L']);
const end=stateAt(38);
assert.equal(end.slots[5],'L');
assert.deepEqual(end.collect(),[]);
end.drop('Cache','L');
assert.equal(end.slots[5],'L');
assert.deepEqual(end.collect(),['L']);
const g=new Heap();
g.allocate(0,'A'); g.allocate(1,'B'); g.link('Root','A'); g.link('B','A');
assert.deepEqual(g.collect(),['B']);
const frames=Array.from({length:1163},(_,i)=>stateAt(i/30));
for(let i=1162;i>=0;i--){
  const f=stateAt(i/30);
  assert.deepEqual(f,frames[i]);
  for(const [a,b] of f.edges) assert.ok((a==='Root'||f.slots.includes(a))&&f.slots.includes(b));
  for(const id of f.marked) assert.ok(f.trace().some(e=>e[1]===id));
}
console.log('PASS 1163 frames, directed traversal, cycle, reuse, retention and later collection');
// Check each interval the editor exposes, including the cycle replay.
assert.deepEqual(stateAt(2.9).trace(),[['Root','P'],['P','Q']]);
assert.deepEqual(stateAt(3.9).slots.slice(0,2),['P','Q']);
assert.ok(stateAt(4).slots.every(x=>x===null));
assert.ok(stateAt(7.85).slots.every(x=>x===null));
assert.equal(stateAt(7.86).slots[0],'A');
assert.equal(stateAt(11.61).edges.length,7);
assert.deepEqual(stateAt(11.62).edges.filter(([a])=>a==='X'||a==='Y'),[['X','Y'],['Y','X']]);
assert.deepEqual(stateAt(12.6).pulse.slice(0,2),['Root','A']);
assert.deepEqual(stateAt(13.2).marked,['A']);
assert.deepEqual(stateAt(14).marked,['A','Cache']);
assert.deepEqual(stateAt(15).marked,['A','Cache','B','L']);
assert.deepEqual(stateAt(23.55).slots.slice(2,4),['X','Y']);
assert.deepEqual(stateAt(23.56).slots.slice(2,4),[null,null]);
assert.deepEqual(stateAt(33.8).pulse.slice(0,2),['Cache','L']);
assert.ok(stateAt(34.3).unneeded && stateAt(34.3).marked.includes('L'));
assert.ok(stateAt(38.76).trace().some(([,v])=>v==='L'));
assert.throws(()=>new Heap().allocate(0,'Root'));
assert.throws(()=>stateAt(11.35).link('Root','Root'));
console.log('PASS timed allocation, detach, traversal, sweep, retention and hypothetical release');
for (let n=1035; n<=1162; n++) {
  const h=stateAt(n/30);
  assert.ok(h.unneeded && h.marked.includes('L'));
  assert.deepEqual(h.trace().filter(e=>['Cache','L'].includes(e[1])),[['Root','Cache'],['Cache','L']]);
}
console.log('PASS unresolved ending stays marked through last frame');
