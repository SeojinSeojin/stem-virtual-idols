import assert from 'node:assert/strict';
import {Heap,stateAt} from '../src/web/src/gcgraph.mjs';
const h = stateAt(11);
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
