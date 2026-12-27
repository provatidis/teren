import test from 'node:test';
import assert from 'node:assert/strict';
import * as full from '../public/models/cp50-v2.js';
import * as range from '../public/models/cl-range-v2.js';
import * as fullV1 from '../public/models/cp50-v1.js';
import * as rangeV1 from '../public/models/cl-range-v1.js';
import { holdingBand } from '../public/models/lp-break-even.js';
import { holdingBandText, holdingBandValue } from '../public/lib/holding-band.js';
import { shareOf, positionOf, SLIDER_STEPS } from '../public/lib/price-slider.js';

const close = (a, b, message) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), message ?? `${a} ≠ ${b}`);
const fullCase = patch => full.calculateScenario({ ...full.DEFAULT_SCENARIO, futurePrice: 4000, fees: 100, ...patch });
const rangeCase = patch => range.calculateRange({ ...range.DEFAULT_RANGE, ...patch });
const fullLine = patch => holdingBandText(holdingBand(fullCase(patch)), full.LIMITS.futurePrice);
const rangeLine = patch => holdingBandText(holdingBand(rangeCase(patch)), range.LIMITS.futurePrice);

test('the prices the fees cover follow the hand-worked full-range formula', () => {
  // $100 on $5,000: √(2 × 100 ÷ 5,000) is 0.2, so the root of the price can move a fifth either way.
  const { status, low, high } = holdingBand(fullCase());
  assert.equal(status, 'ahead'); close(low, 2000 * .8 ** 2); close(high, 2000 * 1.2 ** 2);
  // Costs come out of the fees first. Fees as an APR count as the cash they come to.
  assert.deepEqual(holdingBand(fullCase({ fees: 140, openingCost: 25, closingCost: 15 })), holdingBand(fullCase()));
  close(holdingBand(fullCase({ feeMode: 'apr', feeAPR: 36.5, feeDays: 20 })).high, 2880);
  // The later price changes nothing: fees and costs stay fixed when it moves.
  assert.deepEqual(holdingBand(fullCase({ futurePrice: 700 })), holdingBand(fullCase()));
});

test('matching holding at a price makes that price one end', () => {
  for (const futurePrice of [400, 1500, 2600, 4000]) {
    const band = holdingBand(full.calculateScenario(full.experimentScenario(fullCase({ futurePrice }), 'break-even')));
    close(futurePrice < 2000 ? band.low : band.high, futurePrice);
  }
  // Inside the range and beyond each of its edges.
  for (const futurePrice of [900, 1850, 2100, 2600]) {
    const band = holdingBand(range.calculateRange(range.matchHoldingFees(rangeCase({ futurePrice, closingCost: 12 }))));
    close(futurePrice < 2000 ? band.low : band.high, futurePrice);
  }
});

test('each line names prices that both labs’ own results agree with', () => {
  let seed = 7; const random = () => (seed = seed * 48271 % 2147483647) / 2147483647;
  const seen = new Set();
  for (let n = 0; n < 4000; n++) {
    const initialPrice = 1000 + random() * 4000, investment = 1000 + random() * 90000, ranged = n % 2 === 1;
    const lowerPrice = initialPrice * (.4 + random() * .9), kind = random();
    const patch = { investment, initialPrice, futurePrice: initialPrice, fees: kind < .1 ? 0 : investment * random() ** 3 * 1.2, openingCost: kind < .4 ? 0 : investment * random() * .02,
      ...(ranged ? { lowerPrice, upperPrice: lowerPrice * (1.05 + random()) } : {}) };
    const at = futurePrice => (ranged ? rangeCase : fullCase)({ ...patch, futurePrice }).difference;
    const { status, low, high } = holdingBand((ranged ? rangeCase : fullCase)(patch)), near = investment * 1e-9;
    seen.add((ranged ? 'range ' : 'full ') + status + (status === 'behind' ? '' : (low > 0 ? ' from' : '') + (high < Infinity ? ' to' : '')));
    if (status === 'behind') for (const price of [1, initialPrice, 9e6]) assert.ok(at(price) < 0);
    if (status === 'level') for (const price of [Math.max(low, 1), Math.min(high, 9e6)]) assert.ok(Math.abs(at(price)) < .005 + near);
    if (status !== 'ahead') continue;
    assert.ok(at(initialPrice) > 0);
    // Just inside and just outside each end. A few cents of fees cover a stretch narrower than a dollar.
    const step = Math.min(1, (Math.min(high, initialPrice * 2) - low) / 4);
    if (low > .02) { assert.ok(at(Math.max(.01, low - step)) < near, 'below the lower end'); assert.ok(at(low + step) > -near, 'above the lower end'); } else if (low === 0) assert.ok(at(.01) > -near);
    if (high < 9e6) { assert.ok(at(high + step) < near, 'above the higher end'); assert.ok(at(high - step) > -near, 'below the higher end'); } else if (high === Infinity) assert.ok(at(1e7) > -near);
  }
  for (const shape of ['full ahead from to', 'full ahead to', 'full behind', 'full level from to', 'range ahead from to', 'range ahead from', 'range ahead to', 'range behind', 'range level from to', 'range level from', 'range level to']) assert.ok(seen.has(shape), shape);
});

test('the line says what the fees cover in every case', () => {
  assert.equal(fullLine(), 'Beats holding from $1,280.00 to $2,880.00');
  assert.equal(fullLine({ openingCost: 40 }), 'Beats holding from $1,428.32 to $2,667.68');
  assert.equal(fullLine({ fees: 2600 }), 'Beats holding below $8,159.22');
  assert.equal(fullLine({ fees: 0 }), 'Matches holding only at $2,000.00');
  assert.equal(fullLine({ openingCost: 100 }), 'Matches holding only at $2,000.00');
  assert.equal(fullLine({ openingCost: 150 }), 'Behind holding at every ETH price');
  assert.equal(fullLine({ initialPrice: .5, futurePrice: .5, fees: .01 }), 'Beats holding only near $0.50');
  assert.equal(rangeLine(), 'Matches holding only at $2,000.00');
  assert.equal(rangeLine({ fees: 60 }), 'Beats holding from $1,865.28 to $2,139.42');
  // A starting price outside the range: one token on that side, whatever the price does there.
  const above = { lowerPrice: 1500, upperPrice: 1800 }, below = { lowerPrice: 2200, upperPrice: 2600 };
  assert.equal(rangeLine({ ...above, fees: 50 }), 'Beats holding above $1,695.30');
  assert.equal(rangeLine(above), 'Matches holding at $1,800.00 and above');
  assert.equal(rangeLine({ ...below, fees: 50 }), 'Beats holding below $2,320.36');
  assert.equal(rangeLine(below), 'Matches holding at $2,200.00 and below');
  assert.equal(rangeLine({ ...above, fees: 5000 }), 'Beats holding at any ETH price');
  assert.equal(rangeLine({ ...above, openingCost: 1 }), 'Behind holding at every ETH price');
  // A price no lab accepts is never named.
  assert.equal(fullLine({ initialPrice: 5e6, futurePrice: 5e6, fees: 1000 }), 'Beats holding above $675,444.68');
});

test('the comparison’s short value names the same prices as the line under the slider', () => {
  const above = { lowerPrice: 1500, upperPrice: 1800 }, below = { lowerPrice: 2200, upperPrice: 2600 }, seen = new Set();
  for (const [model, make, patch, text, note] of [
    [full, fullCase, {}, '$1,280.00 to $2,880.00'], [full, fullCase, { fees: 2600 }, 'Below $8,159.22'], [full, fullCase, { fees: 0 }, 'None', 'Matches at $2,000.00'],
    [full, fullCase, { openingCost: 150 }, 'None'], [full, fullCase, { initialPrice: .5, futurePrice: .5, fees: .01 }, 'Only near $0.50'],
    [range, rangeCase, { fees: 100 }, '$1,826.96 to $2,180.87'], [range, rangeCase, { ...above, fees: 50 }, 'Above $1,695.30'], [range, rangeCase, { ...above, fees: 5000 }, 'Any price'],
    [range, rangeCase, above, 'None', 'Matches at $1,800.00 and above'], [range, rangeCase, below, 'None', 'Matches at $2,200.00 and below'],
  ]) {
    const band = holdingBand(make(patch)), limits = model.LIMITS.futurePrice, value = holdingBandValue(band, limits), prices = said => said.match(/\$[\d,.]+\d/g) ?? [];
    assert.deepEqual([value.text, value.note], [text, note]);
    assert.deepEqual(prices(value.text + ' ' + (value.note ?? '')), prices(holdingBandText(band, limits))); seen.add(band.status);
  }
  assert.equal(seen.size, 3);
  // A setup saved before costs could be entered has its cash fees and no costs.
  assert.deepEqual(holdingBand(fullV1.calculateScenario(fullV1.DEFAULT_SCENARIO)), holdingBand(fullCase()));
  assert.deepEqual(holdingBand(rangeV1.calculateRange({ ...rangeV1.DEFAULT_RANGE, fees: 100 })), holdingBand(rangeCase({ fees: 100 })));
});

test('a price’s place on the slider agrees with the step that stands for it', () => {
  for (const [price, share] of [[500, 0], [1000, .25], [2000, .5], [4000, .75], [8000, 1]]) close(shareOf(price, 2000), share);
  for (const price of [612, 1280, 1999, 2880, 7000]) assert.ok(Math.abs(shareOf(price, 2000) - (positionOf(price, 2000) / SLIDER_STEPS + 1) / 2) <= .5 / (2 * SLIDER_STEPS) + 1e-12);
});
