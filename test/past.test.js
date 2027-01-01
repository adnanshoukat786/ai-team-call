import test from 'node:test';
import assert from 'node:assert/strict';
import { Past } from '../src/past.js';

const count = (a, n) => Float32Array.from({ length: n }, (_, i) => a + i);

test('a sentence starts a little before the voice was noticed', () => {
  const p = new Past(50); for (let i = 0; i < 100; i += 10) p.add(count(i, 10));                  // the ring went around once
  assert.deepEqual([...p.lead(70, count(70, 5), 8)], [...count(62, 13)]);
});
test('the sentence before is never repeated, and the start of the call is the limit', () => {
  const p = new Past(50); p.add(count(0, 40));
  assert.deepEqual([...p.lead(3, count(3, 17), 8)], [...count(0, 20)]);
  assert.deepEqual([...p.lead(24, count(24, 6), 8)], [...count(20, 10)]);
  p.clear(); p.add(count(0, 20));
  assert.deepEqual([...p.lead(10, count(10, 5), 4)], [...count(6, 9)]);
});
