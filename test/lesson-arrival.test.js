import test from 'node:test';
import assert from 'node:assert/strict';
import { arrivalQuery, readArrival, sandboxPrompt, labPrompt, feesPrompt } from '../public/lib/lesson-arrival.js';
import { APPLIED_LESSONS } from '../public/learning/applied-liquidity.js';
import { MANAGEMENT_LESSONS } from '../public/learning/choosing-ranges.js';
import { LESSON_IDS, VARIANTS, lessonSetup, runLesson } from '../public/models/lesson-experiments.js';
import { lessonHandoff } from '../public/lib/lesson-handoff.js';
import { scenarioFromHash } from '../public/lib/scenario-links.js';
import { rangeFromHash } from '../public/lib/range-links.js';
import { calculateScenario } from '../public/models/cp50-v1.js';
import { usd } from '../public/lib/format.js';
import { initialState, deposit, swap } from '../public/amm.js';

test('a lab link names the lesson it came from, and the marker is read once and removed', () => {
  const labs = { 1: 'sandbox', 2: 'sandbox', 3: 'full', 4: 'full', 5: 'full', 6: 'range', 7: 'full' };
  for (const [lesson, lab] of Object.entries(labs)) {
    assert.equal(arrivalQuery(Number(lesson)), '?from=lesson-' + lesson);
    assert.deepEqual(readArrival(arrivalQuery(Number(lesson))), { lesson: Number(lesson), lab, marked: true, search: '' });
  }
  // Nothing else is a lesson with a lab prompt.
  for (const lesson of [0, 8, 9, undefined, 'x', '__proto__', 'constructor']) assert.equal(arrivalQuery(lesson), '', String(lesson));
  // No marker: nothing to show and nothing to rewrite.
  assert.deepEqual(readArrival(''), { lesson: null, lab: null, marked: false, search: '' });
  assert.deepEqual(readArrival('?other=1'), { lesson: null, lab: null, marked: false, search: '?other=1' });
  // Other parts of the address survive the marker's removal.
  assert.deepEqual(readArrival('?a=1&from=lesson-2&b=2'), { lesson: 2, lab: 'sandbox', marked: true, search: '?a=1&b=2' });
});

test('a marker that is not exactly one known lesson shows nothing, and is still removed', () => {
  for (const value of ['lesson-8', 'lesson-9', 'lesson-0', 'lesson-12', 'lesson-', 'Lesson-1', ' lesson-1', 'lesson-1 ', '1', '', 'lesson-1<script>', 'lesson-__proto__', 'constructor']) {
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
  for (const lesson of [0, 1, 2, 8, null, undefined, 'lesson-3']) assert.equal(labPrompt(lesson, { initialPrice: 2000, futurePrice: 4000 }), null);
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

test('every lesson has exactly one lab prompt, and it asks for what the lesson’s own card asks', () => {
  for (const [index, id] of LESSON_IDS.entries()) for (let variant = 0; variant < VARIANTS; variant++) {
    const lesson = index + 1, outcome = runLesson(id, lessonSetup(id, variant), variant), handoff = lessonHandoff(id, outcome);
    assert.equal(handoff.query, '?from=lesson-' + lesson);
    const arrival = readArrival(handoff.query);
    // The link opens the lab that shows the prompt.
    const lab = handoff.hash === '#swap-sandbox' ? 'sandbox' : handoff.hash.includes('cl-range') ? 'range' : 'full';
    assert.equal(arrival.lab, lab, id);
    const scenario = lab === 'full' ? scenarioFromHash(handoff.hash) : lab === 'range' ? rangeFromHash(handoff.hash) : null;
    const prompt = lab === 'sandbox' ? sandboxPrompt(lesson, { eth: 10, usdc: 20000, lp: 0 }) : labPrompt(lesson, scenario);
    assert.equal(prompt.label, 'From lesson ' + lesson + ':');
    assert.ok(prompt.copy.length > 20 && prompt.copy.length < 140, prompt.copy);
    assert.doesNotMatch(JSON.stringify(prompt), /NaN|undefined|your start\b/);
    // Each lab has its own prompts. The amount put in is the lab's "initial investment"; the claim is "your claim" in both places.
    if (lab !== 'sandbox') assert.equal(sandboxPrompt(lesson, { eth: 1, usdc: 1, lp: 0 }), null);
  }
});

test('lesson 4’s lab prompt follows the direction of the price move it opens', () => {
  const seen = [];
  for (let variant = 0; variant < VARIANTS; variant++) {
    const outcome = runLesson('loss-vs-profit', lessonSetup('loss-vs-profit', variant), variant);
    const scenario = scenarioFromHash(lessonHandoff('loss-vs-profit', outcome).hash), { copy } = labPrompt(4, scenario);
    const bare = calculateScenario(scenario), gap = bare.breakEvenFees, start = scenario.investment;
    const withFees = fees => calculateScenario({ ...scenario, fees });
    if (scenario.futurePrice < scenario.initialPrice) {
      seen.push('fell');
      assert.equal(copy, 'Keep ETH at ' + usd(scenario.futurePrice) + '. Can fees put you ahead of holding while you’re still down on your initial investment?');
      const ahead = withFees(gap + 1);
      assert.ok(ahead.lpValue > ahead.holdValue && ahead.lpValue < start, 'The prompt can be answered yes in the lab.');
    } else {
      seen.push('rose');
      assert.equal(copy, 'Add fees. Can you gain on your initial investment and still trail holding?');
      const part = withFees(gap / 2);
      assert.ok(part.lpValue > start && part.lpValue < part.holdValue, 'The prompt can be answered yes in the lab.');
    }
  }
  assert.deepEqual(seen, ['rose', 'fell', 'rose']);
  assert.equal(labPrompt(4, { initialPrice: 2000, futurePrice: 2000 }).copy, 'Change the future price, then add fees. Compare the result with your initial investment and with holding.');
  // The other prompts do not depend on the scenario.
  assert.equal(labPrompt(3, {}).copy, 'Move ETH away from its starting price, then bring it back. What happens to your claim?');
  assert.equal(labPrompt(5, {}).copy, 'Match holding, then move the price. Does the match hold?');
  assert.equal(labPrompt(6, {}).copy, 'Move the price past each edge. Where does your claim run out of a token?');
  assert.equal(labPrompt(7, {}).copy, 'Add a cost. How does your example compare with holding now?');
});

test('the two later lessons with a lab prompt are named in the marker, and each prompt is headed by the lesson’s own name', () => {
  for (const [name, lab] of [['period-vs-holding', 'range'], ['fee-tiers', 'fees']]) {
    assert.equal(arrivalQuery(name), '?from=' + name);
    assert.deepEqual(readArrival('?from=' + name), { lesson: name, lab, marked: true, search: '' });
    assert.deepEqual(readArrival('?a=1&from=' + name), { lesson: name, lab, marked: true, search: '?a=1' });
  }
  // These examples are kept separate too, without adding a prompt.
  for (const name of ['range-width', 'range-management', 'claim-tokens']) {
    assert.deepEqual(readArrival(arrivalQuery(name)), { lesson: name, lab: 'range', marked: true, search: '' });
    assert.equal(labPrompt(name, {}), null);
  }
  for (const value of ['fee-tiers ', 'Fee-tiers', 'fees-over-time', 'lesson-fee-tiers']) {
    assert.deepEqual(readArrival('?from=' + encodeURIComponent(value)), { lesson: null, lab: null, marked: true, search: '' }, value);
    assert.equal(arrivalQuery(value), '', value);
  }
  assert.deepEqual(readArrival('?from=fee-tiers&from=fee-tiers'), { lesson: null, lab: null, marked: true, search: '' });
  const range = labPrompt('period-vs-holding', { initialPrice: 2000 }), fees = feesPrompt('fee-tiers');
  assert.equal(range.label, 'From ' + APPLIED_LESSONS.find(item => item.id === 'period-vs-holding').short + ':');
  assert.equal(fees.label, 'From ' + MANAGEMENT_LESSONS.find(item => item.id === 'fee-tiers').short + ':');
  assert.equal(range.copy, 'Lower the future ETH price by 10%, to about $1,800. How far behind holding does your position finish?');
  // Both ask about a result after fees or a share of them, so they say "your position" and "LPs", as those labs do.
  assert.doesNotMatch(JSON.stringify([range, fees]), /claim/);
});
