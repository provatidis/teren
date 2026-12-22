import { periodPointView } from './period-presentation.js';
import { fmt, usd } from './format.js';

export const FEE_WINDOWS = [1, 7, 30, 90];
// The labs call a gap under half a cent a match. An average APR turned back into dollars can leave less than that.
export const LEVEL = .005;

// A required average over a chosen window, never an estimate of earnings.
export function feeTarget(input, days = 30) {
  const { investment, breakEvenFees } = input;
  const fees = input.feeIncome ?? input.fees;
  const current = input.feeMode !== undefined;
  if (current) days = input.feeDays;
  if (![investment, breakEvenFees, fees].every(Number.isFinite) || investment <= 0 || breakEvenFees < 0 || fees < 0 || (current ? !Number.isFinite(days) || days < 0 || days > 3650 : !FEE_WINDOWS.includes(days))) {
    throw new Error('Use a valid fee target and time window.');
  }
  return { total: breakEvenFees, percent: breakEvenFees / investment * 100,
    assumed: fees, remaining: breakEvenFees - fees < LEVEL ? 0 : breakEvenFees - fees, daily: days ? breakEvenFees / days : null, days };
}

// What the panel says about a target. costs: the lab's assumed costs, or undefined where a lesson has none.
// A gap under half a cent is small, not zero: it is never printed as $0.00, and no daily amount is worked out from it.
export function feeTargetCopy(r, costs) {
  const costAware = costs !== undefined, none = r.total === 0, small = !none && r.total < LEVEL;
  const needed = fmt(r.percent, r.percent > 0 && r.percent < .01 ? 4 : 2) + '%';
  return {
    headline: small ? 'Less than $0.01 needed' : needed + ' of starting capital needed',
    target: none ? 'At these endpoint prices, the model needs no fees to match holding' + (costAware ? ' after your assumed costs.' : ' before costs.')
      : small ? 'Less than $0.01 in fees would match holding.' + (r.assumed === 0 ? ' The two are already within half a cent.' : '')
      : usd(r.total) + ' in total cash fees would match holding at your chosen final price' + (costAware ? ', including ' + usd(costs) + ' assumed costs.' : ', before gas and other costs.'),
    daily: small ? '' : r.days === 0 ? 'Add a duration in the assumptions to see a daily fee target and average APR.' : none ? 'No fee hurdle under these assumptions.'
      : 'Over ' + r.days + (r.days === 1 ? ' day' : ' days') + ', that requires an average of ' + usd(r.daily) + ' per day. Required, not predicted.',
    assumption: 'Assumed fees: ' + usd(r.assumed) + '.' + (r.remaining > 0 ? ' Gap still to cover: ' + usd(r.remaining) + '.'
      : none ? ' No fee hurdle at this endpoint.'
      : small && r.assumed === 0 ? '' : ' Covers the model’s fee target; earning it is still untested.'),
    moreTime: !none && !small,
    own: 'Each recorded position had its own gap to cover. The ' + (small ? 'one' : needed) + ' above belongs to this example.',
  };
}

// Values refer to the recorded position only. Do not rescale to a model deposit.
export function recordedFeeContext(period) {
  const start = periodPointView(period, 0);
  const end = periodPointView(period, period.points.length - 1);
  return { capital: start.principalUSD, fees: end.feesUSD,
    percent: end.feesUSD / start.principalUSD * 100,
    duration: end.durationSeconds, activePercent: end.secondsInRange / end.durationSeconds * 100,
    // Each position against holding its own starting tokens, with its fees and before costs.
    gap: end.gapUSD,
    onlyETH: period.points.every((_, index) => periodPointView(period, index).principal.amount0 === 0n),
    range: start.range, start: start.point.snapshot.block.timestamp,
    end: end.point.snapshot.block.timestamp, capturedAt: period.capturedAt };
}

const WEEK = 7 * 86400;
// How a recorded position ended. A position that earned nothing and never held USDC was never in range.
export function recordedOutcome({ fees, gap, onlyETH, duration }) {
  const level = Math.abs(gap) < LEVEL;
  if (level && fees === 0) return 'No fees, and level with holding.' + (onlyETH && duration === WEEK ? ' It held only ETH all week.' : '');
  return 'After fees, ' + (level ? 'level with' : usd(Math.abs(gap)) + (gap > 0 ? ' ahead of' : ' behind')) + ' holding, before costs.';
}
