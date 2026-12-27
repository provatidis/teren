import { fmt, usd } from '../lib/format.js';
import { rangeHash } from '../lib/range-links.js';
import { widthFlowHash } from '../lib/width-flow-links.js';
import { arrivalQuery } from '../lib/lesson-arrival.js';
import { DEFAULT_WIDTHS } from '../models/range-width.js';
import { DEFAULT_FEE_FLOW } from '../models/range-fee-flow-v2.js';
import { managementCase } from '../models/range-decisions.js';

export const MANAGEMENT_CHAPTER = 'Choosing and managing a range';
export const MANAGEMENT_SUBTITLE = 'Three choices a range asks of you: how wide, which pool, and what to do when ETH leaves it.';
const ranges = { title: 'Uniswap: active liquidity and ranges', url: 'https://developers.uniswap.org/docs/get-started/concepts/liquidity-providers/concentrated-liquidity' };
const fees = { title: 'Uniswap: swap fees and fee tiers', url: 'https://developers.uniswap.org/docs/get-started/concepts/fees' };
const change = { title: 'Uniswap: changing a position’s range', url: 'https://support.uniswap.org/hc/en-us/articles/20915975893645-How-to-change-the-price-range-of-a-liquidity-position' };

// Whole-dollar prices and amounts read without cents.
const dollars = value => '$' + Math.round(value).toLocaleString('en-US');
const percent = (value, digits) => fmt(value, digits) + '%';
const bounds = claim => dollars(claim.lowerPrice) + '–' + dollars(claim.upperPrice);
const holding = ({ eth, usdc }) => [eth > 0 ? fmt(eth, 4) + ' ETH' : '', usdc > 0 ? fmt(usdc, 2) + ' USDC' : ''].filter(Boolean).join(' + ');

// Lesson 1: two claims, one pool.
const width = managementCase('range-width');
const narrow = width.start.narrow, wide = width.start.wide;
const split = usd(width.feeRatio), times = fmt(width.feeRatio, 2);
const gapNarrow = usd(width.gaps.narrow), gapWide = usd(width.gaps.wide);
// Between the two upper ends. Beyond both, neither claim earns.
const WIDER_ONLY = 2200;
const start = dollars(narrow.initialPrice), budget = dollars(narrow.investment), rise = dollars(width.moved.price);

// Lesson 2: two pools, one day, then the next day.
const tiers = managementCase('fee-tiers');
const [rateA, rateB] = tiers.rates.map(rate => percent(rate, 2));
const [feesA, feesB] = tiers.poolFees.map(dollars), [earnA, earnB] = tiers.fees.map(dollars);
const share = percent(tiers.activeShare * 100, 1), shareToday = percent(tiers.competition.today.share * 100, 2);
const apr = percent(tiers.competition.yesterday.apr, 1), earnToday = dollars(tiers.competition.today.income);
const million = value => '$' + fmt(value / 1e6, 0) + ' million';

// Lesson 3: one claim below its range, then left alone or moved.
const exit = managementCase('range-management'), { rebalance } = exit;
const own = exit.first, held = holding(exit.second.pooled);
const [fallFrom, fallTo] = exit.prices.map(dollars), [riseFrom, riseTo] = exit.above.map(claim => dollars(claim.futurePrice));
const fell = percent((1 - exit.second.lpBeforeFees / exit.first.lpBeforeFees) * 100, 1);
const cost = dollars(rebalance.cost), movedRange = bounds(rebalance.moved);
const leftValue = usd(rebalance.unchanged.lpBeforeFees), movedValue = usd(rebalance.moved.lpBeforeFees);
const [, lastSold, tradesAgain, back] = rebalance.path.map(step => dollars(step.price));
const lowerAhead = dollars(rebalance.lower.moved.lpBeforeFees - rebalance.lower.left.lpBeforeFees);

export const MANAGEMENT_LESSONS = Object.freeze([
  {
    id: 'range-width', short: 'Narrow and wide ranges', title: 'Does a tighter range always win?',
    intro: `Two claims sit in the same pool. Each started with ${budget} when ETH was ${start}. One range is narrow, the other wide.`,
    sceneTitle: 'Two ranges, one pool',
    setup: {
      facts: [['Each starting budget', budget], ['Starting ETH price', start], ['Narrow range', bounds(narrow)], ['Wider range', bounds(wide)]],
      action: `A trader makes a small swap while ETH is at ${start}. The price stays inside both ranges.`,
      assumptions: `Each range needs its own amounts of ETH and USDC for the same ${budget}. USDC stays at $1.`,
    },
    prediction: {
      question: `A trader makes a small swap while ETH is at ${start}. The price stays inside both ranges. How is the swap’s fee split between the two claims?`,
      choices: [['narrow', 'The narrow claim earns more.'], ['same', 'Both earn the same.'], ['wide', 'The wider claim earns more.']],
      correct: width.prediction,
      notes: {
        same: '“Both earn the same” would be true in a pool without ranges, where every dollar is spread over every price.',
        wide: `“The wider claim earns more” would be true for a swap at ${dollars(WIDER_ONLY)}. That price is outside the narrow range and inside the wider one.`,
      },
    },
    finding: `The narrow claim earns more: ${split} for every $1 the wider claim earns. A pool splits each swap’s fee by how much each claim has working at the price of the swap, not by how many dollars went in. The narrow claim spreads its ${budget} over fewer prices, so more of it works at each one.`,
    figureNote: 'The split is between these two claims. What either one earns in dollars depends on the trading, and is not estimated here.',
    applicationLabel: 'A price move inside both ranges',
    applicationContext: `ETH rises from ${start} to ${rise}, still inside both ranges. Leave fees out, and compare each claim with holding the tokens it started with.`,
    application: {
      question: 'Which claim is further behind holding?',
      choices: [['narrow', 'The narrow claim.'], ['wide', 'The wider claim.'], ['same', 'Both by the same amount.']],
      correct: width.application,
      feedback: {
        narrow: `The narrow claim: ${gapNarrow} behind holding, against ${gapWide} for the wider one. Inside both ranges that is the same ${times} to 1 as the fees. With more working at each price, the narrow claim takes more of every trade, so on the way up it sells more of its ETH: ${fmt(width.sold.narrow, 2)} ETH against ${fmt(width.sold.wide, 2)}. A larger share of the fees comes with a larger gap for those fees to cover. And at ${dollars(narrow.upperPrice)} the narrow claim has no ETH left and stops earning, while the wider claim trades on to ${dollars(wide.upperPrice)}.`,
        wide: `Covering more prices keeps the wider claim trading for longer. Inside both ranges it takes less of each trade, so it sells less ETH on the way up and ends less far behind: ${gapWide}, against ${gapNarrow} for the narrow claim.`,
        same: `The price move is the same for both. What each claim trades on the way is not. The narrow claim takes ${times} times as much of each trade, so it sells more ETH on the way up and ends ${gapNarrow} behind holding, against ${gapWide}.`,
      },
    },
    hint: 'The swaps on the way up bought ETH from both claims. Which claim did they buy more from?',
    accomplishment: 'You saw that, inside both ranges, the narrower one multiplies the fee and the gap to holding alike.',
    deeper: [
      `Uniswap calls what a claim has working at each price its liquidity, and shares fees inside a range in proportion to it. The wider range covers five times as many dollars of price, and the ratio comes out at ${times}, not 5, because the formulas work on the square root of the price.`,
      `The ${times} is a ratio between these two claims. How many dollars either one earns depends on the trading and on everyone else’s liquidity, and this lesson does not estimate it.`,
      'Each range needs its own amounts of ETH and USDC, so equal budgets do not start with the same tokens. Each claim is compared with holding the tokens it started with.',
      'These are calculated examples at chosen prices, not a price history or a backtest. The model leaves out ticks.',
      'In one recorded week, the narrower of two real ranges in the same pool earned more dollars in fees and less for each dollar put in. It was inside its range for 40 hours of the seven days. The two started with different token mixes, so the record does not isolate width.',
    ],
    sources: [ranges, fees, { title: 'Teren: two real ranges over the same week', url: 'liquidity.html#fee-comparison' }],
  },
  {
    id: 'fee-tiers', short: 'Fee tiers and APR', title: 'Does a higher fee pay you more?',
    intro: `Two pools trade ETH against USDC. Pool A charges traders ${rateA} on each swap. Pool B charges ${rateB}. You have ${budget} for one of them.`,
    sceneTitle: 'Two pools, one day',
    setup: {
      facts: [['Pool A swap fee', rateA], ['Pool B swap fee', rateB], ['Your share of the liquidity in use', share + ' in either pool']],
      action: 'On this day twelve times as much is traded in pool A as in pool B.',
      assumptions: 'Your range holds the price all day in either pool. Neither pool keeps part of its fees. The volumes are made up for the example.',
    },
    prediction: {
      question: 'Pool B charges six times as much on every swap. On this day twelve times as much is traded in pool A, and your share is the same in either. Where does your claim earn more?',
      choices: [['pool-a', 'In pool A.'], ['pool-b', 'In pool B.'], ['same', 'The same in both.']],
      correct: tiers.prediction,
      notes: {
        'pool-b': '“In pool B” would be true if pool B saw more than a sixth of pool A’s trading. On this day it saw a twelfth.',
        same: '“The same in both” would be true with six times the trading in pool A. Here it is twelve times.',
      },
    },
    finding: `In pool A: ${earnA}, against ${earnB} in pool B. Twelve times the trading at a sixth of the fee leaves pool A with twice the fees, ${feesA} against ${feesB}, and ${share} of each is yours. A higher fee pays more only while the trading stays.`,
    applicationLabel: 'The next day',
    applicationContext: `Yesterday your claim earned ${earnA} on ${budget}. Kept up for a year, that is an ${apr} fee APR. Today the same swaps happen in pool A. Other people have added liquidity, and there is twice as much at the prices the swaps trade through. You have added nothing.`,
    application: {
      question: 'Do you earn less, the same, or more?',
      choices: [['less', `Less than ${earnA}.`], ['same', `Exactly ${earnA}.`], ['more', `More than ${earnA}.`]],
      correct: tiers.application, listed: true,
      feedback: {
        less: `Less: ${earnToday}. The pool collects the same ${feesA}, now split over twice the liquidity, so your share falls from ${share} to ${shareToday}. The ${apr} was a true account of yesterday. It is still a poor guide to today, even with the same trading, because it also depended on who else was there.`,
        same: `Your claim and the trading are unchanged. The fees are now split over twice the liquidity, so your share falls from ${share} to ${shareToday} and the same swaps pay you ${earnToday}.`,
        more: `More liquidity does not add fees by itself. Fees come from swaps, and today’s swaps are the same. The same ${feesA} is split over twice the liquidity, and your claim gets ${earnToday}.`,
      },
    },
    hint: 'The pool collects what it collected yesterday. What happened to your part of the liquidity?',
    accomplishment: 'You traced what a claim earns to the trading, the fee and its share, and saw two of them change.',
    deeper: [
      'Swaps outside your range pay other claims.',
      'Swap fees, protocol fees, network costs and outside rewards are different items. A claim’s fee income is the part it actually earned, after any protocol share.',
      'In Uniswap v3, earned fee tokens stay separate from the claim until they are collected or reinvested. Collecting earned fees does not change your share. An automatic manager may add its own behavior and costs.',
      'Here, fee APR is one day’s fees as a percentage of your starting capital, multiplied by 365. It ignores compounding, changes in token prices and costs.',
    ],
    sources: [fees, { title: 'Teren: explore arbitrage and changing fee competition', url: 'liquidity.html#fee-mechanics' }, { title: 'Revert: performance comparisons and omitted gas', url: 'https://docs.revert.finance/revert/open-positions' }],
  },
  {
    id: 'range-management', short: 'When ETH leaves your range', title: 'ETH fell out of my range. Do I keep losing?',
    intro: `Your range is ${bounds(own)}, and ETH has fallen out of it. See what your claim does out there, and what moving it would change.`,
    sceneTitle: 'Your range and the ETH price',
    setup: {
      facts: [['Starting budget', budget], ['Starting ETH price', start], ['Your range', bounds(own)]],
      action: `ETH falls to ${fallFrom}, below your range, and then to ${fallTo}.`,
      assumptions: 'You leave the claim as it is. USDC stays at $1. Fees are left out.',
    },
    prediction: {
      question: `ETH is at ${fallFrom}, already below your range. It falls again, to ${fallTo}. What does your claim’s value do?`,
      choices: [['with-eth', 'It falls as fast as ETH.'], ['slower', 'It falls, but more slowly than ETH.'], ['stays', 'It stays where it was.']],
      correct: exit.prediction,
      notes: {
        slower: '“More slowly than ETH” would be true inside your range, where the claim still holds some USDC.',
        stays: '“It stays where it was” would be true above your range, where the claim holds only USDC.',
      },
    },
    finding: `It falls as fast as ETH: from ${usd(exit.first.lpBeforeFees)} to ${usd(exit.second.lpBeforeFees)}, the same ${fell}. Below your range the claim is ${held} and nothing else. It has stopped trading. The ETH it holds has not stopped moving.`,
    takeaway: `Above your range it is the other way round: the claim is ${holding(exit.above[0].pooled)} at ${riseFrom} and at ${riseTo} alike. Below your range you carry all of ETH’s fall. Above it you get none of its rise.`,
    applicationLabel: 'Leave it or move it',
    applicationContext: `ETH is at ${fallTo}. Your claim holds ${held} and earns nothing. You could leave it. Or you could move it: take the ETH out, pay ${cost} in costs, swap part of it for USDC, and put both into a new range around today’s price, ${movedRange}. Then ETH climbs back to ${back}. Leave fees out.`,
    application: {
      question: `How do the two claims compare at ${back}?`,
      choices: [['far-ahead', `The one left alone is ahead by more than ${cost}.`], ['cost-only', `The one left alone is ahead by the ${cost} only.`], ['moved-ahead', 'The moved one is ahead.']],
      correct: exit.application,
      feedback: {
        'far-ahead': `By far more: ${leftValue} against ${movedValue}. The claim left alone keeps all ${held} until ${tradesAgain}, then trades again, and by ${back} it holds its starting tokens. The moved claim sold ${fmt(rebalance.sold, 2)} ETH at ${fallTo} to pay the ${cost} and fund its new range, sold the rest by ${lastSold}, and held only USDC from there. Moving cost ${cost}. It also changed how much ETH you held during the recovery. How that turns out depends on where ETH goes next. Near ${fallTo}, only the moved claim can earn fees. At ${dollars(rebalance.lower.price)} it would have ended about ${lowerAhead} ahead.`,
        'cost-only': `The ${cost} is the small part. Moving also changed what the claim holds on the way up. Its new range sold all its ETH by ${lastSold} and held USDC from there to ${back}, while the claim left alone kept all its ETH until ${tradesAgain}. They end at ${movedValue} and ${leftValue}.`,
        'moved-ahead': `Around ${fallTo} the moved claim trades again, and this comparison leaves fees out for both. Its new range ends at ${lastSold}, so by then it has sold all its ETH and holds ${holding(rebalance.moved.pooled)} while ETH climbs on to ${back}. The claim left alone is back at ${leftValue}.`,
      },
    },
    hint: `At ${back}, where is the price against each range: inside it, or above it?`,
    accomplishment: 'You saw a claim outside its range keep moving with what it holds, and what moving the range gave up on this path.',
    deeper: [
      'When ETH comes back inside the range, the same claim trades again. Nothing has to be done, and nothing is paid for the time outside.',
      'Moving a range in Uniswap v3 means removing the liquidity and opening a new claim with new bounds. It can cost network fees and need a swap for the new token mix. It does not undo an earlier loss.',
      'A range is not a stop-loss. Below an ETH-price range the claim holds ETH and can keep losing dollar value as ETH falls. A range order can also reverse its token conversion if the price crosses back before the liquidity is removed.',
      'Fees a claim earned before the price left its range are still its own.',
    ],
    sources: [change, ranges, { title: 'Uniswap: range orders and stop-loss limitations', url: 'https://developers.uniswap.org/docs/get-started/concepts/liquidity-providers/range-orders' }],
  },
]);

// Lesson 1's figure says in one line who earns the fee on a swap at the shown price.
export function whoEarnsFees([narrowState, wideState]) {
  if ([narrowState, wideState].some(state => state.endsWith('edge'))) return 'At the end of a range, the claim there holds one token only. Move the price just inside or outside to compare.';
  if (narrowState === 'inside' && wideState === 'inside') return `Both claims. The narrow one earns ${split} for each $1 the wider one earns.`;
  return wideState === 'inside' ? 'Only the wider claim.' : 'Neither claim.';
}

const shortcut = (label, value) => ({ label: label + ' · ' + dollars(value), value });
// What each lesson shows between its prediction and its question.
export function managementFigure(id) {
  if (id === 'range-width') return {
    kind: 'ranges', prefix: 'range-scene', caption: 'One ETH price, two ranges',
    rows: [{ key: 'narrow', name: 'Narrow', input: narrow }, { key: 'wide', name: 'Wider', input: wide }],
    min: 1200, max: 2800, step: 10, start: narrow.initialPrice, target: narrow.initialPrice,
    shortcuts: [shortcut('Start', narrow.initialPrice), shortcut('Inside both', width.moved.price), shortcut('Above the narrow range', 2300),
      shortcut('Below the narrow range', 1700), shortcut('Outside both', 2800)],
    line: { label: 'Who earns fees on a swap here?', text: whoEarnsFees },
  };
  if (id === 'fee-tiers') return {
    kind: 'evidence',
    evidence: {
      title: 'Follow the fees from the trading to your claim',
      rows: [
        [`Pool A · ${rateA} fee`, `${million(tiers.volumes[0])} traded → ${feesA} in fees`],
        [`Pool B · ${rateB} fee`, `${million(tiers.volumes[1])} traded → ${feesB} in fees`],
      ],
      comparison: { caption: `Your ${share} of each pool’s fees`, rows: [{ label: 'In pool A', value: tiers.fees[0] }, { label: 'In pool B', value: tiers.fees[1] }] },
      note: 'These volumes are made up for the example. They are not records of real pools.',
    },
  };
  return {
    kind: 'ranges', prefix: 'range-scene', caption: 'Your claim outside its range', amounts: true,
    rows: [{ key: 'claim', name: 'Your claim', input: own }],
    min: 1200, max: 2800, step: 10, start: exit.prices[0], target: exit.prices[1],
    shortcuts: [{ label: fallFrom, value: exit.prices[0] }, shortcut('Question', exit.prices[1]), shortcut('Above', exit.above[0].futurePrice),
      shortcut('Further above', exit.above[1].futurePrice), shortcut('Back inside', own.initialPrice)],
  };
}

// Figures that hold a question's answer. They show once an answer is checked.
export function managementAnswerEvidence(id) {
  const lab = scenario => 'liquidity.html' + arrivalQuery(id) + rangeHash(scenario);
  if (id === 'range-width') return {
    title: `Behind holding at ${rise}`,
    comparison: { caption: 'Before fees, against holding its own starting tokens', rows: [{ label: 'Narrow claim', value: width.gaps.narrow }, { label: 'Wider claim', value: width.gaps.wide }] },
    explore: [
      { href: lab(width.moved.narrow), text: `Open the narrow claim at ${rise} in the lab ↗` },
      { href: lab(width.moved.wide), text: `Open the wider claim at ${rise} in the lab ↗` },
    ],
  };
  // Follow the fees with ETH at the starting price, so both of its ranges earn. The lab says how its case differs.
  if (id === 'fee-tiers') return {
    title: 'Look closer',
    explore: [{ href: 'liquidity.html' + arrivalQuery('fee-tiers') + widthFlowHash({ ...DEFAULT_WIDTHS, futurePrice: DEFAULT_WIDTHS.initialPrice }, { ...DEFAULT_FEE_FLOW, enabled: true }),
      text: 'Double the other liquidity in the lab ↗' }],
  };
  if (id !== 'range-management') return null;
  const [move, sold, again, end] = rebalance.path.map(step => step.price);
  return {
    title: 'The way back up',
    scene: {
      kind: 'ranges', prefix: 'path-scene', caption: 'Two claims, the same climb', amounts: true,
      rows: [{ key: 'left', name: 'Left alone', input: rebalance.unchanged }, { key: 'moved', name: 'Moved', input: rebalance.moved }],
      min: 1100, max: 2400, step: 10, start: move, target: end,
      shortcuts: [shortcut('The move', move), shortcut('Moved: last ETH sold', sold), shortcut('Left alone: trades again', again), shortcut('Back', end)],
    },
    explore: [{ href: lab({ ...rebalance.moved, futurePrice: rebalance.moved.initialPrice }), text: 'Try the moved range in the lab ↗' }],
    exploreNote: `The lab compares it with holding its own tokens from ${fallTo}, not with the claim left alone.`,
  };
}
