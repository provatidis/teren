import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { keepInTab } from '../public/data/tab-storage.js';
import { readLendingChapter, saveLendingChapter } from '../public/data/loop-state.js';
import { readLendingReturn, saveLendingReturn } from '../public/data/lending-return.js';
import { readLessonArrival } from '../public/lib/lending-links.js';
import { sliderAfterArrow } from '../public/lib/slider-keys.js';
import { wholeAmounts } from '../public/lib/learning-elements.js';
import { loanHash } from '../public/lib/lending-links.js';
import { loopHash } from '../public/lib/loop-links.js';
import { LOAN_DEFAULTS } from '../public/models/collateral-loan-v2.js';
import { LOOP_DEFAULTS } from '../public/models/borrowing-loop-v1.js';

// Where Firefox behaves unlike Chrome and Safari, and what the site does about it. The browser suite runs in Chrome.

// One tab's storage. A page Firefox shows again after Back has the copy it had when it was left, and a write
// that changes nothing in that copy never reaches the tab.
function tab() {
  const kept = new Map();
  return () => {
    const copy = new Map(kept);
    return () => ({
      getItem: key => copy.get(key) ?? null,
      setItem(key, value) { if (copy.get(key) === value) return; copy.set(key, value); kept.set(key, value); },
      removeItem(key) { if (copy.delete(key)) kept.delete(key); },
    });
  };
}

test('after Back, Learn leads to the lesson on screen and Experiment to the lab just left', () => {
  const open = tab(), first = open();
  saveLendingChapter('essentials', first);
  saveLendingChapter('loops', open());
  // Back: the first lesson is on screen again, with its old copy, and counts as opened again.
  saveLendingChapter('essentials', first);
  assert.equal(readLendingChapter(open()), 'essentials');

  const loan = loanHash(LOAN_DEFAULTS), lab = open();
  saveLendingReturn('loan', '', loan, lab);
  saveLendingReturn('loops', '', loopHash(LOOP_DEFAULTS), open());
  saveLendingReturn('loan', '', loan, lab);
  assert.deepEqual(readLendingReturn(open()), { lab: 'loan', address: loan });
});

test('a full storage keeps what it had', () => {
  const kept = new Map([['a', '1']]);
  const full = { getItem: key => kept.get(key) ?? null, removeItem: key => kept.delete(key), setItem() { throw new Error('full'); } };
  assert.throws(() => keepInTab(full, 'a', '2'), /full/);
  assert.equal(kept.get('a'), '1');
});

test('an arrow key moves a slider without steps by a hundredth of its length', () => {
  assert.equal(sliderAfterArrow(2000, { min: 500, max: 3500 }, 1), 2030);
  assert.equal(sliderAfterArrow(2000, { min: 500, max: 3500 }, -1), 1970);
  assert.equal(sliderAfterArrow(3490, { min: 500, max: 3500 }, 1), 3500, 'It stops at the end.');
  assert.equal(sliderAfterArrow(500, { min: 500, max: 3500 }, -1), 500);
  assert.equal(sliderAfterArrow(0, { min: 0, max: 1825 }, 1), 18.25);
  assert.equal(sliderAfterArrow(0.1, { min: 0, max: 20 }, 1), 0.3, 'No digits from the sum itself.');
});

test('a lending lab drops the tag that hides its address from the next page', () => {
  assert.deepEqual(readLessonArrival('?fbclid=x'), { lab: null, place: null, ask: null, marked: true, search: '' });
  assert.deepEqual(readLessonArrival('?from=lesson&fbclid=x&utm_source=y'), { lab: null, place: null, ask: null, marked: true, search: '?from=lesson&utm_source=y' });
  assert.equal(readLessonArrival('?from=lesson&show=price&fbclid=x').place, 'price');
});

test('no browser fills the swap sandbox in again after a reload', async () => {
  const page = await readFile(new URL('../public/liquidity.html', import.meta.url), 'utf8');
  const sandbox = page.slice(page.indexOf('id="swap-form"'));
  for (const id of ['swap-amount', 'input-token', 'slippage', 'deposit-amount', 'price-ratio']) {
    const field = page.match(new RegExp(`<(?:input|select)\\b[^>]*\\bid="${id}"[^>]*>`))?.[0];
    assert.ok(field && sandbox.includes(field), id);
    assert.match(field, /\bautocomplete="off"/, id);
  }
});

test('a sentence keeps each sign with its amount, and its words', t => {
  t.after(() => { delete globalThis.document; });
  globalThis.document = { createElement: () => ({}) };
  const parts = wholeAmounts('Your claim ($7,071.07) − your budget ($5,000.00) = +$2,071.07, or −$14.50 and +41.42%.');
  assert.deepEqual(parts.map(part => typeof part === 'string' ? part : [part.className, part.textContent]),
    ['Your claim ($7,071.07) − your budget ($5,000.00) = ', ['money-figure', '+$2,071.07'], ', or ', ['money-figure', '−$14.50'], ' and +41.42%.']);
  assert.deepEqual(wholeAmounts('No amount here.'), ['No amount here.']);
});
