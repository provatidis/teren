import test from 'node:test';
import assert from 'node:assert/strict';
import { YIELD_LESSONS } from '../public/learning/yield-lessons.js';
import { freshYieldDraft, parseYieldProgress, readYieldProgress, saveYieldProgress } from '../public/data/yield-lesson-progress.js';

test('a damaged yield draft cannot fabricate a prediction, check or unlocked answers', () => {
  const progress = parseYieldProgress({
    version: 1, completed: ['split', 'unknown', 'split'],
    drafts: { split: { revealed: 'true', checked: true, prediction: 'invalid', reason: 'sale', application: 'sale-interest', seed: -1 } },
  }, YIELD_LESSONS);
  assert.deepEqual(progress.completed, ['split']);
  const draft = progress.drafts.split;
  assert.equal(draft.revealed, false);
  assert.equal(draft.checked, false);
  assert.equal('reason' in draft, false, 'No lesson asks why, so a saved reason is not kept.');
  assert.equal(draft.application, '', 'An answer is not kept for a lesson that was never revealed.');
  assert.equal(draft.prediction, '');
  assert.ok(draft.seed >= 0);
});

test('edits to different lessons in separate tabs preserve both drafts and completions', () => {
  const map = new Map();
  const storage = () => ({ getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) });
  const first = readYieldProgress(YIELD_LESSONS, storage), second = readYieldProgress(YIELD_LESSONS, storage);
  const split = YIELD_LESSONS[0], buyers = YIELD_LESSONS[1];
  first.completed.push(split.id);
  first.drafts[split.id] = { ...freshYieldDraft(split), revealed: true, application: split.application.correct };
  assert.ok(saveYieldProgress(first, YIELD_LESSONS, split.id, storage));
  second.drafts[buyers.id] = { ...freshYieldDraft(buyers), prediction: buyers.prediction.correct };
  assert.ok(saveYieldProgress(second, YIELD_LESSONS, buyers.id, storage));
  const final = readYieldProgress(YIELD_LESSONS, storage);
  assert.deepEqual(final.completed, [split.id]);
  assert.deepEqual(final.drafts[split.id], first.drafts[split.id]);
  assert.deepEqual(final.drafts[buyers.id], second.drafts[buyers.id]);
});

test('a revised yield question clears only its old answer and any dependent check, even if the choice IDs still match', () => {
  const original = YIELD_LESSONS[0];
  const keys = ['prediction', 'application'];
  const saved = { seed: 77, revealed: true, checked: true };
  for (const key of keys) saved[key] = original[key].correct;
  saved.questionRevisions = Object.fromEntries(keys.map(key => [key, original[key].revision ?? 1]));
  const record = { version: 1, completed: [original.id], drafts: { [original.id]: saved } };

  for (const changed of keys) {
    const lesson = { ...original };
    for (const key of keys) lesson[key] = { ...original[key], revision: (original[key].revision ?? 1) + (key === changed ? 1 : 0) };
    const migrated = parseYieldProgress(record, [lesson]);
    const draft = migrated.drafts[lesson.id];
    assert.deepEqual(migrated.completed, record.completed);
    assert.equal(draft.seed, saved.seed);
    assert.equal(draft.revealed, true);
    assert.equal(draft.checked, changed === 'prediction');
    for (const key of keys) assert.equal(draft[key], key === changed ? '' : saved[key]);

    draft[changed] = lesson[changed].correct;
    draft.checked = true;
    assert.deepEqual(parseYieldProgress(migrated, [lesson]), migrated, 'A new answer survives reloading the revised lesson');
  }
});

test('answers saved for the old yield questions are cleared, and a finished lesson stays finished', () => {
  // Saved before 1.72.13, when each lesson asked a prediction, a "why" question and a third.
  const old = {
    version: 1, completed: ['split', 'buyers', 'timing', 'exit'],
    drafts: {
      split: { seed: 1, revealed: true, checked: true, prediction: 'buyer', reason: 'sale', application: 'past', questionRevisions: { prediction: 1, reason: 1, application: 1 } },
      buyers: { seed: 2, revealed: true, checked: true, prediction: 'mina', reason: 'repayment', application: 'cost', questionRevisions: { prediction: 1, reason: 1, application: 2 } },
      timing: { seed: 3, revealed: true, checked: true, prediction: 'more', reason: 'duration', application: 'deposit', questionRevisions: { prediction: 2, reason: 2, application: 2 } },
      exit: { seed: 4, revealed: true, checked: true, prediction: 'higher', reason: 'future-income', application: 'your-income', questionRevisions: { prediction: 2, reason: 2, application: 2 } },
    },
  };
  const parsed = parseYieldProgress(old, YIELD_LESSONS);
  assert.deepEqual(parsed.completed, old.completed, 'Completion belongs to the learner.');
  for (const lesson of YIELD_LESSONS) {
    const draft = parsed.drafts[lesson.id];
    assert.equal('reason' in draft, false);
    assert.equal(draft.application, '', lesson.id + ': every question after the figure is new');
    assert.equal(draft.checked, false);
    assert.equal(draft.revealed, true);
    assert.deepEqual(Object.keys(draft.questionRevisions), ['prediction', 'application']);
  }
  // Lessons 2 and 4 ask the same first question, reworded: a saved prediction stands.
  assert.deepEqual(['split', 'buyers', 'timing', 'exit'].map(id => parsed.drafts[id].prediction), ['', 'mina', '', 'higher']);
});
