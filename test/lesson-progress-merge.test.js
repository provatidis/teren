import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeStoredProgress } from '../public/data/lesson-progress-merge.js';
import { readProgress, saveProgress } from '../public/data/learning-progress.js';
import { lessonSetup } from '../public/models/lesson-experiments.js';
import { readManagementProgress, saveManagementProgress } from '../public/data/management-progress.js';
import { readAppliedProgress, saveAppliedProgress } from '../public/data/applied-progress.js';
import { readLendingProgress, saveLendingProgress, LENDING_QUESTION_REVISIONS } from '../public/data/lending-state.js';
import { readLoopProgress, saveLoopProgress } from '../public/data/loop-state.js';
import { readLSTLessonProgress, saveLSTLessonProgress } from '../public/data/lst-lesson-progress.js';

const memory = () => { const values = new Map(); return { getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, String(value)); }, removeItem: key => { values.delete(key); } }; };
const answers = { prediction: 'a', application: 'b', revealed: true, seed: 7 };

test('a merge keeps every finished lesson, the stored answers, and this tab’s answers for its own lesson', () => {
  const stored = { completed: ['one'], drafts: { one: 'stored one', two: 'stored two' } };
  const mine = { current: 'two', completed: ['three'], drafts: { one: 'my stale one', two: 'my two', three: 'my three' } };
  assert.deepEqual(mergeStoredProgress(stored, mine, 'two'), { current: 'two', completed: ['one', 'three'], drafts: { one: 'stored one', two: 'my two', three: 'my three' } });
  assert.deepEqual(mergeStoredProgress(stored, { version: 1 }, 'two'), { version: 1, completed: ['one'], drafts: { one: 'stored one', two: 'stored two' } }, 'A partial object adds nothing and removes nothing.');
});

// Two tabs open the same chapter. One finishes a lesson. The other, opened before that,
// then saves its own lesson. Before 1.72.30 that second save wrote the older tab's whole
// copy and the finished lesson was lost.
for (const [name, read, save, first, second] of [
  ['the liquidity essentials', readProgress, saveProgress, 'swap-impact', 'pool-share'],
  ['the range choices', readManagementProgress, saveManagementProgress, 'range-width', 'fee-tiers'],
  ['the recorded lessons', readAppliedProgress, saveAppliedProgress, 'fees-over-time', 'claim-tokens'],
  ['the lending essentials', readLendingProgress, saveLendingProgress, 'supply', 'borrow'],
  ['the borrowing loops', readLoopProgress, saveLoopProgress, 'build', 'stress'],
]) {
  test('an older tab does not undo a lesson finished in another tab: ' + name, () => {
    const storage = memory(), get = () => storage;
    const finishing = read(get).progress, older = read(get).progress;
    finishing.completed.push(first);
    assert.equal(save(finishing, first, get), true);
    assert.deepEqual(read(get).progress.completed, [first]);
    assert.equal(save(older, second, get), true);
    assert.deepEqual(read(get).progress.completed, [first], 'The finished lesson is still finished.');
    assert.deepEqual(older.completed, [first], 'The older tab now knows about it.');
    older.completed.push(second);
    assert.equal(save(older, second, get), true);
    assert.equal(save(finishing, first, get), true);
    assert.deepEqual(read(get).progress.completed, [first, second], 'Both tabs’ lessons stay finished whichever saves last.');
  });
}

test('answers saved by another tab survive, and a tab’s answers to its own lesson are the ones kept', () => {
  const storage = memory(), get = () => storage;
  const one = readLendingProgress(get).progress, two = readLendingProgress(get).progress;
  one.drafts.supply = { ...answers, prediction: 'first', questionRevisions: LENDING_QUESTION_REVISIONS.supply };
  saveLendingProgress(one, 'supply', get);
  two.drafts.borrow = { ...answers, prediction: 'second', questionRevisions: LENDING_QUESTION_REVISIONS.borrow };
  saveLendingProgress(two, 'borrow', get);
  const stored = readLendingProgress(get).progress;
  assert.equal(stored.drafts.supply.prediction, 'first');
  assert.equal(stored.drafts.borrow.prediction, 'second');
  // The first tab still shows its own lesson and changes its answer there.
  one.drafts.supply.prediction = 'changed';
  saveLendingProgress(one, 'supply', get);
  assert.equal(readLendingProgress(get).progress.drafts.supply.prediction, 'changed');
  assert.equal(readLendingProgress(get).progress.drafts.borrow.prediction, 'second');
  assert.equal(one.drafts.borrow.prediction, 'second', 'The first tab takes the other tab’s answers for the other lesson.');
});

test('the liquidity essentials keep both tabs’ setups, and the single wstETH lesson stays finished', () => {
  const storage = memory(), get = () => storage;
  const one = readProgress(get).progress, two = readProgress(get).progress;
  one.drafts['swap-impact'] = { variant: 1, inputs: lessonSetup('swap-impact', 1), prediction: 'less', answer: '', application: '', ran: true };
  saveProgress(one, 'swap-impact', get);
  two.drafts['pool-share'] = { variant: 2, inputs: lessonSetup('pool-share', 2), prediction: '', answer: '', application: '', ran: false };
  saveProgress(two, 'pool-share', get);
  const stored = readProgress(get).progress;
  assert.equal(stored.drafts['swap-impact'].variant, 1);
  assert.equal(stored.drafts['swap-impact'].ran, true);
  assert.equal(stored.drafts['pool-share'].variant, 2);
  // One lesson, two tabs: finishing it in one is not undone by the other.
  const lst = memory(), getLST = () => lst;
  const done = readLSTLessonProgress(getLST).progress, open = readLSTLessonProgress(getLST).progress;
  done.completed.push('discount'); saveLSTLessonProgress(done, 'discount', getLST);
  open.drafts.discount = { ...answers }; saveLSTLessonProgress(open, 'discount', getLST);
  assert.deepEqual(readLSTLessonProgress(getLST).progress.completed, ['discount']);
});
