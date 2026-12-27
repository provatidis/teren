import { fmt, usd } from '../lib/format.js';
import { rangeHash } from '../lib/range-links.js';
import { periodPointView, periodIntervalView } from '../lib/period-presentation.js';
import { positionScenario } from '../data/position-snapshot.js';
import { replayHash } from '../data/replay-cases.js';
import { arrivalQuery } from '../lib/lesson-arrival.js';
import { calculateRange } from '../models/cl-range-v1.js';

export const APPLIED_CHAPTER = 'Two real liquidity positions';
export const APPLIED_SUBTITLE = 'Two real positions in a Uniswap pool, read from Ethereum: where the fees went, what one held, and how it did against holding.';
// What the side list needs before a record is open.
export const APPLIED_LESSONS = Object.freeze([
  { id: 'fees-over-time', caseId: 'in-range', record: 'position-1382030', short: 'Where the fees go', title: 'Where do the fees go?' },
  { id: 'claim-tokens', caseId: 'range-return', record: 'position-1375047', short: 'What the claim holds', title: 'What does a real position hold?' },
  { id: 'period-vs-holding', caseId: 'range-return', record: 'position-1375047', short: 'Compare with holding', title: 'Did a real position beat holding?' },
]);

const ranges = { title: 'Uniswap: active liquidity and ranges', url: 'https://developers.uniswap.org/docs/get-started/concepts/liquidity-providers/concentrated-liquidity' };
const feeRules = { title: 'Uniswap: swap fees and fee tiers', url: 'https://developers.uniswap.org/docs/get-started/concepts/fees' };
const rangeOrders = { title: 'Uniswap: range orders and stop-loss limitations', url: 'https://developers.uniswap.org/docs/get-started/concepts/liquidity-providers/range-orders' };
const evidence = [
  { title: 'Uniswap pool contract: range-time counters', url: 'https://github.com/Uniswap/v3-core/blob/main/contracts/UniswapV3Pool.sol' },
  { title: 'Uniswap tick accounting: fee growth inside', url: 'https://github.com/Uniswap/v3-core/blob/main/contracts/libraries/Tick.sol' },
  { title: 'Teren: recorded cases and verification method', url: 'https://github.com/provatidis/teren/blob/main/docs/replay.md' },
];

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const word = count => WORDS[count] ?? String(count);
const capital = text => text[0].toUpperCase() + text.slice(1);
const weth = raw => Number(raw) / 1e18, usdc = raw => Number(raw) / 1e6;
const dollars = value => '$' + fmt(value, 0);
const minutes = seconds => Math.floor(seconds / 60);
const hours = seconds => Math.floor(seconds / 3600);
// "1h 23m": a period to the nearest minute, for the line that names the record.
const span = seconds => { const total = Math.round(seconds / 60); return Math.floor(total / 60) + 'h ' + total % 60 + 'm'; };
const utc = (timestamp, options) => new Date(timestamp * 1000).toLocaleDateString('en-GB', { timeZone: 'UTC', ...options });
const day = timestamp => utc(timestamp, { day: 'numeric', month: 'long', year: 'numeric' });
// The lesson's words describe one recorded claim. A record that no longer
// matches them must not open under them.
function matches(condition) { if (!condition) throw new Error('The recorded case no longer matches this lesson.'); }

function record(period, id) {
  const lesson = APPLIED_LESSONS.find(item => item.id === id);
  if (!lesson) throw new Error('Choose a recorded-case lesson.');
  if (period.id !== lesson.record) throw new Error('This lesson requires its recorded position.');
  const views = period.points.map((_, index) => periodPointView(period, index));
  const first = views[0], last = views.at(-1), start = first.point.snapshot, end = last.point.snapshot;
  matches(views.every(view => view.point.snapshot.position.liquidity === start.position.liquidity));
  // The claim's range in the lab, at the first check's price. query: the marker for a lesson that hands a question over.
  const lab = (query = '') => { try { return 'liquidity.html' + query + rangeHash(positionScenario(start)); } catch { return null; } };
  return {
    lesson, views, first, last, start, end, lab,
    number: '#' + start.tokenId,
    range: usd(first.range.lowerPrice) + ' to ' + usd(first.range.upperPrice),
    source: 'Uniswap v3 position #' + start.tokenId + ' · Ethereum WETH/USDC ' + fmt(start.position.fee / 10000, 2) + '% · ' + views.length + ' checks over '
      + span(last.durationSeconds) + ' · blocks ' + start.block.number + '–' + end.block.number,
    // The same record in Inspect. A lesson names the check it is about; without one the replay opens at its last.
    inspect: check => 'liquidity.html' + replayHash(lesson.caseId, check),
  };
}
// The lab's recorded snapshot of the first claim. It is taken at the record's last block, so it holds every fee waiting there.
const FEES_SNAPSHOT = { block: '26168941', href: 'liquidity.html#example=position-fees' };

// Lesson 1: a claim that stays inside its range, and where its fees are.
function feesLesson(period) {
  const r = record(period, 'fees-over-time'), { first, last, views } = r;
  const [, second, third, fourth] = views;
  const total = minutes(last.durationSeconds), before = r.start.fees;
  matches(last.secondsInRange === last.durationSeconds && second.earned0 + second.earned1 + third.earned0 + third.earned1 === 0n
    && fourth.feesUSD > 0 && fourth.feesUSD < last.feesUSD && r.end.block.number === FEES_SNAPSHOT.block);
  const claim = view => fmt(weth(view.principal.amount1), 4) + ' WETH + ' + fmt(usdc(view.principal.amount0), 2) + ' USDC';
  const feeTokens = (zero, one, join) => fmt(usdc(zero), 4) + ' USDC ' + join + ' ' + fmt(weth(one), 6) + ' WETH';
  const earned = usd(last.feesUSD), checks = word(views.length);
  return {
    ...r.lesson, source: r.source,
    intro: `This is a real claim in Uniswap’s WETH/USDC pool on Ethereum, the one that charges ${fmt(r.start.position.fee / 10000, 2)}% on each swap. Uniswap calls it position ${r.number}. It was read ${checks} times over ${total} minutes on ${day(r.start.block.timestamp)}. ETH stayed inside its range the whole time.`,
    sceneTitle: `The claim over ${total} minutes`,
    setup: {
      title: 'The recorded claim',
      facts: [['The claim at the first check', `${claim(first)}, worth ${usd(first.principalUSD)}`], ['Its range', r.range], ['ETH', usd(first.price)]],
      action: `${total} minutes of trading pass. ETH ends at ${usd(last.price)}.`,
      assumptions: `The owner leaves the claim untouched for the ${total} minutes. WETH is ETH in token form and is worth the same. USDC is counted at $1.`,
    },
    prediction: {
      question: `Traders paid fees through this claim’s range during the ${total} minutes. Where is the claim’s part of them at the end?`,
      choices: [['apart', 'Set apart, waiting for the owner to collect it.'], ['added', 'Added to the claim, earning fees too.'], ['wallet', 'In the owner’s wallet, paid as it was earned.']],
      correct: 'apart',
      notes: {
        added: '“Added to the claim” would be true in Uniswap v2. There fees join the pool and every share grows with them. In v3 each claim has its own range, and its fees are kept apart from it.',
        wallet: '“In the owner’s wallet”: nothing reaches a wallet until the owner sends a transaction to collect it, and pays gas for that.',
      },
    },
    finding: `Set apart. In these ${total} minutes the claim earned ${feeTokens(last.earned0, last.earned1, 'and')}, worth ${earned}. They are kept beside the claim, in the tokens traders paid, until the owner collects them. Fees from before the first check were still waiting too: ${feeTokens(before.collectable0Raw, before.collectable1Raw, 'and')}.`,
    figure: {
      kind: 'chart', start: views.length - 1, wide: true,
      tiles: view => [
        ['The claim', claim(view), 'Worth ' + usd(view.principalUSD)],
        ['Waiting to be collected', `Since the first check: ${feeTokens(view.earned0, view.earned1, '+')}, ${usd(view.feesUSD)}`,
          `From before it: ${feeTokens(before.collectable0Raw, before.collectable1Raw, '+')}`],
      ],
      note: `At the second and third checks, ${minutes(third.durationSeconds)} minutes in, the claim had earned nothing. By the fourth, ${word(minutes(fourth.durationSeconds - third.durationSeconds))} minutes later, it had earned ${usd(fourth.feesUSD)} of its ${earned}. Fees come with trades, not with time.`,
    },
    applicationLabel: 'Collect, or leave them waiting',
    applicationContext: 'Picture a twin of this claim: the same range and the same liquidity. Its owner collected the fees into a wallet. This owner left them waiting. The next swap trades through both.',
    application: {
      question: 'Which claim earns more from that swap?',
      choices: [['collected', 'The one whose fees were collected.'], ['waiting', 'The one whose fees are still waiting.'], ['same', 'Both earn the same.']],
      correct: 'same',
      feedback: {
        same: 'Both earn the same. A claim’s share of a swap’s fee comes from its liquidity, and the two have the same liquidity. Fees that wait beside a claim are not part of it, so they earn nothing there. Collecting them takes nothing from the claim either. For fees to earn fees, an owner has to add them to the claim, and pay gas to do it.',
        waiting: `That would be true if waiting fees joined the claim. They are kept beside it. This claim’s liquidity is the same at all ${checks} checks, with ${earned} of new fees waiting at the last.`,
        collected: 'Collecting moves the waiting tokens to a wallet. It changes nothing in the claim, so the swap pays both the same.',
      },
    },
    hint: 'What sets a claim’s share of a swap’s fee: its liquidity, or the fees it has already earned?',
    accomplishment: 'You saw a real claim’s fees wait beside it, in tokens, until someone collects them.',
    answer: { title: 'Look closer', links: [
      { text: 'See all the fees waiting at the last check ↗', href: FEES_SNAPSHOT.href },
      { text: 'See when the fees were earned ↗', href: r.inspect() },
    ] },
    deeper: [
      `The fees are counted in tokens. Their dollar value moves with ETH: the ${fmt(weth(last.earned1), 6)} WETH is worth ${usd(weth(last.earned1) * last.price)} at ${usd(last.price)}.`,
      `Against holding its starting tokens this claim ended ${usd(-last.principalGapUSD)} behind before fees and ${usd(last.gapUSD)} ahead with them, before costs. Lesson 3 makes that comparison on the other claim.`,
      'The record starts at its first check. It does not show when the claim was opened or what its owner put in.',
    ],
    sources: [feeRules, ranges, ...evidence],
  };
}

// The second claim: almost all USDC, with ETH just under the upper end of its range.
function wideClaim(period, id) {
  const r = record(period, id), { first } = r;
  const held = view => fmt(usdc(view.principal.amount0), 2) + ' USDC' + (view.principal.amount1 > 0n ? ' + ' + fmt(weth(view.principal.amount1), 4) + ' WETH' : '');
  const room = first.range.upperPrice - first.price;
  matches(first.state === 'inside' && room > 0 && room < first.price - first.range.lowerPrice);
  return { ...r, held, room, startWeth: fmt(weth(first.principal.amount1), 4), worth: usd(first.principalUSD), price: usd(first.price) };
}

// Lesson 2: what that claim holds, and where a claim of one token has to sit.
function tokensLesson(period) {
  const r = wideClaim(period, 'claim-tokens'), { first, views, held, price } = r;
  const [, second, third] = views;
  const share = usdc(first.principal.amount0) / first.principalUSD;
  matches(share > .9 && second.state === 'inside' && second.price < first.price && second.principal.amount1 > first.principal.amount1
    && third.state === 'above' && third.principal.amount1 === 0n);
  // One ETH in a range that starts at the next round hundred above the price.
  const lower = Math.ceil(first.price / 100) * 100, order = { investment: first.price, initialPrice: first.price, futurePrice: first.price, lowerPrice: lower, upperPrice: lower + 300, fees: 0, fullRangeFees: 0 };
  matches(calculateRange(order).pooled.usdc === 0);
  const top = usd(first.range.upperPrice), bottom = usd(first.range.lowerPrice), under = usd(r.room);
  return {
    ...r.lesson, source: r.source,
    intro: `A second real claim in the same pool, Uniswap’s position ${r.number}. Its range is wide, from ${bottom} to ${top}. At the first check ETH is at ${price}, just under the upper end.`,
    sceneTitle: 'The range and the ETH price',
    setup: {
      title: 'The recorded claim',
      facts: [['The claim’s range', `${r.range}, which is ${usd(first.range.upperPrice - first.range.lowerPrice)} wide`],
        ['ETH at the first check', `${price}, which is ${under} under the upper end`], ['The claim is worth', r.worth]],
      action: `Over the first ${word(hours(third.durationSeconds))} hours, on ${day(r.start.block.timestamp)}, ETH slips to ${usd(second.price)} and then rises past the upper end to ${usd(third.price)}.`,
      assumptions: 'WETH is ETH in token form and is worth the same. USDC is counted at $1.',
    },
    prediction: {
      question: `ETH is at ${price}, just under the upper end of the claim’s range. What does the claim hold?`,
      choices: [['usdc', 'Almost all USDC.'], ['half', 'About half USDC and half WETH, by value.'], ['weth', 'Almost all WETH.']],
      correct: 'usdc',
      notes: {
        half: `“About half and half” would be true near ${dollars(Math.sqrt(first.range.lowerPrice * first.range.upperPrice))}, far down inside this range. A 50/50 pool such as Uniswap v2 holds equal values of both tokens at every price. A claim with a range does that at one price only.`,
        weth: `“Almost all WETH” would be true at the other end. Near ${bottom} the claim would have bought WETH all the way down and would hold little else.`,
      },
    },
    finding: `Almost all USDC: ${fmt(usdc(first.principal.amount0), 2)} USDC and ${r.startWeth} WETH. The WETH is ${usd(weth(first.principal.amount1) * first.price)} of the claim’s ${r.worth}. As ETH rises through a range, traders buy the claim’s WETH and pay for it in USDC. ETH has only ${under} of this range left to climb, so there is little WETH for them to buy.`,
    figure: {
      kind: 'range', caption: `ETH at the first check: ${price}`, key: 'Band: the claim’s range. Marker: ETH at the first check.',
      table: { head: ['Check', 'ETH', 'Against the range', 'The claim holds'], rows: [first, second, third].map((view, index) => [String(index + 1), usd(view.price), view.state, held(view)]) },
      note: `ETH slipped ${usd(first.price - second.price)} and the claim bought a little WETH. Then ETH rose past the upper end, and the claim sold all of it.`,
    },
    applicationLabel: 'A claim opened with one token',
    applicationContext: `Another owner has only ETH, and wants to open a claim in this pool without first swapping any of it for USDC. ETH is at ${price}.`,
    application: {
      question: 'Where does that claim’s range have to be?',
      choices: [['above', `All of it above ${price}.`], ['below', `All of it below ${price}.`], ['around', `Around ${price}, with some on each side.`]],
      correct: 'above',
      feedback: {
        above: 'Above. A claim holds WETH for the part of its range above the price and USDC for the part below, so a claim of WETH alone has its whole range above the price. It earns nothing until ETH rises into the range. From there traders buy its WETH on the way up, and past the upper end it is all USDC. Uniswap calls this a range order: the owner sells their ETH between two prices they chose, and earns fees while it happens. If ETH comes back down through the range before they withdraw, the claim buys the WETH back.',
        below: `A range below the price is the part a claim covers with USDC. It is what buys WETH if ETH falls. The claim in this lesson is nearly that: its range ends ${under} above the price, and it is ${fmt(share * 100, 1)}% USDC.`,
        around: 'The part of a range below the price takes USDC. This owner would have to swap some ETH first to fill it.',
      },
    },
    hint: 'As ETH rises through a range, which token does the claim give up?',
    accomplishment: 'You saw the price’s place in a range set what a real claim holds.',
    answer: { title: 'Look closer', links: [
      { text: 'Try an ETH-only range in the lab ↗', href: 'liquidity.html' + arrivalQuery('claim-tokens') + rangeHash(order) },
      { text: 'Inspect the tokens at the first check ↗', href: r.inspect(1) },
    ] },
    deeper: ['The record starts at its first check. It does not show when the claim was opened, or why its range was placed here.'],
    sources: [rangeOrders, ranges, ...evidence],
  };
}

// Lesson 3: the same claim against holding. The prediction is the seventh
// check. The question is the step to the eighth, where only the price moves.
const SEVENTH = 6, EIGHTH = 7, NINTH = 8;
function holdingLesson(period) {
  const r = wideClaim(period, 'period-vs-holding'), { first, last, views, held, price } = r;
  const seventh = views[SEVENTH], eighth = views[EIGHTH], ninth = views[NINTH], third = views[2];
  const step = periodIntervalView(period, EIGHTH), next = periodIntervalView(period, NINTH);
  matches([seventh, eighth, ninth, last].every(view => view.state === 'above' && view.principal.amount1 === 0n)
    && seventh.price > first.price && seventh.gapUSD < 0 && eighth.price < seventh.price && eighth.gapUSD > 0
    && step.secondsInRange === 0 && step.earned0 === 0n && step.earned1 === 0n
    && next.secondsInRange > 0 && ninth.price > eighth.price && ninth.gapUSD < 0 && usd(-ninth.gapUSD) === '$0.01' && last.gapUSD > 0
    && seventh.secondsInRange === third.secondsInRange);
  const startTokens = held(first), above = held(seventh), sold = dollars(Math.round((usdc(third.principal.amount0) - usdc(first.principal.amount0)) / weth(first.principal.amount1) / 10) * 10);
  const behind = usd(-seventh.gapUSD), ahead = usd(eighth.gapUSD), top = usd(seventh.price), back = usd(eighth.price);
  const halves = Math.round(seventh.durationSeconds / 1800), whole = hours(period.validation.durationSeconds);
  const days = [r.start, r.end].map(snapshot => utc(snapshot.block.timestamp, { day: 'numeric' }));
  const inside = seventh.secondsInRange, between = word(Math.round(step.durationSeconds / 3600)), cents = Math.ceil(last.gapUSD * 100);
  matches(utc(r.start.block.timestamp, { month: 'long', year: 'numeric' }) === utc(r.end.block.timestamp, { month: 'long', year: 'numeric' }) && halves % 2 === 1);
  const fall = { investment: first.principalUSD, initialPrice: first.price, futurePrice: first.price * .9, lowerPrice: first.range.lowerPrice, upperPrice: first.range.upperPrice, fees: 0, fullRangeFees: 0 };
  const fallen = calculateRange(fall), nearly = Math.ceil(last.secondsInRange / 3600);
  matches(nearly * 3600 - last.secondsInRange < 600);
  // The lab opens this range at the first check's price and asks for the same 10% fall.
  const tryFall = r.lab(arrivalQuery('period-vs-holding'));
  const tiles = view => [
    ['Holding', usd(view.holdingUSD), `${startTokens} in a wallet`],
    ['The claim with its fees', usd(view.lpUSD), `${held(view)} + ${usd(view.feesUSD)} of fees`],
    ['The claim against holding', usd(Math.abs(view.gapUSD)) === '$0.00' ? 'Level' : usd(Math.abs(view.gapUSD)) + (view.gapUSD < 0 ? ' behind' : ' ahead'),
      'Before fees: ' + (usd(Math.abs(view.principalGapUSD)) === '$0.00' ? 'level' : usd(-view.principalGapUSD) + ' behind')],
  ];
  return {
    ...r.lesson, source: r.source,
    intro: `The same claim over ${whole} hours, on ${days[0]} and ${days[1]} ${utc(r.end.block.timestamp, { month: 'long', year: 'numeric' })}. Compare it with holding: the tokens it had at the first check, kept in a wallet.`,
    sceneTitle: 'The claim against holding',
    setup: {
      title: 'The recorded claim',
      facts: [['The claim at the first check', `${startTokens}, worth ${r.worth}`], ['Its range', r.range], ['ETH', price]],
      action: 'ETH rises above the range, comes back inside it, and leaves it again.',
      assumptions: `The owner leaves the claim untouched. Holding means the same ${fmt(usdc(first.principal.amount0), 2)} USDC and ${r.startWeth} WETH in a wallet. Costs are left out until the end.`,
    },
    prediction: {
      question: `By the seventh check, ${word((halves - 1) / 2)} and a half hours in, ETH has risen to ${top}, above the claim’s range. Leave fees out. Against holding, is the claim worth less, the same, or more?`,
      choices: [['less', 'Less than holding.'], ['same', 'The same as holding.'], ['more', 'More than holding.']],
      correct: 'less', listed: true,
      notes: {
        same: `“The same”: close. It is ${usd(-seventh.principalGapUSD)} on ${dollars(first.principalUSD)}. Holding kept ${r.startWeth} WETH that the claim sold near ${sold}, and ETH went on to ${top}.`,
        more: `“More”: before fees a claim is never ahead of holding. It sells ETH as the price rises and buys it as the price falls. This one sold its WETH near ${sold}, and ETH went on to ${top}.`,
      },
    },
    finding: `Less, by ${usd(-seventh.principalGapUSD)}. Between ${price} and the upper end of its range the claim sold all the WETH it had, ${r.startWeth}, at about ${sold} each. Above the range it is ${above}. Holding still has the WETH, worth ${top} each now, and comes to ${usd(seventh.holdingUSD)}. The gap is cents because the claim had so little WETH to sell. Its fees so far are ${usd(seventh.feesUSD)}, all earned in the ${hours(inside)} hours ${minutes(inside) % 60} minutes ETH spent inside the range. With them the claim is ${behind} behind.`,
    figure: { kind: 'chart', start: SEVENTH, until: SEVENTH, tiles, locked: `Checks ${EIGHTH + 1} to ${views.length} open with your answer below.` },
    applicationLabel: 'ETH falls back',
    applicationContext: `With its fees the claim is ${behind} behind holding. ${capital(between)} hours later, at the eighth check, ETH has fallen to ${back}. It is still above the range, and no new fees have arrived.`,
    application: {
      question: `Against holding, does the claim fall further behind, stay ${behind} behind, or catch up?`,
      choices: [['further', 'It falls further behind.'], ['stays', `It stays ${behind} behind.`], ['catches', 'It catches up.']],
      correct: 'catches', listed: true,
      feedback: {
        catches: `It catches up, and goes past: ${ahead} ahead of holding. Above its range the claim is the same ${above} at both checks, and its fees are the same. Holding’s ${r.startWeth} WETH lost value as ETH fell from ${top} to ${back}, so holding came down past the claim. The claim earned nothing in those ${between} hours. It is ahead only because of the ${usd(eighth.feesUSD)} of fees it already had: without them it would still be ${usd(-eighth.principalGapUSD)} behind.`,
        further: `A fall in ETH costs holding. It barely touches this claim: above its range the claim is ${above}, and the only WETH beside it is ${fmt(weth(eighth.earned1), 6)} of fees. Holding has ${r.startWeth} WETH. Holding came down past the claim, which is now ${ahead} ahead.`,
        stays: `The claim does stay as it was: ${above} and ${usd(eighth.feesUSD)} of fees. Holding does not. Its ${r.startWeth} WETH lost value as ETH fell, and holding came down past the claim, which is now ${ahead} ahead.`,
      },
    },
    hint: 'Above its range the claim is all USDC. Which side still moves with ETH’s price?',
    accomplishment: 'You saw a real claim fall behind holding, then pass it when ETH fell, thanks to fees it had already earned.',
    answer: {
      title: `All ${word(views.length)} checks`,
      figure: { kind: 'chart', start: EIGHTH, tiles, marked: [EIGHTH, NINTH],
        note: `At the eighth and ninth checks ETH was above the range both times. In between, the claim spent ${minutes(next.secondsInRange)} minutes ${next.secondsInRange % 60} seconds inside it and earned ${usd(next.feesUSD)}. ETH ended ${usd(ninth.price - eighth.price)} higher, and that put holding a cent ahead again. The line between two dots is not the price’s path.` },
      closing: `Over the whole ${whole} hours the claim ends ${usd(-last.principalGapUSD)} behind holding before fees. Its fees are ${usd(last.feesUSD)}, so it ends ${usd(last.gapUSD)} ahead, before costs. ${capital(word(cents))} cents of costs would have put it behind. The record holds no costs, so what the owner paid is not known.`,
      links: [
        { text: 'Inspect the step from the seventh check to the eighth ↗', href: r.inspect(EIGHTH + 1) },
        ...(tryFall ? [{ text: 'What if ETH had fallen 10%? Try it in the lab ↗', href: tryFall }] : []),
      ],
    },
    deeper: [
      `If ETH rises from ${usd(last.price)} the lead shrinks again. Holding has ${r.startWeth} WETH, and the claim’s only WETH is ${fmt(weth(last.earned1), 6)} of fees.`,
      `This is one claim over ${whole} hours, and ETH was inside its range for just under ${nearly} of them. It says nothing about the next ${whole} hours, or about a year.`,
      `The gaps here are cents because ETH rose and this claim had almost no WETH to sell. Had ETH fallen 10% instead, the claim would have bought WETH all the way down and ended about ${dollars(fallen.holdValue - fallen.lpBeforeFees)} behind holding. That figure is from the site’s model, not from the record.`,
      'The record starts at its first check. Holding means the tokens the claim had then, not what its owner first put in.',
    ],
    sources: [ranges, ...evidence],
  };
}

const BUILDERS = { 'fees-over-time': feesLesson, 'claim-tokens': tokensLesson, 'period-vs-holding': holdingLesson };
// A lesson's text is written from its record: every amount on the page is read
// from the checks, and the words around them are tested against the same checks.
export function appliedLesson(id, period) {
  if (!BUILDERS[id]) throw new Error('Choose a recorded-case lesson.');
  return BUILDERS[id](period);
}
