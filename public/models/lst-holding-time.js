import { LST_LIMITS } from './lst-loop-v1.js';
import { rateBoundary } from './lst-accounting.js';

// The first whole day on which the loop is level with holding or ahead, at the rates and discount as set, within the days the lab allows.
// Without a destination it is valued before exit costs. A full sale is compared with selling the original tokens, which pays the same
// flat cost; keeping tokens, with no sale at all. A borrow rate that rises later can put the loop behind again: `to` is the last day ahead.
export function daysToMatch({ input, start }, destination = null) {
  if (start.debt === 0) return { status: 'no-loan', from: null, to: null };
  const longest = LST_LIMITS.days[1], price = input.rate * (1 - input.discount / 100);
  const kept = destination ? 1 - input.exitCost / 100 : 1, fee = destination ? 1 + input.flashFee / 100 : 1, flat = destination === 'wsteth' ? input.gas : 0;
  const stretches = [];
  for (let day = 0, open = null; day <= longest; day++) {
    const years = day / 365, first = input.rateChange ? Math.min(day, input.changeDay) : day;
    const extra = start.collateral * (1 + input.lendingAPY / 100) ** years - input.collateral;
    const debt = start.debt * Math.exp((input.borrowAPR * first + input.laterAPR * (day - first)) / 36500);
    if (extra * price * (1 + input.stakingAPY / 100) ** years * kept - flat < debt * fee * (1 - 1e-12)) open = null;
    else if (open) open.to = day;
    else stretches.push(open = { from: day, to: day });
  }
  // With no costs at all the two start level. That alone is not catching up.
  if (stretches[0]?.to === 0) stretches.shift();
  if (!stretches.length) return { status: 'never', from: null, to: null };
  const [{ from, to }] = stretches;
  if (rateBoundary(start, { ...input, days: from }) !== null) return { status: 'liquidated', from: null, to: null };
  return { status: stretches.length > 1 ? 'several' : to < longest ? 'window' : from === 0 ? 'always' : 'from', from, to };
}
