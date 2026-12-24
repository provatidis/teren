// What a link to a lesson shows: its title, its description and the figures in its picture.
// Every number comes from the lesson's own model or record, so a picture cannot promise one
// set of figures and open another. The answer is always left as a question mark.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runLesson, lessonSetup } from '../../public/models/lesson-experiments.js';
import { lendingCase } from '../../public/models/lending-lessons.js';
import { loopCase } from '../../public/models/loop-lessons.js';
import { managementCase } from '../../public/models/range-decisions.js';
import { lstDiscountCase } from '../../public/learning/lst-discount-lesson.js';
import { SPLIT_DEFAULTS, splitDeposit } from '../../public/models/split-yield-v1.js';
import { splitAtExit } from '../../public/models/split-yield-exit-v1.js';
import { periodPointView } from '../../public/lib/period-presentation.js';
import { validatePositionPeriod } from '../../public/data/position-period.js';

const number = (value, digits = 0) => value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const usd = (value, digits = 0) => '$' + number(value, digits);
const recorded = file => {
  const period = validatePositionPeriod(JSON.parse(readFileSync(new URL('../../public/examples/' + file, import.meta.url), 'utf8')));
  return periodPointView(period, 0);
};

const swap = runLesson('swap-impact', lessonSetup('swap-impact', 0), 0).setup;
const share = runLesson('pool-share', lessonSetup('pool-share', 0), 0);
const doubled = runLesson('loss-vs-profit', lessonSetup('loss-vs-profit', 0), 0).result;
const range = lessonSetup('range-boundaries', 0);
const { narrow, wide } = managementCase('range-width').start;
const tiers = managementCase('fee-tiers'), exit = managementCase('range-management');
const short = recorded('uniswap-v3-position-period.json'), long = recorded('uniswap-v3-position-range-return.json');
const borrow = lendingCase('borrow').result, conditions = lendingCase('conditions').result, respond = lendingCase('respond').result;
const build = loopCase('build').result, unwind = loopCase('unwind').result;
const discount = lstDiscountCase().stages.start.result;
const deposit = splitDeposit(SPLIT_DEFAULTS), lowOffer = splitAtExit(SPLIT_DEFAULTS, { exitDay: 45, exitApy: 5 });
// What a sale at the lesson's price needs to cover the loan, after its fee.
const toRepay = unwind.end.debt / (2000 * (1 - .003));
// These stand in the pictures' captions as words, so the models must still agree with them.
assert.equal(borrow.end.debt, 5000); assert.equal(build.end.collateralTokens, 7.5);
assert.equal(doubled.holdValue, 7500); assert.equal(deposit.ptCost + deposit.ytCost, 1000);
assert.equal(tiers.volumes[0] / tiers.volumes[1], 12); assert.equal(lstDiscountCase().input.discount, 10); assert.equal(respond.input.budget, 1000);

// A row is a bar on one scale, a box is one amount, an axis is a price line. `ask` leaves the answer open.
const row = (label, value, part, kind = 'plain') => ({ label, value, part, kind });
const ask = (label, before) => ({ label, ask: true, ...(before ? { before } : {}) });
const box = (label, value = '', open = true, note = '') => ({ label, value, ask: open, note });
const priceLine = (min, max, bands, from, to = from, cents = false) => ({ min, max, bands, from, to, cents });

export const TOPICS = Object.freeze({ 'learn.html': 'Liquidity', 'lending.html': 'Lending', 'yield-learn.html': 'Yield trading' });
export const LESSON_HEADS = Object.freeze({
  'price-impact': {
    title: 'I see a price. Is it the price I get?',
    description: 'Sell ETH to a pool for USDC. Watch its balances change, then try a larger trade.',
    picture: { caption: `Selling ${swap.amount} ETH to a pool at ${usd(swap.initialPrice)}`,
      rows: [row('At the pool’s price', number(swap.amount * swap.initialPrice) + ' USDC', 1), ask('What I get')] },
  },
  'pool-share': {
    title: 'I added to a pool. How much of it is mine?',
    description: 'Add both tokens to the pool and receive a share of it. Then watch what happens to your share when someone trades.',
    picture: { caption: `Adding ${share.setup.depositEth} ETH and ${number(share.usdcDeposit)} USDC`,
      rows: [row('In the pool', share.setup.reserveEth + ' ETH', 1, 'eth'), row('I add', share.setup.depositEth + ' ETH', share.setup.depositEth / share.setup.reserveEth, 'eth'), ask('My share')] },
  },
  'pool-balances': {
    title: 'ETH’s price moved. Do I still hold the same tokens?',
    description: 'Watch what a price move does to your claim, the tokens behind your share of a pool.',
    picture: { caption: 'ETH goes from $2,000 to $4,000',
      boxes: [box('My ETH in the pool', number(doubled.held.eth, 2) + ' ETH'), box('My USDC in the pool', number(doubled.held.usdc) + ' USDC')] },
  },
  'impermanent-loss': {
    title: 'I’m up. Did I beat holding?',
    description: 'Compare your claim in a pool with holding: the same tokens left in your wallet. The gap between them is called impermanent loss.',
    picture: { caption: 'ETH goes from $2,000 to $4,000', rows: [row('Kept in my wallet', usd(doubled.holdValue), 1), ask('Put in a pool')] },
  },
  'break-even-fees': {
    title: 'I’m behind holding. Can fees catch me up?',
    description: 'A price move leaves your claim behind holding. See how much in trading fees it takes to catch up.',
    picture: { caption: 'ETH at $4,000', rows: [row('Kept in my wallet', usd(doubled.holdValue, 2), 1),
      row('Put in a pool', usd(doubled.lpBeforeFees, 2), doubled.lpBeforeFees / doubled.holdValue, 'mint'), ask('Fees I need')] },
  },
  'concentrated-liquidity': {
    title: 'ETH moved. What does my range hold now?',
    description: 'Your liquidity works only inside a price range you choose. See what your claim holds when ETH leaves it.',
    picture: { caption: `My range: ${usd(range.initialPrice * .9)} to ${usd(range.initialPrice * 1.1)}`,
      axis: priceLine(1400, 2700, [[range.initialPrice * .9, range.initialPrice * 1.1]], range.initialPrice, range.futurePrice), asks: ['ETH', 'USDC'] },
  },
  'liquidity-challenge': {
    title: 'I matched holding. Can I still be down?',
    description: 'Pick a price and a fee income so that your claim matches holding, and both are worth less than you started with.',
    picture: { caption: 'After a price move and some fees', boxes: [box('Against holding', '$0.00', false), box('Against my start')] },
  },
  'range-width': {
    title: 'Does a tighter range always win?',
    description: 'Two claims sit in the same pool. Each started with $5,000 when ETH was $2,000. One range is narrow, the other wide.',
    picture: { caption: 'ETH at $2,000, inside both ranges',
      axis: priceLine(1400, 2600, [narrow, wide].map(({ lowerPrice, upperPrice }) => [lowerPrice, upperPrice]), 2000), asks: ['Narrow earns', 'Wide earns'] },
  },
  'fee-tiers': {
    title: 'Does a higher fee pay you more?',
    description: 'Two pools trade ETH against USDC. Pool A charges traders 0.05% on each swap. Pool B charges 0.30%. You have $5,000 for one of them.',
    picture: { caption: 'One day. Twelve times as much is traded in pool A.',
      boxes: tiers.rates.map((rate, index) => box('Pool ' + 'AB'[index] + ', ' + number(rate, 2) + '% fee', '', true, 'I earn')) },
  },
  'out-of-range': {
    title: 'ETH fell out of my range. Do I keep losing?',
    description: 'Your range is $1,800–$2,200, and ETH has fallen out of it. See what your claim does out there, and what moving it would change.',
    picture: { caption: `ETH falls again, from ${usd(exit.prices[0])} to ${usd(exit.prices[1])}`,
      axis: priceLine(1200, 2500, [[1800, 2200]], exit.prices[0], exit.prices[1]), asks: ['What my claim does'] },
  },
  'where-fees-go': {
    title: 'Where do the fees go?',
    description: 'A real claim in Uniswap’s WETH/USDC pool, read nine times over 83 minutes. Follow its part of the trading fees.',
    picture: { caption: 'Uniswap position #' + short.point.snapshot.tokenId + ', 83 minutes of trading',
      axis: priceLine(2480, 2530, [[short.range.lowerPrice, short.range.upperPrice]], short.price, short.price, true), asks: ['Its fees'] },
  },
  'what-a-position-holds': {
    title: 'What does a real position hold?',
    description: 'A real claim in Uniswap’s WETH/USDC pool, with ETH just under the upper end of its range. See what it holds, and what changes past that end.',
    picture: { caption: 'Uniswap position #' + long.point.snapshot.tokenId,
      axis: priceLine(1200, 2900, [[long.range.lowerPrice, long.range.upperPrice]], long.price, long.price, true), asks: ['WETH', 'USDC'] },
  },
  'position-vs-holding': {
    title: 'Did a real position beat holding?',
    description: 'The same tokens for 33 hours: left in a real Uniswap position, or kept in a wallet. Compare the two, before and after fees.',
    picture: { caption: 'Uniswap position #' + long.point.snapshot.tokenId + ', 33 hours',
      rows: [row('At the start', usd(long.principalUSD, 2), 1), ask('Kept in a wallet'), ask('Left in the pool')] },
  },
  'supply-and-collateral': {
    title: 'I supplied ETH. What does it do there?',
    description: 'Follow ETH from your wallet into a lending pool. Then compare earning interest with enabling the supply to back a loan.',
    picture: { caption: '5 ETH in a lending pool for a year', boxes: [box('Interest it earns'), box('A loan it can back')] },
  },
  borrowing: {
    title: 'I borrowed USDC. Am I any richer?',
    description: 'Borrow USDC against your supplied ETH and follow what you own and what you owe.',
    picture: { caption: '5 ETH at $2,000, and a loan of 5,000 USDC',
      rows: [row('What I own', usd(borrow.end.collateralValue + borrow.end.debt), 1),
        row('What I owe', usd(borrow.end.debt), borrow.end.debt / (borrow.end.collateralValue + borrow.end.debt), 'debt'), ask('What is mine')] },
  },
  'health-factor': {
    title: 'My ETH covers the debt. Am I safe?',
    description: 'Watch debt grow while ETH’s price stays still. Then change the price, and see what moves the health factor.',
    picture: { caption: 'ETH stays at $2,000 for a year',
      rows: [row('My ETH', usd(conditions.start.collateralValue), 1, 'eth'),
        row('My debt', usd(conditions.start.debt), conditions.start.debt / conditions.start.collateralValue, 'debt'), ask('Health factor', number(conditions.start.healthFactor, 2))] },
  },
  'repay-or-add-collateral': {
    title: 'ETH fell. Repay the loan, or add ETH?',
    description: 'Repayment reduces what you owe. Adding collateral increases what backs the debt. Use the same extra budget to compare their effects.',
    picture: { caption: `Health factor ${number(respond.end.healthFactor, 2)}, and $1,000 to put in`,
      boxes: [box('Repay the loan', number(respond.end.healthFactor, 2)), box('Add ETH', number(respond.end.healthFactor, 2))] },
  },
  'borrowing-loop': {
    title: 'I borrowed to buy more ETH. Am I ahead?',
    description: 'Use a loan to buy more ETH, then supply that ETH to back the loan. Follow one round.',
    picture: { caption: 'ETH stays at $2,000',
      rows: [row('What I own', number(build.end.collateralTokens, 1) + ' ETH', 1, 'eth'),
        row('What I owe', number(build.end.debt) + ' USDC', build.end.debt / (build.end.collateralTokens * 2000), 'debt'), ask('What is mine')] },
  },
  'loop-price-fall': {
    title: 'ETH fell by a quarter. How much did my loop lose?',
    description: 'Compare a loop with holding the original ETH. Both start with the same money. The loop owns more ETH and owes USDC.',
    picture: { caption: 'ETH goes from $2,000 to $1,500', rows: [row('Holding 5 ETH lost', usd(5 * (2000 - 1500)), .5), ask('The loop lost')] },
  },
  'unwind-a-loop': {
    title: 'My ETH could repay the loan. Can I just sell it?',
    description: 'Your ETH is in the pool and your wallet is empty. The loan has to be repaid in USDC.',
    picture: { caption: `Owing ${number(unwind.end.debt)} USDC, with ETH at $2,000`,
      rows: [row('My ETH', number(unwind.end.collateralTokens, 2) + ' ETH', 1, 'eth'),
        row('Enough to repay', number(toRepay, 1) + ' ETH', toRepay / unwind.end.collateralTokens), ask('I can take out now')] },
  },
  'wsteth-discount': {
    title: 'wstETH trades at a discount. What do I lose?',
    description: 'Buyers offer 10% less for your wstETH, and your lender still values it the same. See what you keep when you close the loop.',
    picture: { caption: 'Buyers offer 10% less',
      boxes: [box('Health factor', number(discount.end.healthFactor, 2)), box('Left if I sell and repay', number(discount.exit.cash, 2) + ' WETH')] },
  },
  'pt-and-yt': {
    title: 'I sold my future interest. What is still mine?',
    description: 'Split a deposit into PT and YT, its principal and its interest. Sell one, keep the other, and see what is yours on day 90.',
    picture: { caption: 'A deposit of 1,000 USDC, split in two',
      boxes: [box('Its principal (PT)', 'Kept', false), box('Its interest (YT)', 'Sold for ' + deposit.ytCost + ' USDC', false), box('Mine on day 90')] },
  },
  'why-buy-pt-or-yt': {
    title: 'Why buy only the principal, or only the interest?',
    description: 'Mina wants a known payment on a set date. Leo thinks the interest over the next 90 days will be worth buying. Follow both to maturity.',
    picture: { caption: 'Two parts of the same 1,000 USDC deposit',
      boxes: [box('The principal costs', deposit.ptCost + ' USDC'), box('The interest costs', deposit.ytCost + ' USDC')] },
  },
  'yield-timing': {
    title: 'The rate tripled. Does it matter when?',
    description: 'A YT buyer pays 20 USDC for the interest on a 1,000 USDC deposit. Move the day the rate rises, and see what they collect.',
    picture: { caption: 'The same rise from 5% to 15%, over 90 days', steps: [10, 80] },
  },
  'sell-yield-early': {
    title: 'I want to sell early. What is my yield worth?',
    description: 'Two offers on day 45, at 5% and at 15% implied APY. See what each one pays for PT and for YT.',
    picture: { caption: 'Day 45 of 90. Two offers for my YT.',
      boxes: [box('At 5% implied APY', number(lowOffer.ytSale, 2) + ' USDC', false), box('At 15% implied APY')] },
  },
});
