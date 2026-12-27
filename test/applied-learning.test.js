import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { APPLIED_IDS, checkAppliedUnderstanding, currentAppliedId } from '../public/lib/applied-lessons.js';
import { APPLIED_CHAPTER, APPLIED_SUBTITLE, APPLIED_LESSONS, appliedLesson } from '../public/learning/applied-liquidity.js';
import { validatePositionPeriod } from '../public/data/position-period.js';
import { periodPointView, periodIntervalView } from '../public/lib/period-presentation.js';
import { createAppliedRecordLoader } from '../public/data/applied-records.js';
import { APPLIED_KEY, APPLIED_QUESTION_REVISIONS, emptyAppliedProgress, freshAppliedDraft, parseAppliedProgress, readAppliedProgress, saveAppliedProgress } from '../public/data/applied-progress.js';
import { rangeFromHash } from '../public/lib/range-links.js';
import { calculateRange } from '../public/models/cl-range-v1.js';
import { REPLAY_CASES, replayHash, replayCaseFromHash, replayCheckFromHash, isReplayHash } from '../public/data/replay-cases.js';
import { workspaceFromHash } from '../public/lib/workspace-links.js';
import { lessonFromLink } from '../public/lib/lesson-pages.js';
import { isLiquidityEntry } from '../public/lib/entry-links.js';
import { readArrival, labPrompt } from '../public/lib/lesson-arrival.js';
import { fmt, usd } from '../public/lib/format.js';

const raw = await Promise.all(['uniswap-v3-position-period.json', 'uniswap-v3-position-range-return.json'].map(async file => JSON.parse(await readFile(new URL('../public/examples/' + file, import.meta.url), 'utf8'))));
const [baseline, returning] = raw.map(validatePositionPeriod);
const [fees, tokens, holding] = [appliedLesson('fees-over-time', baseline), appliedLesson('claim-tokens', returning), appliedLesson('period-vs-holding', returning)];
const views = period => period.points.map((_, index) => periodPointView(period, index));
const weth = value => Number(value) / 1e18, usdc = value => Number(value) / 1e6;
const labels = question => question.choices.map(([, label]) => label);

test('the chapter has three lessons, each with one prediction, one question after the figure and no “why” question', () => {
  assert.equal(APPLIED_CHAPTER, 'Two real liquidity positions');
  assert.equal(APPLIED_SUBTITLE, 'Two real positions in a Uniswap pool, read from Ethereum: where the fees went, what one held, and how it did against holding.');
  assert.deepEqual(APPLIED_LESSONS.map(item => item.id), APPLIED_IDS);
  assert.deepEqual(APPLIED_LESSONS.map(item => item.short), ['Where the fees go', 'What the claim holds', 'Compare with holding']);
  assert.deepEqual([fees, tokens, holding].map(lesson => lesson.title), ['Where do the fees go?', 'What does a real position hold?', 'Did a real position beat holding?']);
  assert.deepEqual(APPLIED_LESSONS.map(item => item.caseId), ['in-range', 'range-return', 'range-return']);
  for (const lesson of [fees, tokens, holding]) {
    for (const key of ['reasoning', 'reasons', 'reasonFinding', 'takeaway', 'explanation', 'adds']) assert.equal(lesson[key], undefined, lesson.id + ' ' + key);
    for (const key of ['prediction', 'application']) {
      assert.equal(lesson[key].choices.length, 3, lesson.id);
      assert.equal(lesson[key].choices.filter(([value]) => value === lesson[key].correct).length, 1, lesson.id);
    }
    assert.deepEqual(Object.keys(lesson.application.feedback).sort(), lesson.application.choices.map(([value]) => value).sort(), lesson.id);
    assert.deepEqual(Object.keys(lesson.prediction.notes).sort(), lesson.prediction.choices.map(([value]) => value).filter(value => value !== lesson.prediction.correct).sort(), lesson.id);
    assert.equal(checkAppliedUnderstanding(lesson, lesson.application.correct).passed, true);
    for (const [value] of lesson.application.choices) assert.equal(checkAppliedUnderstanding(lesson, value).passed, value === lesson.application.correct);
    assert.equal(checkAppliedUnderstanding(lesson, '').passed, false);
    // The site's own words: a claim and its checks, not a position's principal at checkpoints. The title
    // speaks to a reader who has only seen its link, and the opening says which position the claim is.
    const { sources, source, answer, record, ...text } = lesson;
    assert.doesNotMatch(JSON.stringify({ ...text, title: '', intro: '' }), /\bpositions?\b|principal|shortfall|checkpoint|\bLP\b|collectable|\bactive\b/i, lesson.id);
    assert.match(source, /^Uniswap v3 position #\d+ · Ethereum WETH\/USDC 0\.30% · \d+ checks over \d+h \d+m · blocks \d+–\d+$/);
  }
});

test('lesson 1 says where the fees of position #1382030 are, with every amount read from its record', () => {
  const all = views(baseline), first = all[0], last = all.at(-1), start = first.point.snapshot;
  // The record itself: nine checks, 83 minutes, inside the range throughout, liquidity untouched.
  assert.equal(all.length, 9); assert.equal(last.durationSeconds, 4992); assert.equal(last.secondsInRange, 4992);
  assert.equal(new Set(all.map(view => view.point.snapshot.position.liquidity)).size, 1);
  assert.equal(new Date(start.block.timestamp * 1000).toISOString().slice(0, 10), '2026-10-11');
  assert.deepEqual([String(last.earned0), String(last.earned1)], raw[0].validation.earnedRaw);
  assert.equal(fees.intro, 'This is a real claim in Uniswap’s WETH/USDC pool on Ethereum, the one that charges 0.30% on each swap. Uniswap calls it position #1382030. It was read nine times over 83 minutes on 11 October 2026. ETH stayed inside its range the whole time.');
  assert.deepEqual(fees.setup, {
    title: 'The recorded claim',
    facts: [['The claim at the first check', '10.2835 WETH + 22,046.66 USDC, worth $47,793.97'], ['Its range', '$2,489.93 to $2,519.99'], ['ETH', '$2,503.75']],
    action: '83 minutes of trading pass. ETH ends at $2,503.22.',
    assumptions: 'The owner leaves the claim untouched for the 83 minutes. WETH is ETH in token form and is worth the same. USDC is counted at $1.',
  });
  assert.equal(fmt(weth(start.principal.amount1Raw), 4) + ' WETH + ' + fmt(usdc(start.principal.amount0Raw), 2) + ' USDC, worth ' + usd(first.principalUSD), fees.setup.facts[0][1]);
  assert.equal(fees.source, 'Uniswap v3 position #1382030 · Ethereum WETH/USDC 0.30% · 9 checks over 1h 23m · blocks 26168526–26168941');
  assert.equal(fees.prediction.question, 'Traders paid fees through this claim’s range during the 83 minutes. Where is the claim’s part of them at the end?');
  assert.deepEqual(labels(fees.prediction), ['Set apart, waiting for the owner to collect it.', 'Added to the claim, earning fees too.', 'In the owner’s wallet, paid as it was earned.']);
  assert.equal(fees.prediction.correct, 'apart'); assert.equal(fees.prediction.listed, undefined);
  assert.equal(fees.finding, 'Set apart. In these 83 minutes the claim earned 0.1127 USDC and 0.000897 WETH, worth $2.36. They are kept beside the claim, in the tokens traders paid, until the owner collects them. Fees from before the first check were still waiting too: 0.4119 USDC and 0.001158 WETH.');
  assert.deepEqual([fmt(usdc(last.earned0), 4), fmt(weth(last.earned1), 6), usd(last.feesUSD)], ['0.1127', '0.000897', '$2.36']);
  assert.deepEqual([fmt(usdc(start.fees.collectable0Raw), 4), fmt(weth(start.fees.collectable1Raw), 6)], ['0.4119', '0.001158']);
  assert.deepEqual(fees.prediction.notes, {
    added: '“Added to the claim” would be true in Uniswap v2. There fees join the pool and every share grows with them. In v3 each claim has its own range, and its fees are kept apart from it.',
    wallet: '“In the owner’s wallet”: nothing reaches a wallet until the owner sends a transaction to collect it, and pays gas for that.',
  });
  // The line under the figure says what was read at each check, and no more.
  assert.equal(fees.figure.note, 'At the second and third checks, 20 minutes in, the claim had earned nothing. By the fourth, ten minutes later, it had earned $2.12 of its $2.36. Fees come with trades, not with time.');
  assert.deepEqual([all[1], all[2]].map(view => view.earned0 + view.earned1), [0n, 0n]);
  assert.equal(Math.floor(all[2].durationSeconds / 60), 20); assert.equal(Math.floor((all[3].durationSeconds - all[2].durationSeconds) / 60), 10); assert.equal(usd(all[3].feesUSD), '$2.12');
  assert.doesNotMatch(JSON.stringify(fees), /did not move/);
  // Two tiles: what the claim holds, and what waits beside it, new and old apart.
  assert.equal(fees.figure.kind, 'chart'); assert.equal(fees.figure.start, 8); assert.equal(fees.figure.until, undefined); assert.equal(fees.figure.wide, true);
  assert.deepEqual(fees.figure.tiles(last), [
    ['The claim', '10.6231 WETH + 21,196.37 USDC', 'Worth $47,788.39'],
    ['Waiting to be collected', 'Since the first check: 0.1127 USDC + 0.000897 WETH, $2.36', 'From before it: 0.4119 USDC + 0.001158 WETH'],
  ]);
  assert.equal(fees.figure.tiles(first)[1][1], 'Since the first check: 0.0000 USDC + 0.000000 WETH, $0.00');
  // The collectable balance at the end is the old amount plus the new one, to within the record's one base unit of rounding.
  const end = last.point.snapshot.fees, grown = [BigInt(end.collectable0Raw) - BigInt(start.fees.collectable0Raw), BigInt(end.collectable1Raw) - BigInt(start.fees.collectable1Raw)];
  assert.deepEqual(grown.map(String), raw[0].validation.collectDeltaRaw); assert.deepEqual([grown[0] - last.earned0, grown[1] - last.earned1].map(String), raw[0].validation.roundingDeltaRaw);
  assert.deepEqual([fmt(usdc(end.collectable0Raw), 4), fmt(weth(end.collectable1Raw), 6)], ['0.5246', '0.002055']);
  assert.equal(fees.applicationLabel, 'Collect, or leave them waiting');
  assert.equal(fees.applicationContext, 'Picture a twin of this claim: the same range and the same liquidity. Its owner collected the fees into a wallet. This owner left them waiting. The next swap trades through both.');
  assert.equal(fees.application.question, 'Which claim earns more from that swap?');
  assert.deepEqual(labels(fees.application), ['The one whose fees were collected.', 'The one whose fees are still waiting.', 'Both earn the same.']);
  assert.equal(fees.application.correct, 'same'); assert.equal(fees.application.listed, undefined);
  assert.deepEqual(fees.application.feedback, {
    same: 'Both earn the same. A claim’s share of a swap’s fee comes from its liquidity, and the two have the same liquidity. Fees that wait beside a claim are not part of it, so they earn nothing there. Collecting them takes nothing from the claim either. For fees to earn fees, an owner has to add them to the claim, and pay gas to do it.',
    waiting: 'That would be true if waiting fees joined the claim. They are kept beside it. This claim’s liquidity is the same at all nine checks, with $2.36 of new fees waiting at the last.',
    collected: 'Collecting moves the waiting tokens to a wallet. It changes nothing in the claim, so the swap pays both the same.',
  });
  assert.equal(fees.hint, 'What sets a claim’s share of a swap’s fee: its liquidity, or the fees it has already earned?');
  assert.equal(fees.accomplishment, 'You saw a real claim’s fees wait beside it, in tokens, until someone collects them.');
  assert.deepEqual(fees.deeper, [
    'The fees are counted in tokens. Their dollar value moves with ETH: the 0.000897 WETH is worth $2.24 at $2,503.22.',
    'Against holding its starting tokens this claim ended $0.09 behind before fees and $2.27 ahead with them, before costs. Lesson 3 makes that comparison on the other claim.',
    'The record starts at its first check. It does not show when the claim was opened or what its owner put in.',
  ]);
  assert.deepEqual([usd(weth(last.earned1) * last.price), usd(-last.principalGapUSD), usd(last.gapUSD)], ['$2.24', '$0.09', '$2.27']);
  // The question no longer holds “the same amount traded” still, and makes no claim about a yearly rate.
  assert.doesNotMatch(JSON.stringify(fees), /same amount is traded|APY/);
});

test('lesson 2 says what position #1375047 holds just under the upper end of its range, and where a claim of ETH alone has to sit', () => {
  const [first, second, third] = views(returning), start = first.point.snapshot;
  assert.equal(tokens.intro, 'A second real claim in the same pool, Uniswap’s position #1375047. Its range is wide, from $1,399.74 to $2,675.81. At the first check ETH is at $2,664.08, just under the upper end.');
  assert.deepEqual(tokens.setup, {
    title: 'The recorded claim',
    facts: [['The claim’s range', '$1,399.74 to $2,675.81, which is $1,276.07 wide'], ['ETH at the first check', '$2,664.08, which is $11.73 under the upper end'], ['The claim is worth', '$5,022.44']],
    action: 'Over the first four hours, on 29 September 2026, ETH slips to $2,660.33 and then rises past the upper end to $2,682.16.',
    assumptions: 'WETH is ETH in token form and is worth the same. USDC is counted at $1.',
  });
  assert.deepEqual([usd(first.range.upperPrice - first.range.lowerPrice), usd(first.range.upperPrice - first.price), usd(first.principalUSD)], ['$1,276.07', '$11.73', '$5,022.44']);
  assert.equal(new Date(start.block.timestamp * 1000).toISOString().slice(0, 10), '2026-09-29'); assert.equal(Math.floor(third.durationSeconds / 3600), 4);
  assert.equal(tokens.source, 'Uniswap v3 position #1375047 · Ethereum WETH/USDC 0.30% · 17 checks over 33h 28m · blocks 26080000–26090000');
  assert.equal(tokens.prediction.question, 'ETH is at $2,664.08, just under the upper end of the claim’s range. What does the claim hold?');
  assert.deepEqual(labels(tokens.prediction), ['Almost all USDC.', 'About half USDC and half WETH, by value.', 'Almost all WETH.']);
  assert.equal(tokens.prediction.correct, 'usdc');
  assert.equal(tokens.finding, 'Almost all USDC: 4,982.69 USDC and 0.0149 WETH. The WETH is $39.75 of the claim’s $5,022.44. As ETH rises through a range, traders buy the claim’s WETH and pay for it in USDC. ETH has only $11.73 of this range left to climb, so there is little WETH for them to buy.');
  assert.deepEqual([fmt(usdc(start.principal.amount0Raw), 2), fmt(weth(start.principal.amount1Raw), 4), usd(weth(start.principal.amount1Raw) * first.price)], ['4,982.69', '0.0149', '$39.75']);
  // The outcome says what a rising price does. It says nothing of a history the record does not hold.
  assert.doesNotMatch(tokens.finding, /already|sold/);
  assert.deepEqual(tokens.prediction.notes, {
    half: '“About half and half” would be true near $1,935, far down inside this range. A 50/50 pool such as Uniswap v2 holds equal values of both tokens at every price. A claim with a range does that at one price only.',
    weth: '“Almost all WETH” would be true at the other end. Near $1,399.74 the claim would have bought WETH all the way down and would hold little else.',
  });
  // Equal values of both tokens sit at the geometric middle of a range: the site's model agrees.
  const middle = Math.sqrt(first.range.lowerPrice * first.range.upperPrice);
  const even = calculateRange({ investment: 5000, initialPrice: middle, futurePrice: middle, lowerPrice: first.range.lowerPrice, upperPrice: first.range.upperPrice, fees: 0, fullRangeFees: 0 });
  assert.ok(Math.abs(even.pooled.eth * middle - even.pooled.usdc) < 1e-6); assert.equal('$' + fmt(middle, 0), '$1,935');
  assert.equal(tokens.figure.kind, 'range'); assert.equal(tokens.figure.caption, 'ETH at the first check: $2,664.08');
  assert.equal(tokens.figure.key, 'Band: the claim’s range. Marker: ETH at the first check.');
  assert.deepEqual(tokens.figure.table, { head: ['Check', 'ETH', 'Against the range', 'The claim holds'], rows: [
    ['1', '$2,664.08', 'inside', '4,982.69 USDC + 0.0149 WETH'], ['2', '$2,660.33', 'inside', '4,969.94 USDC + 0.0197 WETH'], ['3', '$2,682.16', 'above', '5,022.53 USDC']] });
  assert.deepEqual([first, second, third].map(view => view.state), ['inside', 'inside', 'above']); assert.equal(third.principal.amount1, 0n);
  assert.equal(tokens.figure.note, 'ETH slipped $3.75 and the claim bought a little WETH. Then ETH rose past the upper end, and the claim sold all of it.');
  assert.equal(usd(first.price - second.price), '$3.75'); assert.ok(second.principal.amount1 > first.principal.amount1);
  assert.equal(tokens.applicationLabel, 'A claim opened with one token');
  assert.equal(tokens.applicationContext, 'Another owner has only ETH, and wants to open a claim in this pool without first swapping any of it for USDC. ETH is at $2,664.08.');
  assert.equal(tokens.application.question, 'Where does that claim’s range have to be?');
  assert.deepEqual(labels(tokens.application), ['All of it above $2,664.08.', 'All of it below $2,664.08.', 'Around $2,664.08, with some on each side.']);
  assert.equal(tokens.application.correct, 'above');
  assert.deepEqual(tokens.application.feedback, {
    above: 'Above. A claim holds WETH for the part of its range above the price and USDC for the part below, so a claim of WETH alone has its whole range above the price. It earns nothing until ETH rises into the range. From there traders buy its WETH on the way up, and past the upper end it is all USDC. Uniswap calls this a range order: the owner sells their ETH between two prices they chose, and earns fees while it happens. If ETH comes back down through the range before they withdraw, the claim buys the WETH back.',
    below: 'A range below the price is the part a claim covers with USDC. It is what buys WETH if ETH falls. The claim in this lesson is nearly that: its range ends $11.73 above the price, and it is 99.2% USDC.',
    around: 'The part of a range below the price takes USDC. This owner would have to swap some ETH first to fill it.',
  });
  assert.equal(fmt(usdc(start.principal.amount0Raw) / first.principalUSD * 100, 1), '99.2');
  assert.equal(tokens.hint, 'As ETH rises through a range, which token does the claim give up?');
  assert.equal(tokens.accomplishment, 'You saw the price’s place in a range set what a real claim holds.');
  assert.deepEqual(tokens.deeper, ['The record starts at its first check. It does not show when the claim was opened, or why its range was placed here.']);
  // The answer's first link opens the lab on the case the question describes: one ETH, all of it above the price.
  assert.deepEqual(tokens.answer.links.map(link => link.text), ['Try an ETH-only range in the lab ↗', 'Inspect the tokens at the first check ↗']);
  assert.deepEqual([fees.answer.title, tokens.answer.title, fees.answer.figure, tokens.answer.closing], ['Look closer', 'Look closer', undefined, undefined]);
  // Lesson 1's two links show two true numbers for one claim at one block: every fee waiting there, and the part earned in the 83 minutes.
  assert.deepEqual(fees.answer.links.map(link => [link.text, link.href]), [['See all the fees waiting at the last check ↗', 'liquidity.html#example=position-fees'], ['See when the fees were earned ↗', 'liquidity.html#historical-case']]);
  const [lab, inspect] = tokens.answer.links.map(link => link.href);
  // The lesson reads the first check, so its Inspect link opens there.
  assert.ok(lab.startsWith('liquidity.html?from=claim-tokens#scenario=')); assert.equal(inspect, 'liquidity.html#historical-case=range-return&check=1');
  const order = rangeFromHash(lab.slice(lab.indexOf('#')));
  assert.deepEqual([order.investment, order.initialPrice, order.lowerPrice, order.upperPrice], [first.price, first.price, 2700, 3000]);
  const at = price => calculateRange({ ...order, futurePrice: price }).pooled;
  assert.deepEqual([at(first.price).usdc, fmt(at(first.price).eth, 4)], [0, '1.0000']);
  assert.equal(fmt(at(2850).eth, 4) + ' ETH + ' + fmt(at(2850).usdc, 2) + ' USDC', '0.4803 ETH + 1,441.76 USDC');
  assert.deepEqual([at(3050).eth, fmt(at(3050).usdc, 2)], [0, '2,846.05']);
});

test('lesson 3 sets the same claim against holding at the seventh check, then asks about the step where only the price moves', () => {
  const all = views(returning), first = all[0], seventh = all[6], eighth = all[7], ninth = all[8], last = all.at(-1);
  assert.equal(all.length, 17); assert.equal(last.durationSeconds, 120468);
  assert.equal(holding.intro, 'The same claim over 33 hours, on 29 and 30 September 2026. Compare it with holding: the tokens it had at the first check, kept in a wallet.');
  assert.equal(new Date(last.point.snapshot.block.timestamp * 1000).toISOString().slice(0, 10), '2026-09-30');
  assert.deepEqual(holding.setup, {
    title: 'The recorded claim',
    facts: [['The claim at the first check', '4,982.69 USDC + 0.0149 WETH, worth $5,022.44'], ['Its range', '$1,399.74 to $2,675.81'], ['ETH', '$2,664.08']],
    action: 'ETH rises above the range, comes back inside it, and leaves it again.',
    assumptions: 'The owner leaves the claim untouched. Holding means the same 4,982.69 USDC and 0.0149 WETH in a wallet. Costs are left out until the end.',
  });
  assert.equal(holding.source, tokens.source);
  assert.equal(holding.prediction.question, 'By the seventh check, twelve and a half hours in, ETH has risen to $2,719.90, above the claim’s range. Leave fees out. Against holding, is the claim worth less, the same, or more?');
  assert.deepEqual(labels(holding.prediction), ['Less than holding.', 'The same as holding.', 'More than holding.']);
  assert.equal(holding.prediction.correct, 'less'); assert.equal(holding.prediction.listed, true);
  assert.ok(Math.abs(seventh.durationSeconds / 3600 - 12.5) < .1); assert.equal(seventh.state, 'above'); assert.ok(seventh.principalGapUSD < 0);
  assert.equal(holding.finding, 'Less, by $0.75. Between $2,664.08 and the upper end of its range the claim sold all the WETH it had, 0.0149, at about $2,670 each. Above the range it is 5,022.53 USDC. Holding still has the WETH, worth $2,719.90 each now, and comes to $5,023.27. The gap is cents because the claim had so little WETH to sell. Its fees so far are $0.23, all earned in the 4 hours 7 minutes ETH spent inside the range. With them the claim is $0.51 behind.');
  assert.deepEqual([usd(-seventh.principalGapUSD), usd(seventh.holdingUSD), usd(seventh.feesUSD), usd(-seventh.gapUSD), fmt(usdc(seventh.principal.amount0), 2)], ['$0.75', '$5,023.27', '$0.23', '$0.51', '5,022.53']);
  // What the claim took in for its WETH, per WETH, to the nearest ten dollars.
  const each = (usdc(seventh.principal.amount0) - usdc(first.principal.amount0)) / weth(first.principal.amount1);
  assert.equal(usd(each), '$2,669.94'); assert.equal(seventh.secondsInRange, 4 * 3600 + 7 * 60 + 36);
  // Holding is the first check's tokens at the seventh check's price.
  assert.ok(Math.abs(seventh.holdingUSD - (usdc(first.principal.amount0) + weth(first.principal.amount1) * seventh.price)) < 1e-9);
  assert.deepEqual(holding.prediction.notes, {
    same: '“The same”: close. It is $0.75 on $5,022. Holding kept 0.0149 WETH that the claim sold near $2,670, and ETH went on to $2,719.90.',
    more: '“More”: before fees a claim is never ahead of holding. It sells ETH as the price rises and buys it as the price falls. This one sold its WETH near $2,670, and ETH went on to $2,719.90.',
  });
  for (const view of all) assert.ok(view.principalGapUSD <= 1e-9, 'before fees the claim is never ahead of holding');
  // The figure stops at the seventh check until the question is answered. Its tiles follow the chosen check.
  assert.deepEqual([holding.figure.kind, holding.figure.start, holding.figure.until, holding.figure.locked], ['chart', 6, 6, 'Checks 8 to 17 open with your answer below.']);
  assert.deepEqual(holding.figure.tiles(seventh), [
    ['Holding', '$5,023.27', '4,982.69 USDC + 0.0149 WETH in a wallet'],
    ['The claim with its fees', '$5,022.76', '5,022.53 USDC + $0.23 of fees'],
    ['The claim against holding', '$0.51 behind', 'Before fees: $0.75 behind'],
  ]);
  assert.deepEqual(holding.figure.tiles(first).map(tile => tile[1]), ['$5,022.44', '$5,022.44', 'Level']); assert.equal(holding.figure.tiles(first)[2][2], 'Before fees: level');
  assert.deepEqual(holding.figure.tiles(all[1])[1], ['The claim with its fees', '$5,022.44', '4,969.94 USDC + 0.0197 WETH + $0.06 of fees']);
  // The question: seventh to eighth check. No time inside the range, no new fee tokens, and the lead changes hands.
  const step = periodIntervalView(returning, 7);
  assert.deepEqual([step.secondsInRange, step.earned0, step.earned1, step.durationSeconds], [0, 0n, 0n, 7524]);
  assert.deepEqual([eighth.state, eighth.principal.amount0, usd(eighth.price), usd(eighth.gapUSD)], ['above', seventh.principal.amount0, '$2,677.18', '$0.12']);
  // Ahead with its fees, behind without them: the fall alone does not put the claim ahead.
  assert.deepEqual([usd(eighth.feesUSD), usd(-eighth.principalGapUSD)], ['$0.23', '$0.11']);
  // Above the range the only WETH on the claim's side is in its fees, the same at both checks. The fall costs holding cents and those fees a tenth of one.
  assert.deepEqual([fmt(weth(seventh.earned1), 6), fmt(weth(eighth.earned1), 6), seventh.principal.amount1, eighth.principal.amount1], ['0.000025', '0.000025', 0n, 0n]);
  assert.ok(seventh.feesUSD - eighth.feesUSD < 0.002 && seventh.holdingUSD - eighth.holdingUSD > 0.6);
  assert.equal(holding.applicationLabel, 'ETH falls back');
  assert.equal(holding.applicationContext, 'With its fees the claim is $0.51 behind holding. Two hours later, at the eighth check, ETH has fallen to $2,677.18. It is still above the range, and no new fees have arrived.');
  assert.equal(holding.application.question, 'Against holding, does the claim fall further behind, stay $0.51 behind, or catch up?');
  assert.deepEqual(labels(holding.application), ['It falls further behind.', 'It stays $0.51 behind.', 'It catches up.']);
  assert.equal(holding.application.correct, 'catches'); assert.equal(holding.application.listed, true);
  assert.deepEqual(holding.application.feedback, {
    catches: 'It catches up, and goes past: $0.12 ahead of holding. Above its range the claim is the same 5,022.53 USDC at both checks, and its fees are the same. Holding’s 0.0149 WETH lost value as ETH fell from $2,719.90 to $2,677.18, so holding came down past the claim. The claim earned nothing in those two hours. It is ahead only because of the $0.23 of fees it already had: without them it would still be $0.11 behind.',
    further: 'A fall in ETH costs holding. It barely touches this claim: above its range the claim is 5,022.53 USDC, and the only WETH beside it is 0.000025 of fees. Holding has 0.0149 WETH. Holding came down past the claim, which is now $0.12 ahead.',
    stays: 'The claim does stay as it was: 5,022.53 USDC and $0.23 of fees. Holding does not. Its 0.0149 WETH lost value as ETH fell, and holding came down past the claim, which is now $0.12 ahead.',
  });
  assert.equal(holding.hint, 'Above its range the claim is all USDC. Which side still moves with ETH’s price?');
  assert.equal(holding.accomplishment, 'You saw a real claim fall behind holding, then pass it when ETH fell, thanks to fees it had already earned.');
  // With the answer: all seventeen checks, a note on the eighth and ninth, and the verdict for the whole record.
  assert.equal(holding.answer.title, 'All seventeen checks');
  assert.deepEqual([holding.answer.figure.kind, holding.answer.figure.start, holding.answer.figure.until, holding.answer.figure.marked], ['chart', 7, undefined, [7, 8]]);
  assert.equal(holding.answer.figure.note, 'At the eighth and ninth checks ETH was above the range both times. In between, the claim spent 45 minutes 24 seconds inside it and earned $0.02. ETH ended $10.65 higher, and that put holding a cent ahead again. The line between two dots is not the price’s path.');
  const next = periodIntervalView(returning, 8);
  assert.deepEqual([ninth.state, next.secondsInRange, usd(next.feesUSD), usd(ninth.price - eighth.price), usd(ninth.gapUSD)], ['above', 45 * 60 + 24, '$0.02', '$10.65', '−$0.01']);
  assert.equal(holding.answer.closing, 'Over the whole 33 hours the claim ends $0.28 behind holding before fees. Its fees are $0.45, so it ends $0.17 ahead, before costs. Eighteen cents of costs would have put it behind. The record holds no costs, so what the owner paid is not known.');
  assert.deepEqual([usd(-last.principalGapUSD), usd(last.feesUSD), usd(last.gapUSD)], ['$0.28', '$0.45', '$0.17']);
  // Seventeen cents would not have been enough: the lead is a little more than that.
  assert.ok(last.gapUSD > .17 && last.gapUSD < .18); assert.equal(last.gapUSD.toFixed(4), '0.1746');
  // The question is the step to the eighth check, so Inspect opens there. The lab link carries the lesson's name and asks for the 10% fall.
  assert.deepEqual(holding.answer.links.map(link => link.text), ['Inspect the step from the seventh check to the eighth ↗', 'What if ETH had fallen 10%? Try it in the lab ↗']);
  assert.equal(holding.answer.links[0].href, 'liquidity.html#historical-case=range-return&check=8');
  const tryFall = new URL(holding.answer.links[1].href, 'https://teren.sh/');
  assert.deepEqual([tryFall.pathname, readArrival(tryFall.search)], ['/liquidity.html', { lesson: 'period-vs-holding', lab: 'range', marked: true, search: '' }]);
  const scenario = rangeFromHash(tryFall.hash);
  assert.deepEqual(labPrompt('period-vs-holding', scenario), { label: 'From Compare with holding:', copy: 'Lower the future ETH price by 10%, to about $2,398. How far behind holding does your position finish?' });
  // The lab's answer to that prompt is the figure in the lesson's Go deeper.
  const fall = calculateRange({ ...scenario, futurePrice: 2398 });
  assert.ok(Math.abs(fall.holdValue - fall.lpBeforeFees - 48) < .5);
  assert.deepEqual([scenario.investment, scenario.initialPrice, scenario.lowerPrice, scenario.upperPrice], [first.principalUSD, first.price, first.range.lowerPrice, first.range.upperPrice]);
  assert.deepEqual(holding.deeper, [
    'If ETH rises from $2,688.49 the lead shrinks again. Holding has 0.0149 WETH, and the claim’s only WETH is 0.000066 of fees.',
    'This is one claim over 33 hours, and ETH was inside its range for just under 14 of them. It says nothing about the next 33 hours, or about a year.',
    'The gaps here are cents because ETH rose and this claim had almost no WETH to sell. Had ETH fallen 10% instead, the claim would have bought WETH all the way down and ended about $48 behind holding. That figure is from the site’s model, not from the record.',
    'The record starts at its first check. Holding means the tokens the claim had then, not what its owner first put in.',
  ]);
  assert.equal(last.secondsInRange, 13 * 3600 + 57 * 60 + 36); assert.equal(fmt(weth(last.earned1), 6), '0.000066');
  // The site's model, given the claim's start, gives the record's own gaps. Its 10% fall is the model's alone.
  const model = price => { const result = calculateRange({ ...scenario, futurePrice: price }); return result.holdValue - result.lpBeforeFees; };
  assert.deepEqual([usd(model(seventh.price)), usd(model(last.price)), usd(model(first.price * .9))], ['$0.75', '$0.28', '$47.69']);
});

test('a lesson opens only on the record its words describe', () => {
  assert.throws(() => appliedLesson('fees-over-time', returning), /requires its recorded position/);
  assert.throws(() => appliedLesson('claim-tokens', baseline), /requires its recorded position/);
  assert.throws(() => appliedLesson('unknown', baseline), /Choose a recorded-case lesson/);
  // The same position with other checks: the words about the seventh and eighth no longer hold.
  const shorter = { ...returning, points: returning.points.slice(0, 7) };
  assert.throws(() => appliedLesson('period-vs-holding', shorter));
  const moved = { ...returning, points: returning.points.map((point, index) => index === 7 ? returning.points[10] : point) };
  assert.throws(() => appliedLesson('period-vs-holding', moved), /no longer matches this lesson/);
  // Lesson 1 says the claim earned nothing at its second and third checks.
  const early = { ...baseline, points: baseline.points.map((point, index) => index === 1 ? baseline.points[4] : point) };
  assert.throws(() => appliedLesson('fees-over-time', early), /no longer matches this lesson/);
  for (const item of APPLIED_LESSONS) assert.equal(REPLAY_CASES.find(entry => entry.id === item.caseId).file, item.caseId === 'in-range' ? 'uniswap-v3-position-period.json' : 'uniswap-v3-position-range-return.json');
});

test('recorded-case routes are explicit, and lesson 2’s old address opens the lesson that replaced it', () => {
  const opens = hash => lessonFromLink('learn.html', hash);
  for (const id of APPLIED_IDS) assert.equal(opens('#applied=' + id), 'learn.html#applied=' + id);
  assert.deepEqual(APPLIED_IDS, ['fees-over-time', 'claim-tokens', 'period-vs-holding']);
  assert.equal(opens('#applied=between-samples'), 'learn.html#applied=claim-tokens'); assert.equal(currentAppliedId('between-samples'), 'claim-tokens'); assert.equal(currentAppliedId('fees-over-time'), 'fees-over-time');
  for (const hash of ['', '#applied=unknown', '#applied=fees-over-time&applied=claim-tokens', '#applied=fees-over-time&lesson=swap-impact', '#applied=toString']) assert.equal(opens(hash), null);
});

test('progress has its own key, keeps finished lessons finished and drops answers to the old questions', () => {
  // A record saved before this release: two questions a lesson, and lesson 2 under its old address.
  const old = { version: 1, completed: ['fees-over-time', 'between-samples', 'between-samples', 'unknown'], drafts: {
    'fees-over-time': { prediction: 'earned', answer: '2.36', reason: 'growth', application: 'same', revealed: true, checkpoint: 8, choiceSeed: 7, questionRevisions: { prediction: 1, reason: 1, application: 1 } },
    'between-samples': { prediction: 'possible', reason: 'returned', application: 'edge-placement', revealed: true, checkpoint: 8 },
    'period-vs-holding': { prediction: 'two-values', application: 'smaller-lead', revealed: true, checkpoint: 99, questionRevisions: { prediction: 2, reason: 4, application: 3 } },
    unknown: { revealed: true },
  } };
  const clean = parseAppliedProgress(old);
  assert.deepEqual(clean.completed, ['fees-over-time', 'claim-tokens']);
  assert.deepEqual(clean.drafts['fees-over-time'], { prediction: '', application: '', revealed: false, checkpoint: 8, choiceSeed: 7, questionRevisions: { prediction: 2, application: 2 } });
  assert.deepEqual(clean.drafts['period-vs-holding'], { prediction: '', application: '', revealed: false, checkpoint: null, choiceSeed: null, questionRevisions: { prediction: 3, application: 4 } });
  assert.equal(clean.drafts['claim-tokens'], undefined); assert.equal(clean.drafts['between-samples'], undefined); assert.equal(clean.drafts.unknown, undefined);
  // Answers to today's questions survive a reload.
  for (const id of APPLIED_IDS) {
    const lesson = [fees, tokens, holding].find(item => item.id === id), draft = { ...freshAppliedDraft(id), prediction: lesson.prediction.correct, application: lesson.application.correct, revealed: true, checkpoint: 6 };
    assert.deepEqual(draft.questionRevisions, APPLIED_QUESTION_REVISIONS[id]);
    assert.deepEqual(parseAppliedProgress({ version: 1, completed: [id], drafts: { [id]: draft } }), { version: 1, completed: [id], drafts: { [id]: draft } });
  }
  assert.deepEqual(freshAppliedDraft('claim-tokens').questionRevisions, { prediction: 1, application: 1 });
  assert.deepEqual(parseAppliedProgress({ version: 99 }), emptyAppliedProgress());
  const map = new Map([['degenerator-learning-liquidity-v1', 'existing lessons'], ['defi-sandbox-v1', 'existing balances']]);
  const storage = { getItem: key => map.get(key) || null, setItem: (key, value) => map.set(key, value) };
  assert.equal(saveAppliedProgress(old, 'fees-over-time', () => storage), true); assert.deepEqual(readAppliedProgress(() => storage).progress, clean);
  assert.ok(map.has(APPLIED_KEY)); assert.equal(APPLIED_KEY, 'passiko-applied-liquidity-v1');
  assert.equal(map.get('degenerator-learning-liquidity-v1'), 'existing lessons'); assert.equal(map.get('defi-sandbox-v1'), 'existing balances');
  assert.equal(saveAppliedProgress(old, 'fees-over-time', () => ({ setItem() { throw Error('Full'); } })), false);
  assert.equal(readAppliedProgress(() => { throw Error('Blocked'); }).available, false);
  assert.deepEqual(readAppliedProgress(() => ({ getItem: () => '{broken' })).progress, emptyAppliedProgress());
});

test('bundled record loading shares requests, validates evidence and retries a failed response', async () => {
  let count = 0;
  const loader = createAppliedRecordLoader(async url => {
    count++; assert.ok(url.pathname.endsWith('/examples/uniswap-v3-position-period.json'));
    return { ok: true, text: async () => JSON.stringify(raw[0]) };
  });
  const [a, b] = await Promise.all([loader('in-range'), loader('in-range')]);
  assert.equal(count, 1); assert.deepEqual(a, baseline); assert.equal(a, b);
  await assert.rejects(loader('unknown'), /bundled historical/);
  let attempt = 0;
  const retry = createAppliedRecordLoader(async () => ++attempt === 1 ? { ok: false } : { ok: true, text: async () => JSON.stringify(raw[1]) });
  await assert.rejects(retry('range-return'), /Try again/); assert.deepEqual(await retry('range-return'), returning);
  const bad = createAppliedRecordLoader(async () => ({ ok: true, text: async () => JSON.stringify({ ...raw[0], validation: {} }) }));
  await assert.rejects(bad('in-range'), /summary differs/);
});

test('the page has one layout for the chapter: no numbered parts, no second question, no panels above a question', async () => {
  const html = await readFile(new URL('../public/learn.html', import.meta.url), 'utf8');
  const page = html.slice(html.indexOf('<article id="learn-applied"'), html.indexOf('</article>', html.indexOf('<article id="learn-applied"')));
  for (const id of ['applied-scene', 'applied-prediction-field', 'applied-reveal', 'applied-prediction-feedback', 'applied-setup', 'applied-source', 'applied-observe', 'applied-deeper', 'applied-deeper-copy',
    'applied-assessment-form', 'applied-application-label', 'applied-application-context', 'applied-application-question', 'applied-applications', 'applied-answer-evidence', 'applied-hint', 'applied-check',
    'applied-feedback', 'applied-continue', 'applied-next', 'applied-fresh', 'applied-load-status', 'applied-retry']) assert.equal(page.split('id="' + id + '"').length, 2, id);
  assert.doesNotMatch(page, /01 ·|02 ·|03 ·|applied-reason|applied-pitfall|applied-takeaway|applied-explanation|applied-primer|applied-comparison|applied-milestones|applied-handoffs|Check answers|exercise|type="number"/);
  assert.match(page, /<p class="learn-level">Uniswap v3 · Recorded case<\/p>/); assert.match(page, /Checked historical record/);
  assert.match(page, />Apply the idea</); assert.match(page, />Check answer →</); assert.match(page, />Try this lesson again ↻</);
  assert.match(html, /<h2 id="applied-course-title">Two real liquidity positions<\/h2>/);
  assert.match(html, /Two real positions: fees, tokens, then holding\. Open any lesson\./);
  assert.doesNotMatch(html, /fees, time and range exits|applied chapter|verified history|Open any exercise/i);
  // The essentials point at the chapter by its name.
  assert.match(html, new RegExp('<a href="where-fees-go">' + APPLIED_CHAPTER + ' →</a>'));
});

test('the guide describes the two later chapters as the page has them', async () => {
  const guide = await readFile(new URL('../docs/guide.md', import.meta.url), 'utf8');
  const section = name => { const from = guide.indexOf('\n## ' + name + '\n'); assert.notEqual(from, -1, name); return guide.slice(from, guide.indexOf('\n## ', from + 4)); };
  const recorded = section(APPLIED_CHAPTER), ranges = section('Choosing and managing a range');
  for (const lesson of APPLIED_LESSONS) assert.ok(recorded.includes('**' + lesson.short + '**'), lesson.short);
  for (const text of [recorded, ranges]) {
    assert.match(text, /one prediction inside the figure and one question after it/);
    assert.doesNotMatch(text, /exercise|three situations|follow-up|Both conceptual answers|\$1 LP-only|checkpoint|Explore this setup in Experiment|Experiment links|applied chapter/i);
  }
  assert.doesNotMatch(guide, /Applied learning: fees, time and range exits|Practical learning: choosing and managing a range/);
  // Both sections say where a checked answer leads. 1.72.17 dropped that from the range section in error.
  assert.match(ranges, /the first lesson opens each claim in the range lab at \$2,090.*The second opens Follow the fees.*The third opens the moved range\./);
  assert.match(recorded, /links open the same record in Inspect at the check the lesson is about\./);
});

test('the fee snapshot lesson 1 links to is the same claim at the record’s last block, with both of the lesson’s fee amounts in it', async () => {
  const snapshot = JSON.parse(await readFile(new URL('../public/examples/uniswap-v3-mainnet-fees.json', import.meta.url), 'utf8'));
  const end = baseline.points.at(-1).snapshot, start = baseline.points[0].snapshot, last = periodPointView(baseline, baseline.points.length - 1);
  assert.deepEqual([snapshot.tokenId, snapshot.block.number, snapshot.block.hash], [end.tokenId, end.block.number, end.block.hash]);
  assert.deepEqual(snapshot.fees, end.fees);
  // Waiting at the last check = waiting at the first + earned since, to the record's one base unit of rounding.
  const near = (a, b) => { const d = BigInt(a) - BigInt(b); return d >= -1n && d <= 1n; };
  assert.ok(near(snapshot.fees.collectable0Raw, BigInt(start.fees.collectable0Raw) + last.earned0));
  assert.ok(near(snapshot.fees.collectable1Raw, BigInt(start.fees.collectable1Raw) + last.earned1));
});

test('a replay link can name a check, and every route still reads it as the replay', () => {
  assert.equal(replayHash('range-return', 8), '#historical-case=range-return&check=8');
  assert.equal(replayHash('in-range', 1), '#historical-case&check=1');
  assert.equal(replayHash('range-return'), '#historical-case=range-return');
  for (const [hash, id, check] of [['#historical-case=range-return&check=8', 'range-return', 8], ['#historical-case&check=1', 'in-range', 1],
    ['#historical-case=one-week&check=12', 'one-week', 12], ['#historical-case=range-return', 'range-return', null], ['#historical-case', 'in-range', null]]) {
    assert.deepEqual([replayCaseFromHash(hash).id, replayCheckFromHash(hash), isReplayHash(hash), workspaceFromHash(hash), isLiquidityEntry(hash)], [id, check, true, 'replay', true], hash);
  }
  // Anything that is not one whole number from 1 to 99 at the end is not a check, and the case is then unknown.
  for (const hash of ['#historical-case=range-return&check=0', '#historical-case=range-return&check=100', '#historical-case=range-return&check=8&x=1', '#historical-case=range-return&check=-1', '#historical-case=range-return&check=1.5']) {
    assert.deepEqual([replayCheckFromHash(hash), replayCaseFromHash(hash)], [null, null], hash);
  }
  assert.equal(isReplayHash('#example=position-fees'), false);
});
