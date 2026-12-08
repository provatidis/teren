import test from 'node:test';
import assert from 'node:assert/strict';
import { loopCase, checkLoopUnderstanding, exposureByStep, outrightHolderCase, lowerPriceUnwindCase, LOWER_UNWIND_PRICE } from '../public/models/loop-lessons.js';
import { LOOP_LESSONS } from '../public/learning/borrowing-loops.js';
import { LOOP_DEFAULTS, calculateLoop } from '../public/models/borrowing-loop-v1.js';
import { readLoopHash } from '../public/lib/loop-links.js';
import { readLessonArrival } from '../public/lib/lending-links.js';
import { formatTokenQuantity as fmt } from '../public/lib/format.js';

const close = (actual, expected, tolerance = 1e-9) => assert.ok(Math.abs(actual - expected) < tolerance, actual + ' is not ' + expected);
const lesson = id => LOOP_LESSONS.find(item => item.id === id);
const said = item => [item.question, item.finding, ...Object.values(item.predictionNotes), item.applicationContext, item.applicationQuestion,
  ...item.applications.map(([, text]) => text), ...Object.values(item.applicationFeedbackByChoice)];

test('lesson 1: a price fall first costs more after the purchase, and assets minus debt has not moved', () => {
  const example = loopCase('build'), before = structuredClone(example), { result } = example;
  // The first question's case: 5,000 USDC becomes 2.5 ETH, and both are supplied.
  assert.deepEqual([result.rounds[0].borrowed, result.rounds[0].purchased, result.end.collateralTokens, result.end.collateralValue, result.end.debt], [5000, 2.5, 7.5, 15000, 5000]);
  assert.deepEqual([result.initial.netAssets, result.end.netAssets], [10000, 10000]);
  assert.match(lesson('build').question, /borrow 5,000 USDC, buy 2\.5 ETH with it and supply that ETH/);
  assert.match(lesson('build').finding, /^It stays the same: \$10,000\. You now have 7\.5 ETH supplied, worth \$15,000, and you owe 5,000 USDC\.$/);
  // USDC left in a wallet is still owned, so the note says what the debt bought.
  assert.match(lesson('build').predictionNotes.less, /You own the 2\.5 ETH it bought, worth \$5,000 at this price\.$/);
  assert.doesNotMatch(lesson('build').predictionNotes.less, /bought nothing/);
  // The second question: ETH owned rises at the purchase. Supplying moves it; it does not add any.
  const steps = example.application;
  assert.deepEqual(steps, exposureByStep(result));
  assert.equal(steps.start, 5);
  assert.deepEqual(steps.steps.map(step => [step.action, step.owned, step.backing, step.debt, step.costsMore]),
    [['borrow', 5, 5, 5000, false], ['swap', 7.5, 5, 5000, true], ['supply', 7.5, 7.5, 5000, true]]);
  assert.equal(steps.steps.find(step => step.costsMore).action, 'swap');
  for (const [answer, right] of [['borrow', false], ['buy-eth', true], ['supply-eth', false]]) assert.equal(checkLoopUnderstanding('build', answer).passed, right);
  // A small fall costs dollars in proportion to the ETH owned, with the USDC debt fixed.
  for (const step of steps.steps) {
    const fall = 100, cost = step.owned * fall;
    assert.equal(cost > steps.start * fall, step.costsMore);
  }
  for (const copy of Object.values(lesson('build').applicationFeedbackByChoice)) assert.match(copy, /7\.5 ETH|2\.5 ETH/);
  assert.deepEqual(example, before);
});

test('lesson 2: the loop loses about half, and an outright holder of the same ETH loses the same dollars', () => {
  const example = loopCase('stress'), before = structuredClone(example), { result } = example;
  const item = lesson('stress'), friend = example.application;
  // The first question states what each side holds, so nobody adds up three rounds.
  assert.deepEqual([result.end.collateralTokens, result.end.debt, result.input.future, result.ownCapital], [9.375, 8750, 1500, 10000]);
  assert.match(item.question, /ETH falls by a quarter, to \$1,500\. Holding 5 ETH loses a quarter of its \$10,000\..*with 9\.375 ETH and 8,750 USDC of debt\?$/);
  assert.equal(1 - result.input.future / result.input.start, .25);
  assert.equal(result.ownCapital - result.holdingValue, 2500);
  assert.equal(friend.loopLoss, 4687.5);
  assert.equal(friend.loopShare, .46875, 'Nearer a half than a third.');
  assert.ok(Math.abs(friend.loopShare - 1 / 2) < Math.abs(friend.loopShare - 1 / 3));
  assert.match(item.finding, /^About half: \$4,687\.50\..*8,750 USDC debt does not shrink\. Holding loses \$2,500\.$/);
  assert.equal(result.end.debt, result.start.debt);
  // The notes: 5 ETH would lose a quarter; one round loses 37.5%.
  assert.deepEqual([friend.oneRound.end.collateralTokens, friend.oneRound.ownCapital - friend.oneRound.end.netAssets], [7.5, 3750]);
  assert.match(item.predictionNotes.third, /7\.5 ETH loses \$3,750, or 37\.5%\.$/);
  assert.match(item.predictionNotes.quarter, /if the loop held 5 ETH\. It holds 9\.375\.$/);
  // The second question: same ETH, no debt. The same dollars, from a larger sum of their own.
  assert.deepEqual(friend, outrightHolderCase(result));
  assert.deepEqual([friend.tokens, friend.ownMoney, friend.loss, friend.share], [9.375, 18750, 4687.5, .25]);
  assert.equal(friend.loss, friend.loopLoss);
  assert.match(item.applicationContext, /9\.375 ETH outright, with no debt: \$18,750 of their own money\. Your loop holds the same 9\.375 ETH on \$10,000 of yours\. ETH falls to \$1,500\./);
  for (const copy of Object.values(item.applicationFeedbackByChoice)) assert.match(copy, /both lose \$4,687\.50/);
  assert.match(item.applicationFeedbackByChoice.same, /nearly half of your money and a quarter of theirs/);
  for (const [answer, right] of [['friend', false], ['loop', false], ['same', true]]) assert.equal(checkLoopUnderstanding('stress', answer).passed, right);
  // Below its boundary a loan can be liquidated. Nothing says it is, or that ETH is taken.
  assert.ok(result.end.healthFactor > 1);
  for (const copy of said(item)) assert.doesNotMatch(copy, /is liquidated|will be liquidated|ETH is taken|liquidation starts/i, copy);
  assert.match(item.applicationFeedbackByChoice.same, /your loan can be liquidated if ETH keeps falling/);
  assert.deepEqual(example, before);
});

test('lesson 3: repaying frees the next withdrawal, and a lower price makes the first one smaller', () => {
  const example = loopCase('unwind'), before = structuredClone(example), { result, input } = example;
  const item = lesson('unwind'), lower = example.application;
  assert.deepEqual(lower, lowerPriceUnwindCase(input));
  // The first question's figures, from the lesson's own unwind.
  const [withdraw, sell, repay] = result.unwind.actions;
  assert.deepEqual([withdraw.action, sell.action, repay.action], ['withdraw', 'sell', 'repay']);
  assert.equal(fmt(lower.neededTokens, 1), '4.4');
  assert.equal(fmt(withdraw.amount, 2), '3.7');
  assert.ok(withdraw.amount < lower.neededTokens, 'The loan lets less leave than it takes to repay everything.');
  // Even the exact limit, with no margin, is short of it: the walkthrough's margin is not what makes it two passes.
  const spare = (result.end.collateralValue - result.end.debt / (input.threshold / 100)) / input.future;
  assert.ok(withdraw.amount < spare && spare < lower.neededTokens);
  close(withdraw.amount, spare * .95);
  assert.match(item.question, /Selling about 4\.4 ETH would raise enough USDC to repay the whole debt\. The loan lets less than that leave: this walkthrough withdraws 3\.70 ETH first\./);
  assert.deepEqual([fmt(lower.firstProceeds, 0), fmt(lower.debtAfterFirstRepayment, 0)], ['7,378', '1,357']);
  assert.equal(sell.position.debt, result.end.debt, 'Selling and holding the USDC leave the debt where it was.');
  assert.ok(repay.position.debt < result.end.debt);
  assert.match(item.finding, /^Repaying\. The sale brings 7,378 USDC, and paying it in cuts the debt to 1,357 USDC\./);
  assert.equal(lower.reference.passes, 2);
  // The second question: the same loop and debt at $1,500, still above its boundary.
  assert.equal(LOWER_UNWIND_PRICE, 1500);
  assert.deepEqual(lower.input, { ...input, future: 1500 });
  assert.equal(lower.result.end.debt, result.end.debt);
  assert.equal(fmt(result.end.debt, 0), '8,735');
  assert.ok(lower.result.end.healthFactor > 1);
  assert.deepEqual([fmt(lower.reference.firstWithdrawal, 2), fmt(lower.firstWithdrawal, 2)], ['3.7', '1.97']);
  assert.ok(lower.firstWithdrawal < lower.reference.firstWithdrawal);
  assert.deepEqual([lower.passes, fmt(lower.remainingTokens, 2), fmt(lower.reference.remainingTokens, 2)], [3, '3.51', '4.97']);
  // More has to be sold at the lower price, while less can leave.
  assert.ok(result.end.debt / 1500 > result.end.debt / 2000);
  assert.match(item.applicationContext, /ETH is at \$1,500 instead of \$2,000.*You still owe 8,735 USDC, and the loan is still above its liquidation boundary\./);
  assert.match(item.applicationQuestion, /^At \$2,000 the first withdrawal was 3\.70 ETH\./);
  for (const copy of Object.values(item.applicationFeedbackByChoice)) assert.match(copy, /1\.97 ETH/), assert.match(copy, /about \$1,167/);
  assert.match(item.applicationFeedbackByChoice.smaller, /three passes instead of two, and you finish with 3\.51 ETH instead of 4\.97/);
  // At the boundary nothing is spare and the unwind cannot start.
  assert.equal(fmt(result.end.boundaryPrice, 0), '1,167');
  assert.equal(calculateLoop({ ...input, future: 1167 }).unwind.status, 'blocked');
  assert.throws(() => lowerPriceUnwindCase(input, 1167), RangeError);
  for (const [answer, right] of [['smaller', true], ['same', false], ['larger', false]]) assert.equal(checkLoopUnderstanding('unwind', answer).passed, right);
  // The caution: in and out at an unchanged price returns less than went in.
  assert.equal(input.future, input.start);
  assert.deepEqual([fmt(lower.reference.remainingTokens, 2), fmt(lower.roundTripCost, 0)], ['4.97', '52']);
  close(lower.roundTripCost, result.buildCosts + result.unwind.costs, 1e-6);
  assert.equal(item.pitfall, 'Going in and coming out both cost swaps. At an unchanged price you get back 4.97 of your 5 ETH: about $52 less.');
  // The old caution points at the new answer, so it is said with the answer and not before it.
  for (const copy of [item.intro, item.question, item.finding, ...Object.values(item.predictionNotes), item.takeaway, item.pitfall]) assert.doesNotMatch(copy, /price fall|lower price|block/i, copy);
  assert.deepEqual(example, before);
});

test('lesson 3’s lab link opens the lower-price loop on its unwind', () => {
  const example = loopCase('unwind'), evidence = lesson('unwind').answerEvidence(example);
  assert.equal(evidence.explore.text, 'Step through the unwind at $1,500 in the lab ↗');
  // The price control is two sections above the walkthrough, so the panel says where it is.
  assert.equal(evidence.note, 'Opens the same loop at $1,500, on its unwind walkthrough. To try another price, change it under “Change conditions”, further up that page.');
  const link = new URL(evidence.explore.href, 'https://teren.sh/lending.html');
  assert.equal(link.pathname, '/lending.html');
  // It lands on the walkthrough with the lesson's question above it. "from=lesson" stays in the address.
  assert.deepEqual(readLessonArrival(link.search), { lab: 'loop', place: 'unwind', ask: 'unwind', marked: true, search: '?from=lesson' });
  const shared = readLoopHash(link.hash);
  assert.equal(shared.status, 'ready');
  assert.deepEqual(shared.input, { ...LOOP_DEFAULTS, rounds: 3, future: 1500 });
  // Only a lesson link can ask for a landing, and only for a part the lab has.
  for (const search of ['', '?show=unwind', '?from=lesson', '?from=lesson&show=build', '?from=saved&show=unwind']) assert.equal(readLessonArrival(search).place, null, search);
  // The other two lessons need no panel under their answer.
  for (const id of ['build', 'stress']) assert.equal(lesson(id).answerEvidence, undefined);
  for (const item of LOOP_LESSONS) assert.equal(item.applicationEvidence, undefined, 'No figure above a question shows its answer.');
});
