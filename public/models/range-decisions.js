import { calculateRange } from './cl-range-v1.js';

export const MANAGEMENT_IDS = Object.freeze(['range-width', 'fee-tiers', 'range-management']);

// One worked case per lesson. Every number a range lesson states comes from here.
const START_PRICE = 2000, BUDGET = 5000;
const claim = (width, price) => calculateRange({
  investment: BUDGET, initialPrice: START_PRICE, futurePrice: price,
  lowerPrice: START_PRICE * (1 - width), upperPrice: START_PRICE * (1 + width),
  fees: 0, fullRangeFees: 0,
});
const behindHolding = result => result.holdValue - result.lpBeforeFees;

export function managementCase(id) {
  if (!MANAGEMENT_IDS.includes(id)) throw new Error('Choose a supported range lesson.');
  if (id === 'range-width') {
    const at = price => ({ price, narrow: claim(.05, price), wide: claim(.25, price) });
    const start = at(START_PRICE), moved = at(2090);
    return {
      id, start, moved,
      // A pool shares each swap's fee by liquidity, so while both claims are
      // inside their ranges this is also how a fee is split between them.
      feeRatio: start.narrow.liquidity / start.wide.liquidity,
      gaps: { narrow: behindHolding(moved.narrow), wide: behindHolding(moved.wide) },
      sold: { narrow: start.narrow.pooled.eth - moved.narrow.pooled.eth, wide: start.wide.pooled.eth - moved.wide.pooled.eth },
      prediction: 'narrow', application: 'narrow',
    };
  }
  if (id === 'fee-tiers') {
    // Supplied teaching facts, not an earnings estimate or observations from a real pool.
    const rates = [.05, .3];
    const volumes = [24000000, 2000000];
    const activeShare = .001;
    const poolFees = volumes.map((volume, index) => volume * rates[index] / 100);
    const fees = poolFees.map(total => total * activeShare);
    // The next day: the same swaps, and twice the liquidity at the prices they trade through.
    const competition = {
      deposit: BUDGET,
      yesterday: { share: activeShare, income: fees[0], apr: fees[0] / BUDGET * 365 * 100 },
      today: { share: activeShare / 2, income: fees[0] / 2 },
    };
    return { id, rates, volumes, activeShare, poolFees, fees, competition, prediction: 'pool-a', application: 'less' };
  }
  const prices = [1600, 1400];
  const [first, second] = prices.map(price => claim(.1, price));
  const above = [2400, 2800].map(price => claim(.1, price));
  // A supplied path for comparing two actions, not a historical replay or an
  // optimization rule. Both alternatives start with the same existing claim.
  const cost = 15;
  // Fund the moved claim in whole cents. Any fraction left over stays in the
  // wallet, so rounding never spends money the existing claim does not own.
  const available = second.lpBeforeFees - cost;
  const movedInvestment = Math.floor(available * 100) / 100;
  const movedAt = price => calculateRange({
    investment: movedInvestment, initialPrice: prices[1], futurePrice: price,
    lowerPrice: 1260, upperPrice: 1540, fees: 0, fullRangeFees: 0,
  });
  const both = price => ({ price, left: claim(.1, price), moved: movedAt(price) });
  const rebalance = {
    before: second, cost, cashRemainder: available - movedInvestment,
    unchanged: claim(.1, START_PRICE), moved: movedAt(START_PRICE),
    // ETH swapped at the move, to pay the cost and fund the new range's USDC side.
    sold: second.pooled.eth - movedAt(prices[1]).pooled.eth,
    // The way back up: the move, the moved claim's upper end, the first claim's lower end, the start.
    path: [prices[1], 1540, 1800, START_PRICE].map(both),
    // Another path, where ETH falls on instead.
    lower: both(1200),
  };
  return { id, prices, first, second, above, rebalance, prediction: 'with-eth', application: 'far-ahead' };
}

export function checkManagementUnderstanding(id, application) {
  return { passed: application === managementCase(id).application };
}
