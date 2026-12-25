import test from 'node:test';
import assert from 'node:assert/strict';
import { LENDING_LESSONS } from '../public/learning/lending-essentials.js';
import { LOOP_LESSONS } from '../public/learning/borrowing-loops.js';
import { LST_DISCOUNT_LESSON, lstDiscountCase } from '../public/learning/lst-discount-lesson.js';
import { lendingCase, BOTH_SIDES_RATES } from '../public/models/lending-lessons.js';
import { loopCase } from '../public/models/loop-lessons.js';
import { lessonLabPath, readLessonArrival, lendingPrompt, readLoanHash } from '../public/lib/lending-links.js';
import { readLoopHash } from '../public/lib/loop-links.js';
import { readLSTHash } from '../public/lib/lst-links.js';

const arrival = href => readLessonArrival(new URL(href, 'https://teren.sh/').search);
const hash = href => new URL(href, 'https://teren.sh/').hash;

test('every lending lesson says where its first link lands, in the lab that link opens', () => {
  assert.deepEqual(LENDING_LESSONS.map(item => [item.id, item.lab]), [['supply', 'time'], ['borrow', 'balances'], ['conditions', 'health'], ['respond', 'responses']]);
  assert.deepEqual(LOOP_LESSONS.map(item => [item.id, item.lab]), [['build', 'outcome'], ['stress', 'outcome'], ['unwind', 'unwind']]);
  for (const item of LENDING_LESSONS) assert.deepEqual(readLessonArrival(lessonLabPath(item.lab).slice('lending.html'.length)), { lab: 'loan', place: item.lab, ask: null, marked: true, search: '?from=lesson' });
  for (const item of LOOP_LESSONS) assert.equal(readLessonArrival(lessonLabPath(item.lab).slice('lending.html'.length)).lab, 'loop');
  // The wstETH lesson's link follows the stage on screen. Every stage lands on the market discount.
  for (const stage of Object.values(lstDiscountCase().stages)) assert.deepEqual(arrival(stage.href), { lab: 'lst', place: 'discount', ask: null, marked: true, search: '?from=lesson' });
});

test('seven answer links hand a question over, each to its own place, in the lab’s words and under the lesson’s name', () => {
  const named = id => [...LENDING_LESSONS, ...LOOP_LESSONS, LST_DISCOUNT_LESSON].find(item => item.id === id).short;
  const prompts = {
    supply: ['price', 'supply', 'Lower ETH’s price again. What happens to your supplied ETH, and to its dollar value?'],
    borrow: ['loan', 'borrow', 'Keep ETH at $1,800. Borrow less in your starting loan. What happens to the health factor?'],
    conditions: ['time', 'conditions', 'Move the elapsed time from the start to one year. How do the supply and borrow rates explain what happens to the health factor?'],
    respond: ['responses', 'respond', 'At $1,500, spend the same $1,000 each way. Then let ETH fall again. Which of the two becomes eligible for liquidation first?'],
    unwind: ['unwind', 'unwind', 'Step through until the debt reaches zero. Where is the ETH you’re keeping? Take the last step.'],
    discount: ['discount', 'discount', 'Move the market discount. Can it push this loan below a health factor of 1?'],
    bonus: ['liquidation', 'discount', 'Keep the debt repaid at 50%. Raise the liquidation bonus. Does more debt get repaid, or is more wstETH removed?'],
  };
  for (const [ask, [place, lesson, copy]] of Object.entries(prompts)) {
    assert.deepEqual(lendingPrompt(ask), { label: 'From ' + named(lesson) + ':', copy }, ask);
    assert.equal(lessonLabPath(place, ask), 'lending.html?from=lesson&show=' + place + '&ask=' + ask);
    assert.deepEqual([readLessonArrival('?from=lesson&show=' + place + '&ask=' + ask).ask, readLessonArrival('?from=lesson&show=' + place + '&ask=' + ask).search], [ask, '?from=lesson']);
  }
  for (const ask of [undefined, null, '', 'build', 'stress', 'lesson', '__proto__', 'constructor']) assert.equal(lendingPrompt(ask), null, String(ask));
  // The labs keep their own labels. The lessons say "can be liquidated"; the lab says "liquidation boundary".
  assert.doesNotMatch(JSON.stringify(Object.keys(prompts).map(lendingPrompt)), /your claim|can be liquidated|position/);
  // The reader edits beside a prompt. These three once stated a number or a result the reader could change,
  // and one sent them to a button only a phone has. The threshold of 1 is the only figure left in them.
  for (const ask of ['supply', 'conditions', 'discount']) assert.doesNotMatch(lendingPrompt(ask).copy.replace('a health factor of 1?', ''), /\d|Full result|already|rises|grows|stays fixed/, ask);
});

test('a landing or a question the lab does not have shows nothing, and “from=lesson” always stays', () => {
  // Without the lesson marker nothing lands; the rest of the address is kept.
  for (const search of ['?show=time', '?from=saved&show=time&ask=conditions', '?from=lesson&from=lesson&show=time']) {
    const read = readLessonArrival(search);
    assert.deepEqual([read.lab, read.place, read.ask, read.marked], [null, null, null, true], search);
  }
  assert.deepEqual(readLessonArrival('?from=lesson'), { lab: null, place: null, ask: null, marked: false, search: '?from=lesson' });
  assert.deepEqual(readLessonArrival(''), { lab: null, place: null, ask: null, marked: false, search: '' });
  // A question shows only at the place it belongs to, and only one of each part counts.
  assert.deepEqual(readLessonArrival('?from=lesson&show=health&ask=conditions'), { lab: 'loan', place: 'health', ask: null, marked: true, search: '?from=lesson' });
  assert.deepEqual(readLessonArrival('?from=lesson&show=unwind&ask=bonus').ask, null);
  for (const search of ['?from=lesson&show=nowhere&ask=supply', '?from=lesson&show=time&show=price', '?from=lesson&ask=supply', '?from=lesson&show=__proto__']) {
    const read = readLessonArrival(search);
    assert.deepEqual([read.place, read.ask, read.search], [null, null, '?from=lesson'], search);
  }
  assert.deepEqual(readLessonArrival('?a=1&from=lesson&show=price&ask=supply&b=2').search, '?a=1&from=lesson&b=2');
  assert.throws(() => lessonLabPath('nowhere'), RangeError); assert.throws(() => lessonLabPath('time', 'supply'), RangeError); assert.throws(() => lessonLabPath(undefined, 'supply'), RangeError);
  assert.equal(lessonLabPath(), 'lending.html?from=lesson');
});

test('lesson 1’s answer link opens the question’s own case: collateral on, nothing borrowed, ETH at half its price', () => {
  const lesson = LENDING_LESSONS.find(item => item.id === 'supply'), example = lendingCase('supply'), evidence = lesson.answerEvidence(example);
  assert.deepEqual([evidence.title, evidence.note, evidence.explore.text], ['See it in the lab', 'Opens the 5.1 ETH with collateral on, nothing borrowed and ETH at $1,000.', 'See the halved price in the lab ↗']);
  assert.deepEqual(arrival(evidence.explore.href), { lab: 'loan', place: 'price', ask: 'supply', marked: true, search: '?from=lesson' });
  const shared = readLoanHash(hash(evidence.explore.href));
  assert.equal(shared.status, 'ready');
  assert.deepEqual([shared.input.collateralEnabled, shared.input.borrow, shared.input.future, shared.input.days], [true, 0, 1000, 365]);
  // What the lab then shows is the lesson's answer: all 5.1 ETH kept, worth $5,100, and no debt to liquidate.
  const end = example.application.result.end;
  assert.deepEqual([end.collateralTokens.toFixed(1), Math.round(end.collateralValue), end.debt], ['5.1', 5100, 0]);
  assert.match(lesson.applicationFeedback, /all 5\.1 ETH stays yours\. Its dollar value still follows ETH’s price: \$5,100 after the fall\./);
});

test('lesson 3’s answer link opens the question’s loan at its start, and a year there raises the health factor', () => {
  const lesson = LENDING_LESSONS.find(item => item.id === 'conditions'), example = lendingCase('conditions'), evidence = lesson.answerEvidence(example);
  assert.deepEqual([evidence.title, evidence.note, evidence.explore.text], ['See it in the lab', 'Opens the same loan at the start, with 3% on the supplied ETH and 2% on the debt.', 'Run the year in the lab ↗']);
  assert.deepEqual(arrival(evidence.explore.href), { lab: 'loan', place: 'time', ask: 'conditions', marked: true, search: '?from=lesson' });
  const shared = readLoanHash(hash(evidence.explore.href));
  assert.deepEqual([shared.status, shared.input.days, shared.input.supplyAPR, shared.input.borrowAPR, shared.input.future, shared.input.start], ['ready', 0, 3, 2, 2000, 2000]);
  assert.deepEqual(BOTH_SIDES_RATES, { supplyAPR: 3, borrowAPR: 2 });
  assert.match(lesson.applicationContext, /supplied ETH grows by 3% and USDC debt grows by 2%/);
  // The prompt's "the debt grows, the health factor rises too, which side grew faster": 0.15 ETH against 100 USDC.
  const { result, year } = example.application;
  assert.deepEqual([result.end.healthFactor.toFixed(2), year.end.healthFactor.toFixed(2)], ['1.60', '1.62']);
  assert.deepEqual([(year.end.collateralTokens - result.end.collateralTokens).toFixed(2), Math.round(year.end.debt - result.end.debt)], ['0.15', 100]);
  assert.ok(year.end.collateralTokens / result.end.collateralTokens > year.end.debt / result.end.debt);
});

test('the other answer links keep their labels and cases, and gain their place and question', () => {
  const evidence = (lessons, id, example) => lessons.find(item => item.id === id).answerEvidence(example);
  const borrow = evidence(LENDING_LESSONS, 'borrow', lendingCase('borrow')), respond = evidence(LENDING_LESSONS, 'respond', lendingCase('respond')), unwind = evidence(LOOP_LESSONS, 'unwind', loopCase('unwind'));
  assert.deepEqual([borrow.explore.text, respond.explore.text, unwind.explore.text], ['Try a lower loan amount in the lab ↗', 'Make each choice at $1,500, then let ETH fall again ↗', 'Step through the unwind at $1,500 in the lab ↗']);
  assert.deepEqual([arrival(borrow.explore.href), arrival(respond.explore.href), arrival(unwind.explore.href)].map(read => [read.lab, read.place, read.ask]), [['loan', 'loan', 'borrow'], ['loan', 'responses', 'respond'], ['loop', 'unwind', 'unwind']]);
  assert.deepEqual([readLoanHash(hash(borrow.explore.href)).input.borrow, readLoanHash(hash(borrow.explore.href)).input.future], [7500, 1800]);
  assert.deepEqual([readLoanHash(hash(respond.explore.href)).input.future, readLoanHash(hash(respond.explore.href)).input.budget], [1500, 1000]);
  assert.equal(readLoopHash(hash(unwind.explore.href)).input.future, 1500);
  // The lab runs the fourth lesson's second fall, and its question asks what the lesson does not.
  assert.equal(respond.note, 'The lab makes each choice at the price you set, then lets ETH move again. It shows the price at which each loan becomes eligible for liquidation.');
  const market = LST_DISCOUNT_LESSON.answerEvidence();
  assert.deepEqual([arrival(market.explore.href).place, arrival(market.explore.href).ask, readLSTHash(hash(market.explore.href)).input.oracleMode], ['discount', 'discount', 'market']);
  // Build one loop and Repeat and change conditions keep one link each.
  for (const id of ['build', 'stress']) assert.equal(LOOP_LESSONS.find(item => item.id === id).answerEvidence, undefined);
});
