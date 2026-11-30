import test from 'node:test';
import assert from 'node:assert/strict';
import { SLIDER_STEPS, sliderSpan, priceAt, positionOf } from '../public/lib/price-slider.js';
import { LIMITS, calculateScenario as calculate, upgradeScenario } from '../public/models/cp50-v2.js';
const calculateScenario = input => calculate(upgradeScenario(input));
import { lessonSetup, runLesson, VARIANTS } from '../public/models/lesson-experiments.js';

const limits = LIMITS.futurePrice;
const starts = [2000, 1500, 3000, 2345.67, 0.5, 64000];

test('the slider runs from a quarter to four times the start, with the start exactly in the middle', () => {
  for (const start of starts) {
    assert.deepEqual(sliderSpan(start, limits), { low: start / 4, high: start * 4 });
    assert.equal(priceAt(0, start, limits), start, 'The middle is the starting price itself.');
    assert.equal(priceAt(-SLIDER_STEPS, start, limits), start / 4);
    assert.equal(priceAt(SLIDER_STEPS, start, limits), start * 4);
    // A halving is as far left as a doubling is right.
    assert.equal(positionOf(start / 2, start), -SLIDER_STEPS / 2);
    assert.equal(positionOf(start * 2, start), SLIDER_STEPS / 2);
    assert.equal(positionOf(start, start), 0);
    assert.ok(Object.is(positionOf(start, start), 0), 'No negative zero in the control.');
  }
});

test('prices rise with the position, are round amounts, and stay inside the span and the model’s limits', () => {
  for (const start of starts) {
    let last = 0;
    for (let position = -SLIDER_STEPS; position <= SLIDER_STEPS; position++) {
      const price = priceAt(position, start, limits);
      // Every step is a different price, and each price maps back to its own position:
      // the keyboard never stalls and the thumb never jumps after a release.
      assert.ok(price > last, start + ' at ' + position + ': ' + last + ' then ' + price);
      assert.equal(positionOf(price, start), position, start + ' at ' + position);
      assert.ok(price >= start / 4 && price <= start * 4 && price >= limits.min && price <= limits.max);
      assert.doesNotMatch(String(price), /\d\.\d{7,}/, 'No float noise: ' + price);
      // Every price the slider can pick is one the lab accepts.
      assert.doesNotThrow(() => calculateScenario({ investment: 5000, initialPrice: start, futurePrice: price, fees: 0 }));
      last = price;
    }
    // Round amounts no coarser than one step: readable, and fine enough to explore.
    assert.ok(priceAt(1, start, limits) > start && priceAt(1, start, limits) / start < 1.01);
  }
  assert.equal(priceAt(1, 2000, limits), 2010); assert.equal(priceAt(-1, 2000, limits), 1990);
  assert.equal(priceAt(-190, 2000, limits), 536); assert.equal(priceAt(-189, 2000, limits), 540); assert.equal(priceAt(-188, 2000, limits), 543);
  assert.equal(priceAt(100, 2000, limits), 4000); assert.equal(priceAt(-100, 2000, limits), 1000);
  // Positions outside the control, or between steps, settle on a step.
  assert.equal(priceAt(999, 2000, limits), 8000); assert.equal(priceAt(-999, 2000, limits), 500);
  assert.equal(priceAt(.4, 2000, limits), 2000);
});

test('moving away and back to the middle recovers the starting tokens exactly', () => {
  for (let variant = 0; variant < VARIANTS; variant++) {
    const setup = runLesson('token-balances', lessonSetup('token-balances', variant), variant).setup;
    const at = position => calculateScenario({ ...setup, fees: 0, futurePrice: priceAt(position, setup.initialPrice, limits) });
    const start = at(0);
    for (const away of [-200, -100, -37, 1, 58, 200]) {
      const moved = at(away);
      assert.notEqual(moved.pooled.eth, start.pooled.eth);
      // A rise leaves less ETH and more USDC; a fall the reverse.
      assert.equal(moved.pooled.eth < start.pooled.eth, away > 0);
      assert.equal(moved.pooled.usdc > start.pooled.usdc, away > 0);
      assert.deepEqual(at(0).pooled, start.pooled);
    }
    assert.deepEqual(start.pooled, start.held, 'At the start the position holds what holding holds.');
    // Each lesson variation opens at a price the slider can show.
    assert.ok(Math.abs(positionOf(setup.futurePrice, setup.initialPrice)) <= SLIDER_STEPS);
    // Sliding never changes fees or costs.
    const fixed = { ...setup, fees: 123.45, openingCost: 7 };
    for (const position of [-150, 0, 150]) {
      const result = calculateScenario({ ...fixed, futurePrice: priceAt(position, setup.initialPrice, limits) });
      assert.equal(result.feeIncome, 123.45);
    }
  }
});

test('a price beyond the slider rests at its end; the price is never changed to fit', () => {
  assert.equal(positionOf(20000, 2000), SLIDER_STEPS);
  assert.equal(positionOf(1, 2000), -SLIDER_STEPS);
  for (const bad of [0, -5, NaN, undefined, Infinity]) assert.equal(positionOf(bad, 2000), bad === Infinity ? SLIDER_STEPS : 0);
  assert.equal(positionOf(2000, 0), 0);
  // The span respects the model's limits at the extremes.
  assert.equal(sliderSpan(limits.max, limits).high, limits.max);
  assert.equal(sliderSpan(limits.min, limits).low, limits.min);
  assert.equal(priceAt(SLIDER_STEPS, limits.max, limits), limits.max);
});
