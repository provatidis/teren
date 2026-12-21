import test from 'node:test';
import assert from 'node:assert/strict';
import { validateLoan, LOAN_DEFAULTS, LOAN_LIMITS } from '../public/models/collateral-loan-v2.js';
import { validateLoop, LOOP_DEFAULTS, LOOP_LIMITS } from '../public/models/borrowing-loop-v1.js';
import { validateLST, LST_DEFAULTS } from '../public/models/lst-loop-v2.js';
import { LST_LIMITS } from '../public/models/lst-loop-v1.js';
import { validateLiquidation, LIQUIDATION_DEFAULTS, LIQUIDATION_LIMITS } from '../public/models/single-liquidation-v1.js';
import { parseNumber } from '../public/lib/number-field.js';

test('a message that names the allowed numbers names numbers that are allowed', () => {
  assert.equal(validateLoan({ ...LOAN_DEFAULTS, collateral: 0 }).collateral, 'Enter a number from 0.000001 to 1,000,000.');
  assert.equal(validateLST({ ...LST_DEFAULTS, collateral: 0 }).collateral, 'Enter a number from 0.001 to 1,000,000.');
  for (const [name, validate, defaults, limits] of [['loan', validateLoan, LOAN_DEFAULTS, LOAN_LIMITS], ['loop', validateLoop, LOOP_DEFAULTS, LOOP_LIMITS], ['wstETH', validateLST, LST_DEFAULTS, LST_LIMITS],
    ['target', validateLST, LST_DEFAULTS, { targetExposure: [1, 50], buildFlashFee: [0, 5] }], ['liquidation', validateLiquidation, LIQUIDATION_DEFAULTS, LIQUIDATION_LIMITS]]) {
    for (const [key, [min, max]] of Object.entries(limits)) {
      if (name === 'wstETH' && key === 'borrowPercent') continue; // The default target build does not use it.
      const message = validate({ ...defaults, [key]: NaN })[key];
      const [, low, high] = /^Enter a number from (\S+) to (\S+)\.$/.exec(message) ?? assert.fail(name + ' ' + key + ': ' + message);
      assert.deepEqual([parseNumber(low), parseNumber(high)], [min, max], name + ' ' + key);
    }
  }
});
