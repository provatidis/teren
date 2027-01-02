// The extra $10: one wstETH borrowing loop beside just holding. The page's words and numbers, without the page.
import { calculateLST, LST_DEFAULTS, LST_KEYS, LST_MODEL } from '../models/lst-loop-v2.js';
import { usd } from './format.js';

export const OWN = 1000, ETH = 2000;
// The slider moves in hundredths of a percent, two at a time, so 3.44%, 3.92% and 4% are all on it.
export const RATE = Object.freeze({ min: 200, max: 600, step: 2, start: 344, point: 400 });
export const SIZES = Object.freeze([2000, 7000]);

const cents = value => Math.round(value * 100) / 100;
const whole = value => '$' + Math.round(value).toLocaleString('en-US');
const exact = value => Number.isInteger(cents(value)) ? whole(value) : usd(cents(value));
const signed = value => (cents(value) < 0 ? '−' : '+') + usd(Math.abs(cents(value)));
export const rateText = rate => rate / 100 + '%';

// $1,000 of wstETH for a year, with nothing charged for swaps, gas or temporary loans.
export const loopSetup = (rate, borrowed) => ({ ...LST_DEFAULTS, collateral: OWN / ETH / 1.25, rate: 1.25, ethUSD: ETH, days: 365,
  stakingAPY: 4, borrowAPR: rate / 100, targetExposure: 1 + borrowed / OWN, buildFlashFee: 0, swapCost: 0, exitCost: 0, flashFee: 0, gas: 0 });

// In dollars after the year. What the borrowed part earned is the loop's staking less what the reader's own tokens earn anyway.
export function yearAt(rate, borrowed) {
  const result = calculateLST(loopSetup(rate, borrowed)), { start, end, holding, vsHolding, stakingGain, borrowInterest } = result;
  return { earned: stakingGain * ETH * borrowed / (OWN + borrowed), interest: borrowInterest * ETH, more: vsHolding * ETH, loop: end.net * ETH, holding: holding * ETH,
    health: start.healthFactor, breakEven: result.breakEvenAPR };
}
// The rate, in the slider's steps, at which the loan costs what staking earns.
export const LEVEL = Math.round(yearAt(RATE.start, SIZES[0]).breakEven * 100);

// Both bars on one scale, in percent: what the loan costs at the slider's highest rate fills it. The size of the loan cancels out.
export function barsAt(rate) {
  const { earned, interest } = yearAt(rate, SIZES[0]), full = yearAt(RATE.max, SIZES[0]).interest;
  return { earned: 100 * earned / full, interest: 100 * interest / full };
}

export function yearWords(rate, borrowed) {
  const { earned, interest, more, loop, holding } = yearAt(rate, borrowed), size = whole(borrowed), shown = rateText(rate);
  const level = rate === LEVEL, ahead = more > 0, gap = Math.abs(cents(more));
  // What the rate comes to over the year once interest is charged on the interest too.
  const costs = 'Interest on the interest makes ' + shown + ' cost ' + Number((100 * interest / borrowed).toFixed(2)) + '% over the year';
  return {
    // One sentence or two. Each keeps together where it fits.
    headline: level ? ['At ' + shown + ', the loan costs what staking earns.']
      : ['Borrow ' + size + ' for a year.', 'Earn ' + (gap < 10 ? exact(gap) : whole(gap)) + (ahead ? ' more.' : ' less.')],
    borrowed: size, rate: shown, shown: shown + ' a year',
    earned: signed(earned), interest: signed(-interest), more: signed(more), state: level ? '' : ahead ? 'more' : 'less',
    loop: exact(loop), holding: exact(holding),
    note: level ? 'This is the line. Above it, just holding wins.'
      : rate === RATE.point ? 'Both say 4%, so why less? Staking’s 4% already counts a full year of compounding. The loan’s 4% does not. Interest on the interest brings it to 4.08%.'
        : ahead ? costs + '. Staking’s 4% already includes that. They meet at ' + rateText(LEVEL) + '.'
          : costs + ', more than the 4% staking earns. They meet at ' + rateText(LEVEL) + '.',
  };
}

// The same loop in the wstETH lab.
export function loopLink(rate, borrowed) {
  const setup = loopSetup(rate, borrowed);
  return 'lending.html#' + new URLSearchParams([['lst', LST_MODEL], ['view', 'hold'], ...LST_KEYS.map(key => [key, setup[key]])]);
}
