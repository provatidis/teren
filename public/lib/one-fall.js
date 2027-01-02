// One fall in ETH and four positions that start with the same $1,000: the page's words and numbers,
// without the page. Only the price changes, so no time passes in any of the models.
import { calculateScenario, DEFAULT_SCENARIO } from '../models/cp50-v2.js';
import { calculateLoan, LOAN_DEFAULTS } from '../models/collateral-loan-v2.js';
import { liquidateBalances } from '../models/single-liquidation-v1.js';
import { calculateLST, LST_DEFAULTS } from '../models/lst-loop-v2.js';
import { usd } from './format.js';

export const START = 2000, OWN = 1000;
// The slider: the lowest price of the fall. point is where the button goes, just above the loan's line.
export const FALL = Object.freeze({ min: 1000, max: START, step: 10, start: 1200, point: 1300 });

const whole = value => '$' + Math.round(value).toLocaleString('en-US');
const cents = value => Math.round(value * 100) / 100;
const exact = value => Number.isInteger(cents(value)) ? whole(value) : usd(cents(value));
// A tenth at most, and a whole number without one.
const tenth = value => String(Math.round(value * 10) / 10);
const change = value => value === OWN ? 'no change' : '−' + tenth(100 - 100 * value / OWN) + '%';

// The four setups at one ETH price. fallLinks opens the same ones in the labs.
export const poolAt = price => ({ ...DEFAULT_SCENARIO, investment: OWN, initialPrice: START, futurePrice: price, fees: 0 });
export const loanAt = price => ({ ...LOAN_DEFAULTS, collateral: .5, start: START, borrow: 500, days: 0, future: price });
export const loopAt = price => ({ ...LST_DEFAULTS, collateral: .4, rate: 1.25, targetExposure: 3, buildFlashFee: 0, swapCost: 0, days: 0, stakingAPY: 4, borrowAPR: 3.44, discount: 0, ethUSD: price, exitCost: 0, flashFee: 0, gas: 0 });

// Each position's value at the lowest price and once ETH is back, in dollars. The borrowed USDC is kept,
// so it counts as the reader's own beside the ETH that backs it.
export function fallAt(low) {
  const pool = calculateScenario(poolAt(low)), { end } = calculateLoan(loanAt(low)), cash = loanAt(low).borrow, loop = calculateLST(loopAt(low)).end;
  const event = liquidateBalances(end, low, LOAN_DEFAULTS.threshold, cash), taken = event.status === 'executed';
  return {
    pool: { low: pool.lpValue, back: calculateScenario(poolAt(START)).lpValue, behind: -pool.difference },
    loan: { low: end.collateralValue + cash - end.debt, health: end.healthFactor, status: end.status, line: end.boundaryPrice,
      back: taken ? event.remainingTokens * START + cash - event.remainingDebt : OWN,
      // What was taken at the low, and what that ETH is worth once the price is back.
      taken: taken ? event.removedValue : 0, missed: taken ? event.removedValue / low * START : 0, repaid: taken ? event.repaid : 0, still: taken && event.remainingHealth < 1 - 1e-9 },
    loop: { low: loop.net * low, back: calculateLST(loopAt(START)).end.net * START, health: loop.healthFactor },
    split: { low: OWN, back: OWN },
  };
}

// The price path in percent of its box, from 27 at the starting price to 73 at the lowest one.
export const depth = price => 27 + 46 * (START - price) / (START - FALL.min);
export function fallPath(low, line) {
  const top = depth(START), end = depth(low), level = depth(line), across = low < line ? 50 * (level - top) / (end - top) : 0;
  const round = value => Number(value.toFixed(3));
  return { path: `M0 ${top} L50 ${round(end)} L100 ${top}`, under: across ? `M${round(across)} ${level} L50 ${round(end)} L${round(100 - across)} ${level}` : '' };
}

export function fallWords(low) {
  const { pool, loan, loop, split } = fallAt(low), at = whole(low), fell = low < START, liquidated = loan.status === 'eligible';
  const row = ({ low: least, back }, note, more = {}) => ({ low: exact(least), change: change(cents(least)), back: exact(back), condition: '', note, health: '', ...more,
    left: 100 * least / OWN, again: 100 * back / OWN });
  return {
    headline: !fell ? 'No fall, and $1,000 in all four.'
      : liquidated ? 'ETH came back. The loan could stay ' + whole(OWN - loan.back) + ' short' + (loan.still ? ', or more.' : '.')
        : 'ETH came back. So did all four' + (loan.status === 'boundary' ? ', but only just.' : '.'),
    before: 'Each position starts with $1,000 of your own money. ' + (fell ? 'ETH falls from $2,000 to ' : 'ETH stays at '), at, after: fell ? ', then returns to $2,000.' : '.',
    shown: at + (fell ? ', down ' + tenth(100 - 100 * low / START) + '%' : ', no fall'),
    lowest: 'At ' + at, key: 'Left at ' + at,
    rows: {
      pool: row(pool, !fell ? 'Level with holding, before any fees.' : pool.behind < .005 ? 'Under a cent behind holding, then level again.' : exact(pool.behind) + ' behind holding both, then level again.'),
      loan: row(loan, liquidated ? exact(loan.taken) + ' of your ETH can be taken to repay ' + exact(loan.repaid) + (loan.still ? ', then more' : '') + '. That ETH does not come back, and at ' + whole(START) + ' it is worth ' + exact(loan.missed) + '.'
        : loan.status === 'boundary' ? 'Any lower, and your ETH can be taken.' : 'Above 1, so nothing can be taken.',
      { health: loan.health.toFixed(2), condition: liquidated ? 'if liquidated' + (loan.still ? ' once' : '') : '' }),
      loop: row(loop, fell ? 'Unchanged: it owes WETH, and that fell just as much.' : 'It owes WETH, so when ETH falls, the debt falls too.', { health: loop.health.toFixed(2) }),
      split: row(split, 'Priced in USDC, so ETH does not move it.'),
    },
    warn: loan.status !== 'above', lost: liquidated,
  };
}

// Each lab with this page's setup. The deposit does not depend on the price, and its link says it comes
// from this site, so the yield lab does not call it shared.
export const fallLinks = low => ({
  pool: 'liquidity.html#scenario=cp50-v2&investment=1000&start=2000&future=' + low + '&fees=0&feeMode=cash&feeAPR=0&days=30&openCost=0&collectCost=0&closeCost=0',
  loan: 'lending.html#loan=collateral-loan-v2&collateral=0.5&start=2000&borrow=500&future=' + low + '&days=0&supplyAPR=2&borrowAPR=5&maxLTV=75&threshold=80&budget=500&collateralEnabled=true&interestMode=compound&liquidation=single-liquidation-v1&repayPercent=50&bonusPercent=5',
  loop: 'lending.html#lst=lst-loop-v2&view=hold&collateral=0.4&rate=1.25&rounds=3&borrowPercent=75&maxLTV=90&threshold=94&swapCost=0&days=0&stakingAPY=4&lendingAPY=0&borrowAPR=3.44&laterAPR=8&changeDay=90&discount=0&ethUSD=' + low + '&exitCost=0&flashFee=0&gas=0&repayPercent=50&bonus=3&rateChange=false&oracleMode=rate&exitAvailable=true&buildMode=target&targetExposure=3&buildFlashFee=0&exitMode=weth',
  split: 'yield.html?from=home&show=split#yield=pendle-split-v1&ytPrice=0.1&days=365&firstApy=6&secondApy=6&switchDay=0&budget=100',
});
