import { liquidateBalances, LIQUIDATION_DEFAULTS } from './single-liquidation-v1.js';

export function loopLiquidation(result, assumptions = LIQUIDATION_DEFAULTS) {
  return liquidateBalances(result.end, result.input.future, result.input.threshold, 0, assumptions);
}

// The ETH price above which the loop is worth more than holding, at these balances. sellCost: the percentage
// lost on the ETH sold to repay the debt. The purchased ETH has to be worth the whole debt, so there is one
// such price for every loop with a debt. A single loan keeps the borrowed cash, so the ETH its supply earned
// has to be worth the interest only. Without supply interest no price does that.
export function loopBreakEven({ input, end, borrowedCash = 0 }, sellCost = 0) {
  const extra = end.collateralTokens - input.collateral, owed = end.debt / (1 - sellCost / 100) - borrowedCash;
  if (!(owed > 0)) return { status: extra > 0 ? 'always' : 'equal', price: null };
  if (!(extra > 0)) return { status: 'never', price: null };
  const price = owed / extra;
  return { status: price > end.boundaryPrice ? 'above' : 'boundary', price };
}

export function loopPriceDomain(result, reference = null) {
  const { start, future } = result.input;
  const boundaries = [result.end.boundaryPrice, reference?.end.boundaryPrice]
    .filter(price => price != null && Number.isFinite(price));
  return {
    // Include even a very low boundary; endpoints are valuations, not editable
    // input bounds. Keep a little room on both sides of each liquidation line.
    low: Math.max(0, Math.min(start * .5, future * .8, ...boundaries.map(price => price * .8))),
    high: Math.max(start * 1.5, future * 1.2, ...boundaries.map(price => price * 1.2)),
  };
}
