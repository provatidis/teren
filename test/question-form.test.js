import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSON_IDS, VARIANTS, lessonSetup, runLesson } from '../public/models/lesson-experiments.js';
import { LESSONS } from '../public/learning/liquidity-essentials.js';
import { lessonPrediction } from '../public/lib/lesson-narration.js';
import { lessonApplicationCopy } from '../public/lib/lesson-application-copy.js';
import { LENDING_LESSONS } from '../public/learning/lending-essentials.js';
import { lendingCase, checkLendingUnderstanding } from '../public/models/lending-lessons.js';
import { LOOP_LESSONS } from '../public/learning/borrowing-loops.js';
import { loopCase, checkLoopUnderstanding } from '../public/models/loop-lessons.js';
import { loopFlowStages } from '../public/lib/loop-flow-stages.js';
import { LST_DISCOUNT_LESSON, lstDiscountCase, checkLSTDiscountUnderstanding } from '../public/learning/lst-discount-lesson.js';
import { YIELD_LESSONS } from '../public/learning/yield-lessons.js';
import { MANAGEMENT_LESSONS } from '../public/learning/choosing-ranges.js';
import { readFile } from 'node:fs/promises';
import { APPLIED_LESSONS, appliedLesson } from '../public/learning/applied-liquidity.js';
import { validateRecordedCase, recordedPeriod } from '../public/data/position-history.js';
import { REPLAY_CASES } from '../public/data/replay-cases.js';

// Every question of the seven lessons as the page asks it, in each variation.
// Each of these checks comes from a fault a reader found by reading.
const asked = [];
for (const id of LESSON_IDS) for (let variant = 0; variant < VARIANTS; variant++) {
  const lesson = LESSONS.find(item => item.id === id), outcome = { ...runLesson(id, lessonSetup(id, variant), variant), variant };
  const first = lessonPrediction(lesson, outcome.setup, outcome.result), second = lessonApplicationCopy(id, outcome);
  asked.push({ id, variant, which: 'first', text: [first.question], choices: first.choices, right: outcome.prediction });
  asked.push({ id, variant, which: 'second', text: [second.context, second.question], choices: second.choices, right: second.expected });
}
// The four lending lessons ask the same two kinds of question, in one variation.
const lending = [];
for (const lesson of LENDING_LESSONS) {
  const right = lesson.applications.filter(([value]) => checkLendingUnderstanding(lesson.id, value).passed).map(([value]) => value);
  lending.push({ id: lesson.id, variant: 0, which: 'first', text: [lesson.question], choices: lesson.predictions, right: lendingCase(lesson.id).prediction, listed: lesson.listedPredictions === true });
  lending.push({ id: lesson.id, variant: 0, which: 'second', text: [lesson.applicationContext, lesson.applicationQuestion], choices: lesson.applications, right: right[0], listed: lesson.listedApplications === true });
}
// The three borrowing-loop lessons, in the same shape.
const loops = [];
for (const lesson of LOOP_LESSONS) {
  const right = lesson.applications.filter(([value]) => checkLoopUnderstanding(lesson.id, value).passed).map(([value]) => value);
  loops.push({ id: lesson.id, variant: 0, which: 'first', text: [lesson.question], choices: lesson.predictions, right: loopCase(lesson.id).prediction, listed: lesson.listedPredictions === true });
  loops.push({ id: lesson.id, variant: 0, which: 'second', text: [lesson.applicationContext, lesson.applicationQuestion], choices: lesson.applications, right: right[0], listed: lesson.listedApplications === true });
}
// The optional wstETH lesson, in the same shape. Its first question names two
// things and then "Both", so its answers differ in length by what they name.
const wsteth = [
  { id: LST_DISCOUNT_LESSON.id, variant: 0, which: 'first', text: [LST_DISCOUNT_LESSON.question], choices: LST_DISCOUNT_LESSON.predictions,
    right: lstDiscountCase().prediction, listed: LST_DISCOUNT_LESSON.listedPredictions === true, namesItsSubjects: true },
  { id: LST_DISCOUNT_LESSON.id, variant: 0, which: 'second', text: [LST_DISCOUNT_LESSON.applicationContext, LST_DISCOUNT_LESSON.applicationQuestion],
    choices: LST_DISCOUNT_LESSON.applications, listed: LST_DISCOUNT_LESSON.listedApplications === true,
    right: LST_DISCOUNT_LESSON.applications.filter(([value]) => checkLSTDiscountUnderstanding('discount', value).passed).map(([value]) => value)[0] },
];
// The four yield lessons, in the same shape.
const yieldTrading = YIELD_LESSONS.flatMap(lesson => [
  { id: lesson.id, variant: 0, which: 'first', text: [lesson.prediction.question], choices: lesson.prediction.choices,
    right: lesson.prediction.correct, listed: lesson.prediction.listed === true },
  { id: lesson.id, variant: 0, which: 'second', text: [lesson.applicationContext, lesson.application.question], choices: lesson.application.choices,
    right: lesson.application.correct, listed: lesson.application.listed === true },
]);
// The three range-choice lessons, in the same shape.
const rangeChoices = MANAGEMENT_LESSONS.flatMap(lesson => [
  { id: lesson.id, variant: 0, which: 'first', text: [lesson.prediction.question], choices: lesson.prediction.choices,
    right: lesson.prediction.correct, listed: lesson.prediction.listed === true },
  { id: lesson.id, variant: 0, which: 'second', text: [lesson.applicationContext, lesson.application.question], choices: lesson.application.choices,
    right: lesson.application.correct, listed: lesson.application.listed === true },
]);
// The three recorded-case lessons, in the same shape. Their text is written from the two bundled records.
const recordedLessons = await Promise.all(APPLIED_LESSONS.map(async item => appliedLesson(item.id, recordedPeriod(validateRecordedCase(
  JSON.parse(await readFile(new URL('../public/examples/' + REPLAY_CASES.find(entry => entry.id === item.caseId).file, import.meta.url), 'utf8')))))));
const recordedCases = recordedLessons.flatMap(lesson => [
  { id: lesson.id, variant: 0, which: 'first', text: [lesson.prediction.question], choices: lesson.prediction.choices,
    right: lesson.prediction.correct, listed: lesson.prediction.listed === true },
  { id: lesson.id, variant: 0, which: 'second', text: [lesson.applicationContext, lesson.application.question], choices: lesson.application.choices,
    right: lesson.application.correct, listed: lesson.application.listed === true },
]);
const everyQuestion = [...asked, ...lending, ...loops, ...wsteth, ...yieldTrading, ...rangeChoices, ...recordedCases];
const name = item => item.id + ' ' + item.which + ' question, variation ' + (item.variant + 1);

test('every lesson has two questions in every variation, each with one right answer among its choices', () => {
  assert.equal(asked.length, LESSON_IDS.length * VARIANTS * 2);
  assert.equal(lending.length, LENDING_LESSONS.length * 2);
  assert.equal(loops.length, LOOP_LESSONS.length * 2);
  assert.equal(wsteth.length, 2);
  assert.equal(yieldTrading.length, YIELD_LESSONS.length * 2);
  assert.equal(rangeChoices.length, MANAGEMENT_LESSONS.length * 2);
  assert.equal(recordedCases.length, 6);
  for (const item of everyQuestion) {
    assert.ok(item.text.at(-1).endsWith('?'), name(item));
    assert.equal(item.choices.filter(([value]) => value === item.right).length, 1, name(item));
    assert.equal(new Set(item.choices.map(([, label]) => label)).size, item.choices.length, name(item));
  }
});

test('a question is about its subject: none asks about the drawing, or about a record of what happened', () => {
  // "Which bar grows?" asked about the chart. "A record of the fees" asked about evidence.
  for (const item of everyQuestion) for (const text of [...item.text, ...item.choices.map(([, label]) => label)])
    assert.doesNotMatch(text, /\b(bars?|charts?|figures?|dashboards?|record(s|ed)?)\b/i, name(item) + ': ' + text);
});

test('no answer stands alone as the only Yes or the only No', () => {
  // One "No" against two "Yes" answers, or the reverse, gives the answer away by its form.
  for (const item of everyQuestion) {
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

test('the right answer is never the longest by a wide margin', () => {
  // A right answer that is plainly longer than the others can be picked without reading them.
  for (const item of everyQuestion.filter(item => !item.namesItsSubjects)) {
    const right = item.choices.find(([value]) => value === item.right)[1].length;
    const wrong = Math.max(...item.choices.filter(([value]) => value !== item.right).map(([, label]) => label.length));
    assert.ok(right - wrong <= 15, name(item) + ': the right answer is ' + (right - wrong) + ' characters longer than any other');
  }
});

test('the lending lessons ask one prediction and one question after the figure, with no “why” question', () => {
  for (const lesson of LENDING_LESSONS) {
    for (const key of ['reasoning', 'reasons', 'reasonFeedback']) assert.equal(lesson[key], undefined, lesson.id + ' ' + key);
    assert.equal(lesson.predictions.length, 3, lesson.id);
    assert.equal(lesson.applications.length, 3, lesson.id);
    // Sentences end with a full stop; a bare amount or action does not.
    for (const [, label] of [...lesson.predictions, ...lesson.applications]) assert.equal(/^(It|You|Part|The|Neither)\b/.test(label), label.endsWith('.'), lesson.id + ': ' + label);
  }
});

test('lending answers on a falling-to-rising scale are listed in that order, and the rest are shuffled', () => {
  const scale = item => /^(Less\b|It falls)/.test(item.choices[0][1]) && /^(More\b|It rises)/.test(item.choices.at(-1)[1]) && /^(Exactly\b|It stays the same)/.test(item.choices[1][1]);
  for (const item of lending) assert.equal(item.listed, scale(item), name(item) + ': ' + item.choices.map(([, label]) => label).join(' / '));
  assert.deepEqual(lending.filter(item => item.listed).map(item => item.id + ' ' + item.which), ['supply first', 'borrow first', 'conditions first', 'conditions second']);
  // Listed as written, the right answer must not sit in one place every time.
  const places = lending.filter(item => item.listed).map(item => item.choices.findIndex(([value]) => value === item.right));
  assert.deepEqual(places, [2, 1, 0, 2]);
  // Lesson 3 asks its scale twice, and the two right answers differ.
  const [first, second] = lending.filter(item => item.id === 'conditions');
  assert.deepEqual(first.choices.map(([, label]) => label), second.choices.map(([, label]) => label));
  assert.notEqual(first.choices.findIndex(([value]) => value === first.right), second.choices.findIndex(([value]) => value === second.right));
});

test('what a lending lesson says before its second question leaves that answer to the reader', () => {
  const before = id => { const lesson = LENDING_LESSONS.find(item => item.id === id); return [lesson.intro, lesson.question, lesson.finding, ...Object.values(lesson.predictionNotes), lesson.takeaway, lesson.explanation].filter(Boolean); };
  // Each pattern is the idea its question asks for. Each was found on the page above the question.
  for (const copy of before('supply')) assert.doesNotMatch(copy, /liquidat/i, copy);
  for (const copy of before('conditions')) assert.doesNotMatch(copy, /faster/i, copy);
  for (const copy of before('respond')) assert.doesNotMatch(copy, /expos/i, copy);
  // Lesson 2 gives the rule and leaves the sum: the counted value appears only with the answer.
  for (const copy of before('borrow')) assert.doesNotMatch(copy, /7,200|6\.25|1,875/, copy);
  assert.match(before('borrow').join(' '), /The liquidation rule counts 80% of your ETH’s value against what you owe\./);
});

test('the loop lessons ask one prediction and one question after the figure, with no “why” question', () => {
  for (const lesson of LOOP_LESSONS) {
    for (const key of ['reasoning', 'reasons', 'reasonFeedback']) assert.equal(lesson[key], undefined, lesson.id + ' ' + key);
    assert.equal(lesson.predictions.length, 3, lesson.id);
    assert.equal(lesson.applications.length, 3, lesson.id);
    assert.equal(lesson.applicationEvidence, undefined, lesson.id + ': no panel above a question shows its answer');
  }
});

test('loop answers on a scale are listed in its order, and the rest are shuffled', () => {
  const order = item => item.choices.map(([, label]) => label.replace(/[.,].*$/, ''));
  assert.deepEqual(loops.filter(item => item.listed).map(item => item.id + ' ' + item.which), ['build first', 'stress first', 'unwind second']);
  const [build, stress, unwind] = loops.filter(item => item.listed);
  assert.deepEqual(order(build), ['It falls by $5', 'It stays the same', 'It rises by $5']);
  assert.deepEqual(order(stress), ['About a quarter', 'About a third', 'About half']);
  assert.deepEqual(order(unwind), ['Smaller', 'The same 3', 'Larger']);
  // Listed as written, the right answer must not sit in one place every time.
  assert.deepEqual([build, stress, unwind].map(item => item.choices.findIndex(([value]) => value === item.right)), [1, 2, 0]);
  // The other three name steps, people or actions: no order to keep, so the page shuffles them.
  for (const item of loops.filter(item => !item.listed)) assert.doesNotMatch(item.choices.map(([, label]) => label).join(' '), /^(Less|More|Smaller|Larger|It falls|It rises)\b/, name(item));
});

test('what a loop lesson says before its second question leaves that answer to the reader', () => {
  // The lines a reader has passed by then: the text, and what the figure says at each step.
  const before = id => {
    const lesson = LOOP_LESSONS.find(item => item.id === id), flow = id === 'stress' ? null : loopFlowStages(loopCase(id).result, id);
    return [lesson.intro, lesson.question, lesson.finding, ...Object.values(lesson.predictionNotes), lesson.takeaway, lesson.pitfall,
      ...(id === 'stress' ? [] : [flow.intro, flow.note, ...flow.stages.flatMap(stage => [stage.title, stage.copy])])].filter(Boolean);
  };
  // Lesson 1 asks when a fall starts to cost more. Nothing above may say it is the purchase.
  for (const copy of before('build')) assert.doesNotMatch(copy, /costs? (you )?more|(once|after|when) you buy/i, copy);
  // Lesson 2 asks who loses more dollars. Nothing above may say the debt adds none.
  for (const copy of before('stress')) assert.doesNotMatch(copy, /friend|lose the same|whose money|not add to the loss/i, copy);
  // Lesson 3 asks what a lower price does to a withdrawal. The old caution said a fall can block one.
  for (const copy of before('unwind')) assert.doesNotMatch(copy, /price fall|lower price|block/i, copy);
});

test('the wstETH lesson lists “one, the other, both” as written and shuffles its second question', () => {
  const [first, second] = wsteth;
  assert.deepEqual(first.choices.map(([, label]) => label), ['Your health factor.', 'The WETH you would keep after selling and repaying.', 'Both.']);
  assert.equal(first.listed, true);
  assert.equal(first.choices.findIndex(([value]) => value === first.right), 1, 'The right answer is not the first one listed.');
  assert.equal(second.listed, false);
  assert.equal(second.right, 'boundary');
});

test('the yield lessons list a scale as written, shuffle the rest, and do not answer a question in its own wording', () => {
  const listed = yieldTrading.filter(item => item.listed).map(item => item.id + ' ' + item.which);
  assert.deepEqual(listed, ['timing first', 'timing second']);
  const timing = yieldTrading.filter(item => item.id === 'timing');
  // One case, the other, then neither. Then less, the same, more.
  assert.deepEqual(timing[0].choices.map(([value]) => value), ['early', 'late', 'same']);
  assert.deepEqual(timing[1].choices.map(([value]) => value), ['less', 'same', 'more']);
  assert.equal(timing[1].choices.findIndex(([value]) => value === timing[1].right), 1);
  // The old lesson 3 question said the result ("earns the same either way") and asked why.
  for (const item of yieldTrading) for (const text of item.text) assert.doesNotMatch(text, /\bWhy\b|either way\. Why|, if anyone,/, name(item) + ': ' + text);
  // No yield lesson asks a "why" question, and none keeps a reason.
  for (const lesson of YIELD_LESSONS) assert.equal(lesson.reason, undefined, lesson.id);
});

test('the range-choice lessons list the less-or-more scale as written, shuffle the rest, and state no result in a question', () => {
  assert.deepEqual(rangeChoices.filter(item => item.listed).map(item => item.id + ' ' + item.which), ['fee-tiers second']);
  const [next] = rangeChoices.filter(item => item.listed);
  assert.deepEqual(next.choices.map(([value]) => value), ['less', 'same', 'more']);
  assert.match(next.text.at(-1), /less, the same, or more\?$/);
  // The old questions gave their result and asked for the reason ("earns more here. What explains that result?").
  for (const item of rangeChoices) for (const text of item.text) assert.doesNotMatch(text, /\bWhy\b|What explains|recover less/, name(item) + ': ' + text);
  // Lesson 3 once offered two answers that both said leaving the claim alone ends ahead.
  const moved = rangeChoices.find(item => item.id === 'range-management' && item.which === 'second');
  assert.deepEqual(moved.choices.map(([, label]) => label), ['The one left alone is ahead by more than $15.', 'The one left alone is ahead by the $15 only.', 'The moved one is ahead.']);
  // One case per lesson and no "why" question.
  for (const lesson of MANAGEMENT_LESSONS) for (const key of ['situations', 'reasoning', 'reasons']) assert.equal(lesson[key], undefined, lesson.id + ' ' + key);
});

test('the recorded-case lessons ask about the claim and not about the record, list a scale as written and shuffle the rest', () => {
  // Lesson 3's two questions run from worse to better for the claim. The other four name places, tokens or owners.
  assert.deepEqual(recordedCases.filter(item => item.listed).map(item => item.id + ' ' + item.which), ['period-vs-holding first', 'period-vs-holding second']);
  const [first, second] = recordedCases.filter(item => item.listed);
  assert.deepEqual(first.choices.map(([value]) => value), ['less', 'same', 'more']); assert.match(first.text[0], /less, the same, or more\?$/);
  assert.deepEqual(second.choices.map(([value]) => value), ['further', 'stays', 'catches']); assert.match(second.text.at(-1), /fall further behind, stay \$0\.51 behind, or catch up\?$/);
  // Listed as written, the right answer does not sit in one place both times.
  assert.deepEqual([first, second].map(item => item.choices.findIndex(([value]) => value === item.right)), [0, 2]);
  // The old questions asked what two observations allow, what to compare, and why a stated result happened.
  for (const item of recordedCases) for (const text of [...item.text, ...item.choices.map(([, label]) => label)]) {
    assert.doesNotMatch(text, /\bWhy\b|What must have happened|observation|could have|what would you compare|checkpoint|\bposition\b|principal/i, name(item) + ': ' + text);
  }
  // Lesson 1 once held "the same amount traded" still. Its question now changes one thing: whether the owner collected.
  const collected = recordedCases.find(item => item.id === 'fees-over-time' && item.which === 'second');
  assert.doesNotMatch(collected.text.join(' '), /same amount/); assert.match(collected.text[0], /collected the fees into a wallet\. This owner left them waiting/);
  // No recorded lesson keeps a second question, a reason or a panel above its question.
  for (const lesson of recordedLessons) for (const key of ['reasoning', 'reasons', 'reasonEvidence', 'evidence']) assert.equal(lesson[key], undefined, lesson.id + ' ' + key);
});

test('what a recorded-case lesson says before its second question leaves that answer to the reader', () => {
  // The lines a reader has passed by then: the text, the outcome and its notes, and what the figure says once revealed.
  const before = id => {
    const lesson = recordedLessons.find(item => item.id === id), { figure } = lesson;
    return [lesson.intro, ...lesson.setup.facts.flat(), lesson.setup.action, lesson.setup.assumptions, lesson.prediction.question, lesson.finding, ...Object.values(lesson.prediction.notes),
      ...[figure.note, figure.locked, figure.caption, figure.key, ...(figure.table?.rows.flat() ?? [])].filter(Boolean)];
  };
  // Lesson 1 asks which of two claims earns more. Nothing above may say that waiting fees earn nothing, or that liquidity sets the share.
  for (const copy of before('fees-over-time')) assert.doesNotMatch(copy, /liquidity|earn nothing|both earn/i, copy);
  // Lesson 2 asks where a claim of ETH alone has to sit. Nothing above may say which part of a range holds which token.
  for (const copy of before('claim-tokens')) assert.doesNotMatch(copy, /above the price|below the price|range order|part of (its|a|the) range/i, copy);
  // Lesson 3 asks what a fall in ETH does to the comparison. Nothing above may show the eighth check or say the claim gets ahead.
  // (One note says a claim is never ahead before fees. The question counts the fees.)
  for (const copy of before('period-vs-holding')) assert.doesNotMatch(copy, /(?<!never )ahead of holding|catch|2,677\.18|\$0\.12/i, copy);
  const holding = recordedLessons.find(item => item.id === 'period-vs-holding');
  assert.equal(holding.figure.until, 6, 'The slider stops at the seventh check until the answer.');
});
