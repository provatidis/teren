// Between which ETH prices a position is worth more than holding its starting tokens, for fees and costs that
// stay the same at every price. Works for a full-range result and for a price-range result.
//
// Before fees, a position is behind holding by L (√P − √start)² ÷ √start inside its range, and by a straight line
// outside it. The fees left after costs cover that gap up to one price on each side of the start.
// low: 0 means every lower price is covered. high: Infinity means every higher price is.
const LEVEL = .005; // Half a cent: the labs call a smaller difference level.

// A setup saved before costs could be entered has only its cash fees.
export function holdingBand(result) {
  const net = (result.feeIncome ?? result.fees) - (result.costs ?? 0), start = result.initialPrice, ranged = 'lowerPrice' in result;
  if (net <= -LEVEL) return { status: 'behind', low: null, high: null };
  const bottom = ranged ? result.lowerPrice : 0, top = ranged ? result.upperPrice : Infinity;
  // Outside its range a position starts in one token, and moving further away from the range changes nothing.
  if (net < LEVEL) return start <= bottom ? { status: 'level', low: 0, high: bottom }
    : start >= top ? { status: 'level', low: top, high: Infinity } : { status: 'level', low: start, high: start };
  const { eth, usdc } = ranged ? result.initial : result.held;
  const liquidity = ranged ? result.liquidity : result.investment / 2 / Math.sqrt(start);
  const from = Math.sqrt(Math.min(top, Math.max(bottom, start))), reach = Math.sqrt(net * from / liquidity);
  let low = 0, high = Infinity;
  if (from - reach > Math.sqrt(bottom)) low = (from - reach) ** 2;
  // Below the range the claim is all ETH: its gap is the USDC it started with, less what the extra ETH is worth.
  else if (ranged && start > bottom && usdc > net) low = (usdc - net) / (liquidity * (1 / Math.sqrt(bottom) - 1 / Math.sqrt(top)) - eth);
  if (from + reach < Math.sqrt(top)) high = (from + reach) ** 2;
  // Above the range the claim is all USDC: its gap grows with the ETH it started with.
  else if (ranged && start < top && eth > 0) high = (net + liquidity * (Math.sqrt(top) - Math.sqrt(bottom)) - usdc) / eth;
  return { status: 'ahead', low, high };
}
