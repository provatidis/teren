// Home’s three live examples: their words and numbers, without the page. Each opens on
// something that looks reassuring and is not, and names the one point where that ends.
import { calculateScenario, DEFAULT_SCENARIO, LIMITS } from '../models/cp50-v2.js';
import { calculateLoan, LOAN_DEFAULTS } from '../models/collateral-loan-v2.js';
import { splitAtMaturity } from '../models/split-yield-v1.js';
import { usd } from './format.js';
import { priceAt } from './price-slider.js';

const whole = value => '$' + Math.round(value).toLocaleString('en-US');
// Sentences round to whole dollars and keep cents below one; the two amounts are exact.
const spoken = value => value < .005 ? 'less than a cent' : value < .995 ? usd(value) : whole(value);
const exact = value => Number.isInteger(value) ? whole(value) : usd(value);
const cents = value => Math.round(value * 100) / 100;
// An amount that has to be enough: cents, rounded up.
const enough = value => usd(Math.ceil(value * 100 - 1e-7) / 100);

const pool = n => calculateScenario({ ...DEFAULT_SCENARIO, investment: 1000, initialPrice: 2000, fees: 0, futurePrice: priceAt(n - 200, 2000, LIMITS.futurePrice) });
const loanPrice = n => 600 + 10 * n;
const loan = n => calculateLoan({ ...LOAN_DEFAULTS, collateral: 1, start: 2000, borrow: 1000, days: 0, future: loanPrice(n) }).end;
const split = rate => splitAtMaturity({ ytPrice: .1, days: 365, switchDay: 0, budget: 100, firstApy: rate, secondApy: rate });
// The buyer’s break-even rate falls between two steps of 0.1%, so one step is that rate exactly.
const EVEN = split(0).recoverApy, EVEN_STEP = 105;
const rate = n => n === EVEN_STEP ? EVEN : n / 10;

const line = points => 'M' + points.map(([x, y]) => x.toFixed(2) + ' ' + y.toFixed(2)).join(' L');
// The chart in percent of its box: the reader’s line, the level it is measured against, and
// the shaded distance between them (all of it, or only the part below that level).
function chart({ steps, point, y, shadeAll }) {
  const curve = Array.from({ length: 101 }, (_, x) => [x, 100 * y(Math.round(x / 100 * steps))]), level = 100 * y(point), across = 100 * point / steps;
  return { curve: line(curve), line: line([[0, level], [100, level]]),
    area: line(shadeAll ? [...curve, [100, level], [0, level]] : [[0, 100 * y(0)], [across, level], [0, level]]) + 'Z' };
}
const example = parts => ({ lessonText: 'See the lesson →', tryPoint: 'Try ' + parts.shown(parts.point), ...parts, paths: () => chart(parts) });

// On a phone a headline turns to its second line here: after its first clause, or before what it ends on.
export const headlineHalves = headline => /^(.*?[,.] |.*? (?=the |your ))(.+)$/.exec(headline).slice(1);
// The widths where styles/home.css has it do so before the script runs.
export const HALVED = '(min-width: 269px) and (max-width: 410px)';

export const HOME_EXAMPLES = {
  liquidity: example({
    steps: 400, start: 300, point: 200, ends: ['$500', '$8,000'], slider: 'Move the ETH price', shadeAll: true,
    level: 'Same as holding', kind: 'Uniswap v2-style pool', lesson: 'impermanent-loss',
    shown: n => whole(pool(n).futurePrice),
    // The share of holding the pool is behind by, so a halving and a doubling sit at one height.
    y: n => .04 - pool(n).differencePercent / 21,
    story: n => ['You put $500 of ETH and $500 of USDC in a pool. ', n === 200 ? 'ETH is still at ' : 'Then ETH ' + (n > 200 ? 'rose' : 'fell') + ' from $2,000 to '],
    lab: n => 'liquidity.html#scenario=cp50-v2&investment=1000&start=2000&future=' + pool(n).futurePrice + '&fees=0&feeMode=cash&feeAPR=0&days=30&openCost=0&collectCost=0&closeCost=0',
    view(n) {
      const result = pool(n), gap = -result.difference, change = result.lpValue - 1000, percent = -result.differencePercent, up = change > 0;
      const values = [['Holding in your wallet', usd(result.holdValue)], ['In the pool, before fees', usd(result.lpValue)]];
      if (n === 200) return { values, headline: 'Same price. Same $1,000.', chart: 'No gap', why: 'The pool and holding are equal here. Fees you earn, after costs, would put you ahead.' };
      return {
        values,
        headline: (up ? 'Up ' : 'Down ') + whole(Math.abs(change)) + (gap < .005 ? '. Almost the same as holding.' : (up ? ', yet ' : ', and ') + spoken(gap) + ' behind holding.'),
        chart: (percent < .05 ? 'Less than 0.1%' : percent.toFixed(1) + '%') + ' behind holding',
        why: (up ? 'As ETH rose, traders bought it from the pool. ' : 'As ETH fell, traders sold it to the pool. ')
          + (gap < .005 ? 'A cent' : 'Earning ' + enough(gap)) + ' in fees would close the gap.',
      };
    },
  }),
  lending: example({
    steps: 140, start: 60, point: 65, ends: ['$600', '$2,000'], slider: 'Move the ETH price', lines: true,
    kind: 'Aave-style loan', lesson: 'health-factor',
    shown: n => whole(loanPrice(n)), y: n => .94 - n / 140 * .88,
    story: n => ['You borrowed $1,000 against 1 ETH at $2,000. ', n === 140 ? 'ETH is still at ' : 'Then ETH fell to '],
    lab: n => 'lending.html#loan=collateral-loan-v2&collateral=1&start=2000&borrow=1000&future=' + loanPrice(n) + '&days=0&supplyAPR=2&borrowAPR=5&maxLTV=75&threshold=80&budget=500&collateralEnabled=true&interestMode=compound',
    view(n) {
      const end = loan(n), spare = end.collateralValue - end.debt, limit = whole(end.boundaryPrice);
      const values = [['You owe', whole(end.debt)], ['80% of your ' + whole(end.collateralValue), whole(end.collateralValue * LOAN_DEFAULTS.threshold / 100)]];
      if (end.status === 'boundary') return { values, headline: 'Exactly on the liquidation line.', why: '80% of its value is exactly what you owe. Any lower, and your ETH can be taken to repay it.' };
      if (end.status === 'above') return { values, headline: 'ETH is ' + whole(loanPrice(n) - end.boundaryPrice) + ' above the liquidation price.', why: 'Below ' + limit + ', your ETH can be taken to repay the loan, even if it is still worth more.' };
      if (spare > 0) return { values, headline: whole(spare) + ' above the debt, yet the loan can be liquidated.', why: 'Only 80% of its value counts. That’s less than you owe, so your ETH can be taken to repay it.' };
      if (spare === 0) return { values, headline: 'Your ETH only just equals the debt.', why: 'Your ETH can be taken to repay the loan. It has to be worth at least ' + limit + '.' };
      return { values, headline: 'Your ETH is ' + whole(-spare) + ' short of the debt.', why: 'Your ETH can be taken to repay the loan, and even all of it would not be enough.' };
    },
  }),
  yield: example({
    steps: 240, start: 60, point: EVEN_STEP, ends: ['0%', '24%'], slider: 'Move the interest rate', lines: true,
    kind: 'Pendle-style yield', rate,
    // This topic starts from its first lesson: the second already speaks of PT and YT.
    lesson: 'pt-and-yt', lessonText: 'Learn how yield is split →', tryPoint: 'Try about ' + EVEN.toFixed(2) + '%',
    shown: n => n === EVEN_STEP ? EVEN.toFixed(2) + '%' : rate(n).toFixed(1) + '%', y: n => .94 - split(rate(n)).ytFinal / 260,
    story: () => ['You paid $100 for only the interest on 1,000 USDC. ', 'Over the year, the deposit earned '],
    lab: n => 'yield.html?from=home&show=path#yield=pendle-split-v1&ytPrice=0.1&days=365&firstApy=' + rate(n) + '&secondApy=' + rate(n) + '&switchDay=0&budget=100',
    view(n) {
      const result = split(rate(n)), got = cents(result.ytFinal), made = cents(got - 100), deposit = exact(cents(result.holdFinal - 100));
      const values = [['You paid', '$100'], ['You got, after a fee', exact(got)]];
      if (n === EVEN_STEP) return { values, headline: 'You got your $100 back.', why: 'You broke even. The same $100 left in the deposit would have made ' + deposit + '.' };
      if (made < 0) return { values, headline: n === 0 ? 'No interest. You lost the full $100.' : exact(got) + ' in interest, yet you lost ' + exact(-made) + '.',
        why: 'The deposit has to earn about ' + EVEN.toFixed(2) + '% over the year for you to get your $100 back.' };
      return { values, headline: exact(got) + ' in interest. You made ' + exact(made) + '.',
        why: (result.ytFinal < result.holdFinal ? 'The deposit did better: ' : 'You beat the deposit: ') + '$100 left there would have made ' + deposit + '.' };
    },
  }),
};
