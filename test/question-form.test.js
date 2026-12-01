import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSON_IDS, VARIANTS, lessonSetup, runLesson } from '../public/models/lesson-experiments.js';
import { LESSONS } from '../public/learning/liquidity-essentials.js';
import { lessonPrediction } from '../public/lib/lesson-narration.js';
import { lessonApplicationCopy } from '../public/lib/lesson-application-copy.js';

// Every question of the seven lessons as the page asks it, in each variation.
// Each of these checks comes from a fault a reader found by reading.
const asked = [];
for (const id of LESSON_IDS) for (let variant = 0; variant < VARIANTS; variant++) {
  const lesson = LESSONS.find(item => item.id === id), outcome = { ...runLesson(id, lessonSetup(id, variant), variant), variant };
  const first = lessonPrediction(lesson, outcome.setup, outcome.result), second = lessonApplicationCopy(id, outcome);
  asked.push({ id, variant, which: 'first', text: [first.question], choices: first.choices, right: outcome.prediction });
  asked.push({ id, variant, which: 'second', text: [second.context, second.question], choices: second.choices, right: second.expected });
}
const name = item => item.id + ' ' + item.which + ' question, variation ' + (item.variant + 1);

test('every lesson has two questions in every variation, each with one right answer among its choices', () => {
  assert.equal(asked.length, LESSON_IDS.length * VARIANTS * 2);
  for (const item of asked) {
    assert.ok(item.text.at(-1).endsWith('?'), name(item));
    assert.equal(item.choices.filter(([value]) => value === item.right).length, 1, name(item));
    assert.equal(new Set(item.choices.map(([, label]) => label)).size, item.choices.length, name(item));
  }
});

test('a question is about its subject: none asks about the drawing, or about a record of what happened', () => {
  // "Which bar grows?" asked about the chart. "A record of the fees" asked about evidence.
  for (const item of asked) for (const text of [...item.text, ...item.choices.map(([, label]) => label)])
    assert.doesNotMatch(text, /\b(bars?|charts?|figures?|dashboards?|record(s|ed)?)\b/i, name(item) + ': ' + text);
});

test('no answer stands alone as the only Yes or the only No', () => {
  // One "No" against two "Yes" answers, or the reverse, gives the answer away by its form.
  for (const item of asked) {
    const starts = word => item.choices.filter(([, label]) => new RegExp('^' + word + '\\b').test(label)).length;
    const yes = starts('Yes'), no = starts('No');
    assert.ok(!(yes === 1 && no > 1) && !(no === 1 && yes > 1), name(item) + ': ' + item.choices.map(([, label]) => label).join(' / '));
  }
});

test('the right answer to a first question is not listed first in every variation, unless the answers are a less-or-more scale', () => {
  // The second question's answers are shuffled on the page. The first question's are listed as written.
  for (const id of LESSON_IDS) {
    const firsts = asked.filter(item => item.id === id && item.which === 'first');
    const alwaysFirst = firsts.every(item => item.choices[0][0] === item.right);
    const scale = firsts.every(item => /^Less\b/.test(item.choices[0][1]) && /^More\b/.test(item.choices.at(-1)[1]));
    assert.ok(!alwaysFirst || scale, id + ': ' + firsts[0].choices.map(([, label]) => label).join(' / '));
  }
});

test('the less-or-more questions list their answers in one order', () => {
  for (const id of ['swap-impact', 'pool-share', 'token-balances', 'loss-vs-profit']) for (const item of asked.filter(item => item.id === id && item.which === 'first')) {
    assert.deepEqual(item.choices.map(([value]) => value), ['less', 'same', 'more'], name(item));
    assert.match(item.text[0], /less, the same, or more|What share of the pool will you own\?$/, name(item));
  }
});
