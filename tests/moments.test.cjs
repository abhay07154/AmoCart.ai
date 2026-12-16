const test = require('node:test');
const assert = require('node:assert/strict');
const {representatives} = require('../static/moments.js');
test('short distinct shot survives repeated footage', () => {
  const features = Array.from({length:24}, (_,i) => [i===6 ? 250 : 0,0,0]);
  const ids = representatives(features,5);
  assert.ok(ids.includes(6));
  assert.equal(new Set(ids).size,5);
  assert.deepEqual(ids,[...ids].sort((a,b)=>a-b));
});
test('static footage gets evenly spaced bookmarks', () => {
  assert.deepEqual(representatives(Array(17).fill([42]),5),[0,4,8,12,16]);
  assert.deepEqual(representatives([[1],[2]],5),[0,1]);
});
