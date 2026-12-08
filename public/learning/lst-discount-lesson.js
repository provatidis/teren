import { lstHash } from '../lib/lst-links.js';
import { lessonLabPath } from '../lib/lending-links.js';
import { fmt, formatTokenQuantity } from '../lib/format.js';
import { LST_DEFAULTS, calculateLST } from '../models/lst-loop-v2.js';

const startingInput = {
  ...LST_DEFAULTS,
  collateral: 1, rate: 1.25, buildMode: 'target', targetExposure: 4,
  maxLTV: 80, threshold: 82.5, oracleMode: 'rate', discount: 0,
  days: 0, stakingAPY: 0, lendingAPY: 0, borrowAPR: 0, laterAPR: 0,
  swapCost: 0, buildFlashFee: 0, exitCost: 0, flashFee: 0, gas: 0,
  exitAvailable: true, exitMode: 'weth', repayPercent: 50, bonus: 3,
};

// Each stage's link lands on the market discount, where the health factor and the lender's rule sit.
function stage(input) {
  return { input, result: calculateLST(input), href: lessonLabPath('discount') + lstHash(input, 'hold') };
}

// One liquidation, with the lesson's question about the bonus beside its two fields.
function liquidationView(scenario) {
  return { ...scenario, href: lessonLabPath('liquidation', 'bonus') + lstHash(scenario.input, 'hold') };
}

const start = stage(startingInput);
const discount = stage({ ...startingInput, discount: 10 });
const market = stage({ ...discount.input, oracleMode: 'market' });
// The discount at which a sale pays the debt and nothing more. The lender's price has not moved.
const nothingLeft = stage({ ...startingInput, discount: 25 });
const liquidations = {
  withBonus: liquidationView(market),
  zeroBonus: stage({ ...market.input, bonus: 0 }),
};
const amount = (value, digits = 4) => formatTokenQuantity(value, digits);
const weth = (value, digits) => amount(value, digits) + ' WETH';
const percent = value => fmt(value, 0) + '%';

const before = start.result.end, after = discount.result.end, second = market.result.end;
const keptBefore = start.result.exit.cash, keptAfter = discount.result.exit.cash;
const event = liquidations.withBonus.result.liquidation, plain = liquidations.zeroBonus.result.liquidation;
const follows = ' follows buyers down, so a discount lowers its health factor. This ' + percent(discount.input.discount) + ' discount ';
const crossed = 'from ' + fmt(before.healthFactor) + ' to ' + fmt(second.healthFactor) + ', and below 1 the loan can be liquidated.';

export function lstDiscountCase(id = 'discount') {
  if (id !== 'discount') throw new RangeError('Choose the wstETH discount lesson.');
  return { input: discount.input, result: discount.result, prediction: 'sale-only', application: 'boundary',
    stages: { start, discount, market }, nothingLeft, liquidations };
}

export function checkLSTDiscountUnderstanding(id, application) {
  if (id !== 'discount') throw new RangeError('Choose the wstETH discount lesson.');
  return { passed: application === 'boundary' };
}

export const LST_DISCOUNT_LESSON = {
  id: 'discount', short: 'A discount on wstETH', title: 'What is your wstETH worth when you close the loop?',
  intro: 'wstETH wraps stETH, Lido’s staked ETH. In this example, 1 wstETH unwraps into ' + amount(startingInput.rate) +
    ' stETH. Withdrawing ETH through Lido takes time. If you want WETH now, you sell at the price a buyer offers. You started with ' +
    amount(startingInput.collateral) + ' wstETH and borrowed WETH to buy ' + amount(before.collateral - startingInput.collateral) +
    ' more. Your lender shows a health factor of ' + fmt(before.healthFactor) + '.',
  setup: {
    title: 'Your open position',
    facts: [
      ['Supplied to the lender', before.collateral + ' wstETH'],
      ['WETH you owe', weth(before.debt)],
      ['Starting market price', weth(before.marketPrice) + ' per wstETH'],
    ],
    action: 'Buyers now offer ' + discount.input.discount + '% less. Your lender keeps valuing each wstETH at its staking conversion value of ' + weth(before.oraclePrice) + '.',
    assumptions: 'No time passes. The token balances stay fixed. Assume zero trading costs, flash-loan fees and gas.',
  },
  question: 'Buyers now offer ' + percent(discount.input.discount) + ' less for your wstETH. Your lender still values each one at ' +
    weth(after.oraclePrice) + '. What falls?',
  // One, the other, then both: listed as written.
  listedPredictions: true,
  predictions: [
    ['health-only', 'Your health factor.'],
    ['sale-only', 'The WETH you would keep after selling and repaying.'],
    ['both', 'Both.'],
  ],
  finding: `The WETH you would keep. Buyers now offer ${weth(after.collateralValue)} for the four wstETH, down from ${amount(before.collateralValue)}, and you still owe ${amount(after.debt)}. ` +
    `You would keep ${weth(keptAfter)} instead of ${amount(keptBefore)}. Your health factor stays at ${fmt(after.healthFactor)}, because the lender still counts ${weth(after.oraclePrice)} per wstETH.`,
  takeaway: 'The discount applies to all four wstETH, and the debt does not shrink. So ' + percent(discount.input.discount) +
    ' off the price takes ' + percent((keptBefore - keptAfter) / keptBefore * 100) + ' of what you would keep. A ' +
    percent(nothingLeft.input.discount) + ' discount would leave you with zero WETH after repaying. Your health factor would still read ' +
    fmt(nothingLeft.result.end.healthFactor) + '.',
  explanation: `If you close at the discounted price, ${weth(after.debt)} still goes to repay the loan. You would keep ${weth(keptAfter)}, down from ${weth(keptBefore)} at the original price.`,
  pitfall: 'Unwrapping wstETH gives you stETH. To repay this loan you still need WETH.',
  applicationLabel: 'The same loan at a market-price lender',
  applicationContext: 'Back at the ' + percent(discount.input.discount) + ' discount. A second lender values wstETH at what buyers offer for it. You have the same loan there: ' +
    amount(second.collateral) + ' wstETH supplied, ' + weth(second.debt) + ' owed. Before the discount it showed a health factor of ' +
    fmt(before.healthFactor) + ' too.',
  applicationQuestion: 'What can a discount do at the second lender that it cannot do at the first?',
  applications: [
    ['boundary', 'Push the loan below its liquidation boundary.'],
    ['offer', 'Lower what buyers offer for your wstETH.'],
    ['nothing', 'Nothing. The wstETH and the debt are the same.'],
  ],
  applicationFeedback: 'The second lender’s count' + follows + 'is already enough: the health factor falls ' + crossed,
  applicationFeedbackByChoice: {
    boundary: 'The second lender’s count' + follows + 'is already enough: the health factor falls ' + crossed + ' Buyers still offer the same ' +
      weth(second.collateralValue) + ' for the four wstETH.',
    offer: 'Buyers offer ' + weth(second.marketPrice) + ' per wstETH whichever lender holds it: ' + weth(second.collateralValue) +
      ' for the four. What differs is the lender’s count. The second lender’s' + follows + 'takes it ' + crossed,
    nothing: 'The wstETH and the debt are the same. The lender’s count is not. The second lender’s' + follows + 'takes it ' + crossed,
  },
  hint: 'The health factor uses the lender’s price. What happens to the second lender’s price when buyers offer less?',
  accomplishment: 'You followed one discount through two prices. Which one a lender reads decides whether a discount can get your loan liquidated.',
  // The answer's own loan, at the lender the question is about.
  answerEvidence: () => ({
    title: 'See it in the lab',
    note: 'Opens this loan at the market-price lender.',
    explore: { href: lessonLabPath('discount', 'discount') + lstHash(market.input, 'hold'), text: 'Open the market-price loan in the lab ↗' },
  }),
  // Optional, after the lesson is done: one liquidation at the second lender.
  liquidation: {
    summary: 'What if a liquidator acts?',
    intro: 'A liquidator repays ' + percent(market.input.repayPercent) + ' of your debt for a ' + percent(market.input.bonus) +
      ' bonus. The market and this lender both value each wstETH at ' + weth(second.marketPrice) + '.',
    transfers: [
      ['The liquidator pays the lender', weth(event.repay, 5)],
      ['The liquidator takes from your collateral', amount(event.seized) + ' wstETH'],
    ],
    note: 'The collateral taken is worth ' + weth(event.marketValueTaken, 5) + '. Of that, ' + weth(event.repay, 5) +
      ' clears debt. The other ' + weth(event.bonusAtOracle, 5) + ' is the liquidator’s bonus, and it is what the liquidation costs you. ' +
      'With no bonus, the collateral taken would be worth exactly the debt it clears, and your position would still be worth ' +
      weth(plain.remaining.net, 5) + ' after debt.',
    link: 'Try a ' + percent(market.input.bonus) + ' bonus in the lab ↗',
  },
  deeper: [
    'The conversion rate tells you how much stETH each wstETH represents. This example values each unit of that stETH at one WETH for the lender’s conversion-based price.',
    'This hypothetical lender uses an ' + market.input.threshold + '% liquidation threshold. Where a loan is at or below its liquidation boundary, the lab stops the exit preview. The sale quote still shows what the collateral is worth before any liquidation.',
    'Real lenders differ in which price they read for wstETH. A market’s documentation says which.',
  ],
  sources: [
    { title: 'Lido · What wstETH unwraps into', url: 'https://docs.lido.fi/contracts/wsteth/' },
    { title: 'Lido · Two ways out: the withdrawal queue or a sale', url: 'https://lido.fi/how-lido-works/withdrawals' },
    { title: 'Aave · Health factor and liquidation eligibility', url: 'https://aave.com/help/borrowing/liquidations' },
  ],
};
