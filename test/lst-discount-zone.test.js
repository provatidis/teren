import test from 'node:test';
import assert from 'node:assert/strict';
import { LST_DEFAULTS, calculateLST } from '../public/models/lst-loop-v2.js';
import { boundaryDiscount, discountEdge, stripedFrom } from '../public/lib/lst-discount-zone.js';
import { formatTokenQuantity } from '../public/lib/format.js';

const loop = changes => calculateLST({ ...LST_DEFAULTS, ...changes });

test('the named discount is where the loan turns eligible, whatever the discount is now', () => {
  for (const targetExposure of [2, 3, 5]) for (const days of [0, 365, 1825]) {
    const at = boundaryDiscount(loop({ oracleMode: 'market', targetExposure, days }));
    for (const discount of [0, 20, 50]) assert.ok(Math.abs(boundaryDiscount(loop({ oracleMode: 'market', targetExposure, days, discount })) - at) < 1e-9);
    if (at > .01 && at < 49.99) assert.deepEqual([at - .001, at + .001].map(discount => loop({ oracleMode: 'market', targetExposure, days, discount }).end.status), ['above', 'eligible']);
  }
  assert.equal(discountEdge(loop({ oracleMode: 'market' })), 'Boundary: 29.65% discount');
});

test('a discount that changes nothing has no boundary of its own', () => {
  for (const changes of [{ oracleMode: 'rate' }, { oracleMode: 'market', targetExposure: 1 }, { oracleMode: 'market', targetExposure: 5, borrowAPR: 9, days: 1825 }])
    assert.equal(discountEdge(loop(changes)), 'Same at any discount', JSON.stringify(changes));
});

test('the stripes cover the eligible part of the slider: some, all or none', () => {
  assert.ok(Math.abs(stripedFrom(loop({ oracleMode: 'market' }), 50) - 29.65) < .01);
  assert.equal(stripedFrom(loop({ oracleMode: 'rate' }), 50), null);
  assert.equal(stripedFrom(loop({ oracleMode: 'market', targetExposure: 1 }), 50), null);
  for (const oracleMode of ['rate', 'market']) assert.equal(stripedFrom(loop({ oracleMode, targetExposure: 5, borrowAPR: 9, days: 1825 }), 50), 0);
  assert.equal(stripedFrom(null, 50), null);
});

test('the conversion rate ignores the discount, and a sale gets the market price with either oracle', () => {
  for (const targetExposure of [1, 2, 3]) {
    const [level, half] = [0, 50].map(discount => loop({ targetExposure, discount }).end);
    assert.equal(half.healthFactor, level.healthFactor);
    for (const discount of [0, 10, 20]) {
      const [rate, market] = ['rate', 'market'].map(oracleMode => loop({ targetExposure, discount, oracleMode }));
      assert.equal(market.end.marketPrice, rate.end.marketPrice);
      assert.deepEqual([rate.exits.weth.status, market.exits.weth.status, market.exits.weth.cash], ['complete', 'complete', rate.exits.weth.cash]);
    }
  }
});

test('a negative token amount has a proper minus sign', () => {
  assert.equal(formatTokenQuantity(-0.2098, 4), '−0.2098');
  assert.equal(formatTokenQuantity(-12345.5, 2), '−12,345.5');
});
