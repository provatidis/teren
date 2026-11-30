import test from 'node:test';
import assert from 'node:assert/strict';
import { arrivalQuery, readArrival, sandboxPrompt } from '../public/lib/lesson-arrival.js';
import { initialState, deposit, swap } from '../public/amm.js';

test('a lab link names the lesson it came from, and the marker is read once and removed', () => {
  assert.equal(arrivalQuery(1), '?from=lesson-1');
  assert.equal(arrivalQuery(2), '?from=lesson-2');
  // Lessons whose lab has no prompt yet carry no marker.
  for (const lesson of [0, 3, 4, 5, 6, 7, 8, undefined, 'x', '__proto__', 'constructor']) assert.equal(arrivalQuery(lesson), '', String(lesson));
  for (const lesson of [1, 2]) {
    assert.deepEqual(readArrival(arrivalQuery(lesson)), { lesson, lab: 'sandbox', marked: true, search: '' });
  }
  // No marker: nothing to show and nothing to rewrite.
  assert.deepEqual(readArrival(''), { lesson: null, lab: null, marked: false, search: '' });
  assert.deepEqual(readArrival('?other=1'), { lesson: null, lab: null, marked: false, search: '?other=1' });
  // Other parts of the address survive the marker's removal.
  assert.deepEqual(readArrival('?a=1&from=lesson-2&b=2'), { lesson: 2, lab: 'sandbox', marked: true, search: '?a=1&b=2' });
});

test('a marker that is not exactly one known lesson shows nothing, and is still removed', () => {
  for (const value of ['lesson-3', 'lesson-7', 'lesson-9', 'lesson-0', 'lesson-12', 'lesson-', 'Lesson-1', ' lesson-1', 'lesson-1 ', '1', '', 'lesson-1<script>', 'lesson-__proto__', 'constructor']) {
    assert.deepEqual(readArrival('?from=' + encodeURIComponent(value)), { lesson: null, lab: null, marked: true, search: '' }, value);
  }
  // Two markers are not one lesson.
  assert.deepEqual(readArrival('?from=lesson-1&from=lesson-2'), { lesson: null, lab: null, marked: true, search: '' });
  assert.deepEqual(readArrival('?from=lesson-1&from=lesson-1'), { lesson: null, lab: null, marked: true, search: '' });
});

test('the sandbox prompts come from the site, in the sandbox’s own words', () => {
  const fresh = initialState().wallet;
  assert.deepEqual(sandboxPrompt(1, fresh), { label: 'From lesson 1:', copy: 'Try two trade sizes before you execute either. What happens to the average price?' });
  assert.deepEqual(sandboxPrompt(2, fresh), { label: 'From lesson 2:', copy: 'Add liquidity, make a trade, then compare what you could withdraw with what you put in.', blocked: '' });
  for (const lesson of [0, 3, 7, null, undefined, 'lesson-1']) assert.equal(sandboxPrompt(lesson, fresh), null);
  // The lessons' own words for these ideas are not the sandbox's: it says "withdraw" and "put in".
  assert.doesNotMatch(JSON.stringify([sandboxPrompt(1, fresh), sandboxPrompt(2, fresh)]), /your claim|your start/);
});

test('lesson 2’s prompt says how to go on when the wallet cannot add liquidity', () => {
  const spent = token => swap(initialState(), token, initialState().wallet[token]).wallet;
  assert.equal(sandboxPrompt(2, spent('eth')).blocked, 'Your virtual wallet has no ETH left. Swap some USDC for it, or reset the sandbox, first.');
  assert.equal(sandboxPrompt(2, spent('usdc')).blocked, 'Your virtual wallet has no USDC left. Swap some ETH for it, or reset the sandbox, first.');
  // With liquidity already added the reader can go on to the trade: nothing is in the way.
  const allIn = deposit(initialState(), 10).wallet;
  assert.equal(allIn.eth, 0); assert.ok(allIn.lp > 0);
  assert.equal(sandboxPrompt(2, allIn).blocked, '');
  // Any amount of both tokens is enough to add some liquidity.
  assert.equal(sandboxPrompt(2, { eth: .01, usdc: 5, lp: 0 }).blocked, '');
  // Lesson 1 only quotes; an empty wallet does not stop it.
  assert.equal(sandboxPrompt(1, spent('eth')).blocked, undefined);
});
