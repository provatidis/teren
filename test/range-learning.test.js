import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { MANAGEMENT_IDS, managementCase, checkManagementUnderstanding } from '../public/models/range-decisions.js';
import { MANAGEMENT_LESSONS, managementFigure, managementAnswerEvidence, whoEarnsFees } from '../public/learning/choosing-ranges.js';
import { managementLessonFromHash } from '../public/lib/management-links.js';
import { MANAGEMENT_KEY, MANAGEMENT_QUESTION_REVISIONS, emptyManagementProgress, freshManagementDraft, parseManagementProgress, readManagementProgress, saveManagementProgress } from '../public/data/management-progress.js';
import { POOL_PITFALLS } from '../public/learning/pool-pitfalls.js';
import { LESSONS } from '../public/learning/liquidity-essentials.js';
import { LESSON_IDS } from '../public/models/lesson-experiments.js';
import { rangeFromHash } from '../public/lib/range-links.js';
import { rangePositionState } from '../public/lib/liquidity-scene-state.js';
import { fmt, usd } from '../public/lib/format.js';
import { readArrival, feesPrompt } from '../public/lib/lesson-arrival.js';
import { widthFlowFromHash } from '../public/lib/width-flow-links.js';
import { calculateFeeFlow } from '../public/models/range-fee-flow-v2.js';
import { validateMatchedComparison } from '../public/data/matched-comparison.js';
import { matchedChartSeries } from '../public/lib/matched-comparison.js';

const lesson = id => MANAGEMENT_LESSONS.find(item => item.id === id);
const close = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-9, message + ': ' + actual + ' against ' + expected);
const stateAt = (input, price) => rangePositionState(input, price).result;

test('two claims of the same budget: the narrow one has more liquidity, and the same multiple is in its fees, its trades and its gap', () => {
  const width = managementCase('range-width'), { narrow, wide } = width.start;
  assert.equal(narrow.investment, 5000); assert.equal(wide.investment, 5000);
  assert.equal(narrow.initialPrice, 2000); assert.equal(width.start.price, 2000); assert.equal(width.moved.price, 2090);
  assert.deepEqual([narrow.lowerPrice, narrow.upperPrice, wide.lowerPrice, wide.upperPrice], [1900, 2100, 1500, 2500]);
  assert.notDeepEqual(narrow.initial, wide.initial, 'Equal budgets must not become identical starting tokens.');
  // One number, three times: liquidity, ETH sold on the way up, and the gap to holding.
  assert.equal(width.feeRatio, narrow.liquidity / wide.liquidity);
  close(width.sold.narrow / width.sold.wide, width.feeRatio, 'ETH sold');
  close(width.gaps.narrow / width.gaps.wide, width.feeRatio, 'gap to holding');
  assert.equal(usd(width.feeRatio), '$4.85'); assert.equal(fmt(width.feeRatio, 3), '4.847');
  assert.deepEqual([usd(width.gaps.narrow), usd(width.gaps.wide)], ['$50.10', '$10.34']);
  assert.deepEqual([fmt(width.sold.narrow, 2), fmt(width.sold.wide, 2)], ['1.10', '0.23']);
  // Each gap is against that claim's own starting tokens.
  for (const key of ['narrow', 'wide']) {
    const moved = width.moved[key], begun = width.start[key];
    assert.equal(moved.state, 'inside');
    close(moved.holdValue, begun.pooled.eth * 2090 + begun.pooled.usdc, key + ' holding');
    close(width.gaps[key], moved.holdValue - moved.lpBeforeFees, key + ' gap');
  }
  // Where each claim stops: the narrow one is out of ETH at its upper end, the wider one still trades.
  assert.equal(stateAt(narrow, 2100).pooled.eth, 0); assert.equal(stateAt(wide, 2100).state, 'inside'); assert.equal(stateAt(wide, 2500).pooled.eth, 0);
});

test('the figure says who earns the fee on a swap at each price', () => {
  const { narrow, wide } = managementCase('range-width').start;
  const at = price => whoEarnsFees([narrow, wide].map(input => stateAt(input, price).state));
  assert.equal(at(2000), 'Both claims. The narrow one earns $4.85 for each $1 the wider one earns.');
  assert.equal(at(2090), at(2000));
  for (const price of [2300, 1700]) assert.equal(at(price), 'Only the wider claim.');
  for (const price of [2800, 1200]) assert.equal(at(price), 'Neither claim.');
  for (const price of [1900, 2100, 1500, 2500]) assert.match(at(price), /^At the end of a range/);
  const figure = managementFigure('range-width');
  assert.deepEqual(figure.shortcuts.map(item => item.label), ['Start · $2,000', 'Inside both · $2,090', 'Above the narrow range · $2,300', 'Below the narrow range · $1,700', 'Outside both · $2,800']);
  assert.deepEqual([figure.min, figure.max, figure.start, figure.target], [1200, 2800, 2000, 2000]);
  // The shortcuts are what they say they are.
  const states = figure.shortcuts.map(({ value }) => figure.rows.map(row => stateAt(row.input, value).state));
  assert.deepEqual(states, [['inside', 'inside'], ['inside', 'inside'], ['above', 'inside'], ['below', 'inside'], ['above', 'above']]);
  assert.equal(figure.line.label, 'Who earns fees on a swap here?');
});

test('twelve times the trading at a sixth of the fee is twice the fees, and twice the liquidity halves a share', () => {
  const tiers = managementCase('fee-tiers');
  assert.equal(tiers.volumes[0] / tiers.volumes[1], 12); close(tiers.rates[1] / tiers.rates[0], 6, 'fee multiple');
  assert.deepEqual(tiers.poolFees, [12000, 6000]); assert.deepEqual(tiers.fees, [12, 6]); assert.equal(tiers.activeShare, .001);
  // Pool B pays as much as pool A with a sixth of pool A's trading. On this day it has a twelfth.
  close(tiers.volumes[0] / 6 * tiers.rates[1], tiers.volumes[0] * tiers.rates[0], 'the sixth');
  const { yesterday, today, deposit } = tiers.competition;
  assert.equal(deposit, 5000); assert.equal(yesterday.income, 12); close(yesterday.apr, 87.6, 'fee APR');
  assert.equal(today.share, yesterday.share / 2); assert.equal(today.income, 6);
  assert.equal(tiers.prediction, 'pool-a'); assert.equal(tiers.application, 'less');
  const { evidence } = managementFigure('fee-tiers');
  assert.deepEqual(evidence.rows, [['Pool A · 0.05% fee', '$24 million traded → $12,000 in fees'], ['Pool B · 0.30% fee', '$2 million traded → $6,000 in fees']]);
  assert.deepEqual(evidence.comparison.rows, [{ label: 'In pool A', value: 12 }, { label: 'In pool B', value: 6 }]);
  assert.match(evidence.note, /made up for the example/);
});

test('the fee-tier lesson hands its question to Follow the fees, and the lab’s prompt says how its case differs', () => {
  const evidence = managementAnswerEvidence('fee-tiers');
  assert.deepEqual([evidence.title, evidence.explore.map(link => link.text)], ['Look closer', ['Double the other liquidity in the lab ↗']]);
  const link = new URL(evidence.explore[0].href, 'https://teren.sh/');
  assert.deepEqual([link.pathname, readArrival(link.search)], ['/liquidity.html', { lesson: 'fee-tiers', lab: 'fees', marked: true, search: '' }]);
  // The link opens the fee view at the starting price, where both of the lab's ranges earn.
  const { inputs, flow } = widthFlowFromHash(link.hash);
  assert.deepEqual([inputs.futurePrice, inputs.initialPrice, flow.enabled, flow.batches.length], [2000, 2000, true, 0]);
  assert.deepEqual(feesPrompt('fee-tiers'), { label: 'From Fee tiers and APR:',
    copy: 'Keep the trading the same and double the other LPs’ capital. What happens to your share of the fees?',
    more: 'In the lesson all the liquidity doubled, so your share halved. Here only the other LPs’ capital doubles, so it falls a little less than half.' });
  for (const lesson of [1, 6, 'period-vs-holding', 'range-width', null, undefined]) assert.equal(feesPrompt(lesson), null, String(lesson));
  // “A little less than half”, checked in the lab’s own model for both of its ranges.
  const shares = competition => calculateFeeFlow(inputs, { ...flow, competition }).quote.ranges.map(range => range.share);
  const before = shares(flow.competition), after = shares(flow.competition * 2);
  for (const index of [0, 1]) { assert.ok(before[index] > 0); assert.ok(after[index] > before[index] / 2 && after[index] < before[index] * .52, String(index)); }
});

test('the real week in lesson 1’s Go deeper is what the record holds', async () => {
  const lesson = MANAGEMENT_LESSONS.find(item => item.id === 'range-width');
  assert.equal(lesson.deeper.at(-1), 'In one recorded week, the narrower of two real ranges in the same pool earned more dollars in fees and less for each dollar put in. It was inside its range for 40 hours of the seven days. The two started with different token mixes, so the record does not isolate width.');
  assert.deepEqual(lesson.sources.at(-1), { title: 'Teren: two real ranges over the same week', url: 'liquidity.html#fee-comparison' });
  const comparison = validateMatchedComparison(JSON.parse(await readFile(new URL('../public/examples/uniswap-v3-matched-week.json', import.meta.url), 'utf8')));
  const [a, b] = matchedChartSeries(comparison).map(series => ({ first: series.points[0], last: series.points.at(-1) }));
  const span = view => view.range.upperPrice - view.range.lowerPrice, ethShare = view => Number(view.principal.amount1) / 1e18 * view.price / view.principalUSD;
  assert.ok(span(a.last) < span(b.last));
  assert.ok(a.last.feesUSD > b.last.feesUSD && a.last.feePercent < b.last.feePercent);
  assert.deepEqual([usd(a.last.feesUSD), usd(b.last.feesUSD), a.last.feePercent.toFixed(3), b.last.feePercent.toFixed(3)], ['$39.47', '$18.83', '0.184', '0.376']);
  assert.deepEqual([a.last.durationSeconds, Math.round(a.last.secondsInRange / 3600), b.last.secondsInRange], [7 * 86400, 40, 7 * 86400]);
  assert.ok(ethShare(a.first) > .9 && ethShare(b.first) < .15);
});

test('a claim below its range is ETH only and falls as fast as ETH; above it is USDC only and does not move', () => {
  const exit = managementCase('range-management');
  assert.deepEqual(exit.prices, [1600, 1400]);
  assert.deepEqual(exit.first.pooled, exit.second.pooled); assert.equal(exit.second.pooled.usdc, 0);
  assert.equal(fmt(exit.second.pooled.eth, 4), '2.5709');
  close(exit.second.lpBeforeFees / exit.first.lpBeforeFees, 1400 / 1600, 'the same fall');
  assert.deepEqual([usd(exit.first.lpBeforeFees), usd(exit.second.lpBeforeFees)], ['$4,113.47', '$3,599.29']);
  assert.deepEqual(exit.above.map(claim => claim.futurePrice), [2400, 2800]);
  for (const claim of exit.above) { assert.equal(claim.pooled.eth, 0); assert.equal(fmt(claim.pooled.usdc, 2), '5,116.06'); }
  assert.equal(exit.above[0].lpBeforeFees, exit.above[1].lpBeforeFees);
  const figure = managementFigure('range-management');
  assert.deepEqual(figure.shortcuts.map(item => item.label), ['$1,600', 'Question · $1,400', 'Above · $2,400', 'Further above · $2,800', 'Back inside · $2,000']);
  assert.deepEqual([figure.start, figure.target, figure.amounts], [1600, 1400, true]);
  assert.equal(figure.rows.length, 1);
  assert.equal(rangePositionState(figure.rows[0].input, 1400).amounts, '2.5709 ETH');
  assert.equal(rangePositionState(figure.rows[0].input, 2000).amounts, '1.1889 ETH + 2,622.10 USDC');
  assert.equal(rangePositionState(figure.rows[0].input, 2400).amounts, '5,116.06 USDC');
});

test('moving a range sells at the move and again on the way up, with the cost counted once', () => {
  const { rebalance } = managementCase('range-management'), { before, moved, unchanged, cost, cashRemainder, path, lower } = rebalance;
  assert.equal(before.futurePrice, 1400); assert.equal(cost, 15);
  assert.ok(cashRemainder >= 0 && cashRemainder < .01);
  close(moved.investment + cost + cashRemainder, before.lpBeforeFees, 'what the move spends');
  assert.deepEqual([moved.initialPrice, moved.lowerPrice, moved.upperPrice, moved.futurePrice], [1400, 1260, 1540, 2000]);
  // The ETH swapped at the move pays the cost and the new range's USDC side.
  close(rebalance.sold, before.pooled.eth - moved.initial.eth, 'ETH sold at the move');
  close(rebalance.sold * 1400, moved.initial.usdc + cost + cashRemainder, 'what that ETH pays for');
  assert.equal(fmt(rebalance.sold, 2), '1.35');
  // The way back up, price by price.
  assert.deepEqual(path.map(step => step.price), [1400, 1540, 1800, 2000]);
  const [move, lastSold, tradesAgain, back] = path;
  assert.deepEqual(move.left.pooled, before.pooled); assert.deepEqual(move.moved.pooled, moved.initial);
  assert.equal(lastSold.moved.pooled.eth, 0); assert.deepEqual(lastSold.left.pooled, before.pooled);
  assert.equal(tradesAgain.left.state, 'lower-edge'); assert.deepEqual(tradesAgain.left.pooled, before.pooled);
  assert.ok(stateAt(unchanged, 1810).pooled.eth < before.pooled.eth, 'Above its lower end the claim left alone sells ETH again.');
  assert.deepEqual(back.left.pooled, back.left.initial); assert.equal(back.left.lpBeforeFees, 5000);
  for (const step of [lastSold, tradesAgain, back]) assert.equal(step.moved.lpBeforeFees, moved.lpBeforeFees, 'The moved claim holds only USDC above its range.');
  assert.deepEqual([usd(unchanged.lpBeforeFees), usd(moved.lpBeforeFees)], ['$5,000.00', '$3,667.48']);
  assert.deepEqual(path.map(step => usd(step.left.lpBeforeFees)), ['$3,599.29', '$3,959.21', '$4,627.65', '$5,000.00']);
  assert.equal(usd(move.moved.lpBeforeFees), '$3,584.28');
  // Another path: had ETH fallen on, the moved claim would have ended ahead.
  assert.equal(lower.price, 1200); close(lower.left.lpBeforeFees, before.pooled.eth * 1200, 'left alone at $1,200');
  assert.equal(usd(lower.moved.lpBeforeFees - lower.left.lpBeforeFees), '$74.29');
  // The answer's figure and lab link are this same pair of claims.
  const evidence = managementAnswerEvidence('range-management');
  assert.deepEqual(evidence.scene.rows.map(row => row.name), ['Left alone', 'Moved']);
  assert.deepEqual(evidence.scene.shortcuts.map(item => item.value), [1400, 1540, 1800, 2000]);
  assert.deepEqual(evidence.scene.rows.map(row => usd(stateAt(row.input, 2000).lpBeforeFees)), ['$5,000.00', '$3,667.48']);
  assert.equal(rangePositionState(evidence.scene.rows[1].input, 1400).amounts, '1.2176 ETH + 1,879.67 USDC');
  assert.equal(evidence.explore.length, 1); assert.equal(evidence.explore[0].text, 'Try the moved range in the lab ↗');
  assert.equal(new URL(evidence.explore[0].href, 'https://teren.sh/').search, '?from=range-management');
  const opened = rangeFromHash(evidence.explore[0].href.slice(evidence.explore[0].href.indexOf('#')));
  assert.deepEqual([opened.investment, opened.initialPrice, opened.futurePrice, opened.lowerPrice, opened.upperPrice, opened.fees], [moved.investment, 1400, 1400, 1260, 1540, 0]);
  assert.match(evidence.exploreNote, /not with the claim left alone/);
});

test('lesson 1’s answer shows both gaps and opens both claims in the lab at the question’s price', () => {
  const width = managementCase('range-width'), evidence = managementAnswerEvidence('range-width');
  assert.deepEqual(evidence.comparison.rows, [{ label: 'Narrow claim', value: width.gaps.narrow }, { label: 'Wider claim', value: width.gaps.wide }]);
  assert.deepEqual(evidence.explore.map(link => link.text), ['Open the narrow claim at $2,090 in the lab ↗', 'Open the wider claim at $2,090 in the lab ↗']);
  for (const [index, key] of ['narrow', 'wide'].entries()) {
    const href = evidence.explore[index].href, opened = rangeFromHash(href.slice(href.indexOf('#')));
    assert.equal(new URL(href, 'https://teren.sh/').search, '?from=range-width');
    assert.deepEqual([opened.futurePrice, opened.lowerPrice, opened.upperPrice, opened.fees, opened.fullRangeFees],
      [2090, width.start[key].lowerPrice, width.start[key].upperPrice, 0, 0]);
  }
});

test('each lesson asks one prediction and one question, with one right answer and feedback for every choice', () => {
  assert.deepEqual(MANAGEMENT_LESSONS.map(item => item.id), MANAGEMENT_IDS);
  for (const item of MANAGEMENT_LESSONS) {
    const result = managementCase(item.id);
    // One case per lesson: no situations, and no “why” question.
    for (const key of ['situations', 'reasoning', 'reasons', 'reasonFeedback', 'adds', 'pitfall', 'explanation']) assert.equal(item[key], undefined, item.id + ' ' + key);
    assert.equal(item.prediction.correct, result.prediction); assert.equal(item.application.correct, result.application);
    for (const question of [item.prediction, item.application]) {
      assert.equal(question.choices.length, 3, item.id);
      assert.equal(question.choices.filter(([value]) => value === question.correct).length, 1, item.id);
      assert.ok(question.question.endsWith('?'), item.id);
    }
    // A note for each prediction that differs from the outcome, and only for those.
    assert.deepEqual(Object.keys(item.prediction.notes).sort(), item.prediction.choices.map(([value]) => value).filter(value => value !== result.prediction).sort(), item.id);
    assert.deepEqual(Object.keys(item.application.feedback).sort(), item.application.choices.map(([value]) => value).sort(), item.id);
    for (const [value] of item.application.choices) assert.equal(checkManagementUnderstanding(item.id, value).passed, value === result.application);
    for (const value of ['', 'unknown', undefined]) assert.equal(checkManagementUnderstanding(item.id, value).passed, false);
    for (const key of ['title', 'short', 'intro', 'sceneTitle', 'finding', 'applicationLabel', 'applicationContext', 'hint', 'accomplishment']) assert.ok(item[key], item.id + ' ' + key);
    assert.ok(item.setup.facts.length >= 3 && item.setup.action && item.setup.assumptions, item.id);
    assert.ok(item.deeper.length >= 2 && item.sources.every(source => new URL(source.url, 'https://teren.sh/').protocol === 'https:'));
    assert.doesNotMatch(JSON.stringify([item, managementFigure(item.id), managementAnswerEvidence(item.id)]), /NaN|undefined|Infinity/);
    // The chapter uses the essentials' words. Source titles are other people's.
    assert.doesNotMatch(JSON.stringify({ ...item, sources: [] }), /\bposition|principal|shortfall|eligible|\bactive\b/i, item.id);
  }
  for (const id of ['unknown', null]) assert.throws(() => managementCase(id));
  assert.deepEqual(MANAGEMENT_LESSONS.map(item => item.title), ['Does a tighter range always win?', 'Does a higher fee pay you more?', 'What happens after a range exit?']);
});

test('the six questions read as agreed, and the text states the model’s numbers', () => {
  const width = lesson('range-width'), tiers = lesson('fee-tiers'), exit = lesson('range-management');
  const asked = item => [item.prediction.question, item.prediction.choices.map(([, label]) => label), item.applicationContext, item.application.question, item.application.choices.map(([, label]) => label)];
  assert.deepEqual(asked(width), [
    'A trader makes a small swap while ETH is at $2,000. The price stays inside both ranges. How is the swap’s fee split between the two claims?',
    ['The narrow claim earns more.', 'Both earn the same.', 'The wider claim earns more.'],
    'ETH rises from $2,000 to $2,090, still inside both ranges. Leave fees out, and compare each claim with holding the tokens it started with.',
    'Which claim is further behind holding?', ['The narrow claim.', 'The wider claim.', 'Both by the same amount.']]);
  assert.deepEqual(asked(tiers), [
    'Pool B charges six times as much on every swap. On this day twelve times as much is traded in pool A, and your share is the same in either. Where does your claim earn more?',
    ['In pool A.', 'In pool B.', 'The same in both.'],
    'Yesterday your claim earned $12 on $5,000. Kept up for a year, that is an 87.6% fee APR. Today the same swaps happen in pool A. Other people have added liquidity, and there is twice as much at the prices the swaps trade through. You have added nothing.',
    'Do you earn less, the same, or more?', ['Less than $12.', 'Exactly $12.', 'More than $12.']]);
  assert.deepEqual(asked(exit), [
    'ETH is at $1,600, already below your range. It falls again, to $1,400. What does your claim’s value do?',
    ['It falls as fast as ETH.', 'It falls, but more slowly than ETH.', 'It stays where it was.'],
    'ETH is at $1,400. Your claim holds 2.5709 ETH and earns nothing. You could leave it. Or you could move it: take the ETH out, pay $15 in costs, swap part of it for USDC, and put both into a new range around today’s price, $1,260–$1,540. Then ETH climbs back to $2,000. Leave fees out.',
    'How do the two claims compare at $2,000?', ['The one left alone is ahead by more than $15.', 'The one left alone is ahead by the $15 only.', 'The moved one is ahead.']]);
  // Only the less-or-more scale is listed as written.
  assert.deepEqual(MANAGEMENT_LESSONS.map(item => [item.prediction.listed === true, item.application.listed === true]), [[false, false], [false, true], [false, false]]);
  assert.equal(width.finding, 'The narrow claim earns more: $4.85 for every $1 the wider claim earns. A pool splits each swap’s fee by how much each claim has working at the price of the swap, not by how many dollars went in. The narrow claim spreads its $5,000 over fewer prices, so more of it works at each one.');
  assert.match(width.application.feedback.narrow, /^The narrow claim: \$50\.10 behind holding, against \$10\.34 for the wider one\. That is the same 4\.85 to 1 as the fees\..* 1\.10 ETH against 0\.23\. A larger share of the fees comes with a larger gap for those fees to cover\. And at \$2,100 .* trades on to \$2,500\.$/);
  assert.equal(tiers.finding, 'In pool A: $12, against $6 in pool B. Twelve times the trading at a sixth of the fee leaves pool A with twice the fees, $12,000 against $6,000, and 0.1% of each is yours. A higher fee pays more only while the trading stays.');
  assert.match(tiers.application.feedback.less, /^Less: \$6\. The pool collects the same \$12,000, now split over twice the liquidity, so your share falls from 0\.1% to 0\.05%\. The 87\.6% was a true account of yesterday\./);
  assert.equal(exit.finding, 'It falls as fast as ETH: from $4,113.47 to $3,599.29, the same 12.5%. Below your range the claim is 2.5709 ETH and nothing else. It has stopped trading. The ETH it holds has not stopped moving.');
  assert.equal(exit.takeaway, 'Above your range it is the other way round: the claim is 5,116.06 USDC at $2,400 and at $2,800 alike. Below your range you carry all of ETH’s fall. Above it you get none of its rise.');
  assert.match(exit.application.feedback['far-ahead'], /^By far more: \$5,000\.00 against \$3,667\.48\. The claim left alone keeps all 2\.5709 ETH until \$1,800,.* sold 1\.35 ETH at \$1,400 to pay the \$15 .* sold the rest by \$1,540,.* At \$1,200 it would have ended about \$74 ahead\.$/);
  assert.match(exit.application.feedback['cost-only'], /They end at \$3,667\.48 and \$5,000\.00\.$/);
  assert.match(exit.application.feedback['moved-ahead'], /holds 3,667\.48 USDC while ETH climbs on to \$2,000/);
});

test('what a lesson says before its question leaves that answer to the reader', () => {
  const before = item => [item.intro, item.setup.action, item.setup.assumptions, item.prediction.question, item.finding, ...Object.values(item.prediction.notes), item.takeaway || '', item.figureNote || ''];
  // Each pattern is the idea its question asks for.
  for (const copy of [...before(lesson('range-width')), ...[['inside', 'inside'], ['above', 'inside'], ['above', 'above']].map(whoEarnsFees)]) assert.doesNotMatch(copy, /holding|behind|gap/i, copy);
  for (const copy of before(lesson('fee-tiers'))) assert.doesNotMatch(copy, /twice the liquidity|added liquidity|APR|next day/i, copy);
  for (const copy of before(lesson('range-management'))) assert.doesNotMatch(copy, /sold|new range|ahead|\$1,540|\$15\b/i, copy);
  // And the figure that holds lesson 2's outcome is not part of the question.
  assert.equal(managementFigure('fee-tiers').kind, 'evidence');
});

test('management routes reject duplicates and mixed chapter fragments without hijacking older lessons',()=>{
  for(const id of MANAGEMENT_IDS)assert.equal(managementLessonFromHash('#manage='+id),id);
  for(const hash of ['','#lesson=range-boundaries','#applied=fees-over-time','#manage=unknown','#manage=range-width&manage=range-width','#manage=fee-tiers&lesson=pool-share','#manage=range-width&applied=fees-over-time','#manage=range-width&extra=x'])assert.equal(managementLessonFromHash(hash),null);
});
test('every essential has a plain visible pitfall, and the fee-target question has a clear scope',async()=>{
  // The range choices and the recorded cases keep their cautions in the lesson text and in Go deeper.
  assert.deepEqual(Object.keys(POOL_PITFALLS),LESSON_IDS);
  for(const entry of Object.values(POOL_PITFALLS)){assert.ok(entry.title&&entry.copy);assert.equal(new URL(entry.url).protocol,'https:');assert.doesNotMatch(entry.copy,/÷|×|√/);}
  assert.match(POOL_PITFALLS['swap-impact'].copy,/larger trade needs its own quote/);assert.match(POOL_PITFALLS['loss-vs-profit'].copy,/Waiting does not guarantee/);
  assert.match(POOL_PITFALLS['range-boundaries'].copy,/stops earning new swap fees while inactive/);
  assert.match(LESSONS.find(item=>item.id==='fee-break-even').explanation,/an amount you choose, not a record of earnings/);
  assert.doesNotMatch(LESSONS.find(item=>item.id==='pool-share').prediction,/÷|×|percent|divide/);
  const html=await readFile(new URL('../public/learn.html',import.meta.url),'utf8');
  assert.match(html,/id="learn-pitfall"/);assert.doesNotMatch(html,/id="applied-pitfall"/);
  assert.doesNotMatch(html.slice(html.indexOf('<article id="learn-management"'),html.indexOf('<article id="learn-applied"')),/data-number/);
});

test('saved answers are bounded, survive reloads, and do not disturb other saved work', () => {
  const value = { version: 1, completed: ['range-width', 'range-width', 'unknown'], drafts: {
    'range-width': { ...freshManagementDraft('range-width'), prediction: 'same', application: 'unknown-but-short', revealed: true, choiceSeed: 0, answer: 999 },
    'fee-tiers': { ...freshManagementDraft('fee-tiers'), prediction: 'x'.repeat(25), application: null, choiceSeed: -1 },
    'range-management': 'not a draft' } };
  const clean = parseManagementProgress(value); assert.deepEqual(clean.completed, ['range-width']);
  assert.deepEqual(clean.drafts['range-width'], { prediction: 'same', application: 'unknown-but-short', revealed: true, choiceSeed: 0, questionRevisions: { ...MANAGEMENT_QUESTION_REVISIONS['range-width'] } });
  assert.equal(clean.drafts['fee-tiers'].prediction, ''); assert.equal(clean.drafts['fee-tiers'].application, ''); assert.equal(clean.drafts['fee-tiers'].choiceSeed, null);
  assert.equal(clean.drafts['range-management'], undefined);
  assert.deepEqual(parseManagementProgress(clean), clean, 'Current answers survive repeated saves and reloads.');
  assert.deepEqual(parseManagementProgress({ version: 2 }), emptyManagementProgress());
  const map = new Map([['degenerator-learning-liquidity-v1', 'old essentials'], ['passiko-applied-liquidity-v1', 'old history'], ['defi-sandbox-v1', 'old balances']]);
  const storage = { getItem: key => map.get(key) || null, setItem: (key, value) => map.set(key, value) };
  assert.equal(saveManagementProgress(value, 'range-width', () => storage), true); assert.deepEqual(readManagementProgress(() => storage).progress, clean);
  assert.equal(map.get('defi-sandbox-v1'), 'old balances'); assert.equal(map.get('degenerator-learning-liquidity-v1'), 'old essentials'); assert.equal(map.get('passiko-applied-liquidity-v1'), 'old history'); assert.ok(map.has(MANAGEMENT_KEY));
  assert.equal(readManagementProgress(() => { throw Error('Blocked'); }).available, false); assert.equal(saveManagementProgress(value, 'range-width', () => ({ setItem() { throw Error('Full'); } })), false);
  assert.deepEqual(readManagementProgress(() => ({ getItem: () => '{bad' })).progress, emptyManagementProgress());
  const draft = freshManagementDraft('fee-tiers');
  assert.deepEqual([draft.prediction, draft.application, draft.revealed], ['', '', false]); assert.ok(Number.isInteger(draft.choiceSeed));
});

test('answers saved under the old questions are cleared, and finished lessons stay finished', () => {
  // As saved before this chapter had one case per lesson: a situation number, a “why” answer and older revisions.
  const old = { version: 1, completed: MANAGEMENT_IDS, drafts: {
    'range-width': { variant: 2, prediction: 'both', reason: 'bounds', application: 'own-basket', revealed: true, choiceSeed: 42, questionRevisions: { prediction: 1, reason: 1, application: 3 } },
    'fee-tiers': { variant: 1, prediction: 'active-volume', reason: 'active-swaps', application: 'smaller-share', revealed: true, choiceSeed: 7, questionRevisions: { prediction: 2, reason: 2, application: 4 } },
    'range-management': { variant: 0, prediction: 'falls', reason: 'asset', application: 'automatic', revealed: true },
  } };
  const migrated = parseManagementProgress(old);
  assert.deepEqual(migrated.completed, MANAGEMENT_IDS);
  for (const id of MANAGEMENT_IDS) {
    assert.deepEqual([migrated.drafts[id].prediction, migrated.drafts[id].application, migrated.drafts[id].revealed], ['', '', false], id);
    for (const key of ['variant', 'reason']) assert.equal(migrated.drafts[id][key], undefined, id + ' ' + key);
    assert.deepEqual(migrated.drafts[id].questionRevisions, { ...MANAGEMENT_QUESTION_REVISIONS[id] });
  }
  assert.equal(migrated.drafts['range-width'].choiceSeed, 42);
  // Every revision moved on, so no old answer can sit under a new question.
  assert.deepEqual(MANAGEMENT_QUESTION_REVISIONS, { 'range-width': { prediction: 2, application: 4 }, 'fee-tiers': { prediction: 3, application: 5 }, 'range-management': { prediction: 2, application: 3 } });
  migrated.drafts['fee-tiers'] = { ...migrated.drafts['fee-tiers'], prediction: 'pool-b', application: 'less', revealed: true };
  assert.deepEqual(parseManagementProgress(migrated), migrated);
});
