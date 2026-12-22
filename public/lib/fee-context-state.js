import { periodPointView } from './period-presentation.js';
import { usd } from './format.js';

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
