import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeStoredProgress, noteStored, takeStored } from '../public/data/lesson-progress-merge.js';
import { readProgress, saveProgress, LEARNING_KEY } from '../public/data/learning-progress.js';
import { lessonSetup } from '../public/models/lesson-experiments.js';
import { essentialQuestionRevisions } from '../public/models/lesson-application.js';
import { readManagementProgress, saveManagementProgress } from '../public/data/management-progress.js';
import { readAppliedProgress, saveAppliedProgress } from '../public/data/applied-progress.js';
import { readLendingProgress, saveLendingProgress, LENDING_QUESTION_REVISIONS, LOAN_LEARNING_KEY } from '../public/data/lending-state.js';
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

// A tab opens a lesson. It holds the chapter as it last read or saved it.
test('opening a lesson takes the stored copy only when another tab has saved since', () => {
  const storage = memory(), get = () => storage, key = 'chapter';
  const read = () => JSON.parse(storage.getItem(key) ?? '{"completed":[],"drafts":{}}');
  storage.setItem(key, JSON.stringify({ completed: [], drafts: { one: 'mine' } }));
  const tab = read();
  noteStored(tab, key, get);
  assert.equal(takeStored(tab, key, read, get), false, 'Nothing was saved elsewhere.');
  // A draft the tab prepared itself, as "start again" does, is left alone.
  tab.drafts.two = 'prepared here';
  assert.equal(takeStored(tab, key, read, get), false);
  assert.equal(tab.drafts.two, 'prepared here');
  storage.setItem(key, JSON.stringify({ completed: ['two'], drafts: { one: 'mine', two: 'built in the other tab' } }));
  assert.equal(takeStored(tab, key, read, get), true);
  assert.deepEqual(tab, { completed: ['two'], drafts: { one: 'mine', two: 'built in the other tab' } });
  assert.equal(takeStored(tab, key, read, get), false, 'Taken once.');
  // A chapter object that was never noted is treated as out of date.
  assert.equal(takeStored(read(), key, read, get), true);
});

test('a tab that cannot reach storage keeps what it holds', () => {
  const storage = memory(), blocked = () => { throw new Error('blocked'); }, key = 'chapter';
  const empty = () => ({ completed: [], drafts: {} });
  const never = { completed: ['one'], drafts: { one: 'kept' } };
  noteStored(never, key, blocked);
  assert.equal(takeStored(never, key, empty, blocked), false);
  // Storage that worked and then stopped: the read finds nothing, and nothing is taken away.
  storage.setItem(key, 'saved');
  const later = { completed: ['one'], drafts: { one: 'kept' } };
  noteStored(later, key, () => storage);
  takeStored(later, key, empty, blocked);
  assert.deepEqual(later, { completed: ['one'], drafts: { one: 'kept' } });
});

// The sequence an outside read found on the live 1.72.32. One tab sits on another lesson. A second
// tab builds and checks the final challenge. The first tab then opens the final challenge. Opening
// saves, and before 1.72.33 it saved the first tab's empty copy over the built example. The count
// of finished lessons stayed right, so a check of the count alone passed.
test('an older tab that opens a lesson does not erase what another tab built there', () => {
  const storage = memory(), get = () => storage;
  const older = readProgress(get).progress;
  noteStored(older, LEARNING_KEY, get);
  older.drafts['pool-share'] = { variant: 0, inputs: lessonSetup('pool-share'), prediction: '', answer: '', application: '', ran: false };
  saveProgress(older, 'pool-share', get); noteStored(older, LEARNING_KEY, get);
  const revisions = essentialQuestionRevisions('final-challenge', 0);
  const built = { variant: 0, inputs: lessonSetup('final-challenge'), prediction: '', answer: '', application: 'relative-gap', ran: true,
    predictionRevision: revisions.prediction, applicationRevision: revisions.application, task: { price: 1040, fees: 194.45 }, taskChecked: true };
  const newer = readProgress(get).progress;
  newer.drafts['final-challenge'] = built; newer.completed.push('final-challenge');
  saveProgress(newer, 'final-challenge', get);
  const kept = readProgress(get).progress.drafts['final-challenge'];
  assert.deepEqual([kept.task, kept.taskChecked, kept.application], [{ price: 1040, fees: 194.45 }, true, 'relative-gap']);
  // The page opens the lesson: take what is stored, use it, and save as it always does on opening.
  assert.equal(takeStored(older, LEARNING_KEY, () => readProgress(get).progress, get), true);
  assert.deepEqual(older.drafts['final-challenge'], kept, 'The older tab opens the built example.');
  saveProgress(older, 'final-challenge', get);
  const after = readProgress(get).progress;
  assert.deepEqual(after.drafts['final-challenge'], kept, 'Opening it changes nothing that was saved.');
  assert.deepEqual(after.completed, ['final-challenge']);
  // Without the stored copy, the same opening saves the older tab's own empty lesson: the loss.
  const unaware = readProgress(() => memory()).progress;
  unaware.drafts['final-challenge'] = { variant: 0, inputs: lessonSetup('final-challenge'), prediction: '', answer: '', application: '', ran: false };
  saveProgress(unaware, 'final-challenge', get);
  const lost = readProgress(get).progress;
  assert.deepEqual([lost.drafts['final-challenge'].taskChecked, lost.drafts['final-challenge'].application, lost.completed], [false, '', ['final-challenge']]);
});

test('the same holds for answers in a lending lesson', () => {
  const storage = memory(), get = () => storage;
  const older = readLendingProgress(get).progress;
  noteStored(older, LOAN_LEARNING_KEY, get);
  const newer = readLendingProgress(get).progress;
  newer.drafts.borrow = { ...answers, prediction: 'less', questionRevisions: LENDING_QUESTION_REVISIONS.borrow };
  saveLendingProgress(newer, 'borrow', get);
  takeStored(older, LOAN_LEARNING_KEY, () => readLendingProgress(get).progress, get);
  saveLendingProgress(older, 'borrow', get);
  assert.equal(readLendingProgress(get).progress.drafts.borrow.prediction, 'less');
  assert.equal(readLendingProgress(get).progress.drafts.borrow.revealed, true);
});
