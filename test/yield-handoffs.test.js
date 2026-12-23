import test from 'node:test';
import assert from 'node:assert/strict';
import { YIELD_LESSONS } from '../public/learning/yield-lessons.js';
import { readFile } from 'node:fs/promises';
import { yieldLessonPath, readYieldArrival, yieldPrompt, yieldExampleSource, SDAI_MONTH_PATH } from '../public/lib/yield-links.js';
import { summarizeSdaiCase } from '../public/data/sdai-case.js';
import { readSplitSetup } from '../public/data/split-yield-state.js';
import { SPLIT_DEFAULTS, splitDeposit, splitAtMaturity } from '../public/models/split-yield-v1.js';

const lesson = id => YIELD_LESSONS.find(item => item.id === id);
const parts = href => { const url = new URL(href, 'https://teren.sh/'); return { page: url.pathname, arrival: readYieldArrival(url.search), setup: readSplitSetup(url.hash) }; };
const cents = value => value.toFixed(2);

test('each yield lesson’s first link says what it opens and where it lands', () => {
  assert.deepEqual(YIELD_LESSONS.map(item => [item.id, item.experimentLabel]), [
    ['split', 'See this deposit from the buyers’ side in the lab'],
    ['buyers', 'See what each buyer gets at 0%'],
    ['timing', 'See the rise on day 10 in the lab'],
    ['exit', 'Explore the 15% offer'],
  ]);
  // Lesson 1 opens on the two buyers. Lessons 2 and 3 land on the panel with the
  // slider. Lesson 4's setup carries an early sale, which lands on the comparison by itself.
  assert.deepEqual(YIELD_LESSONS.map(item => parts(item.experimentHref).arrival.place), ['split', 'path', 'path', null]);
  for (const item of YIELD_LESSONS) {
    const { page, arrival, setup } = parts(item.experimentHref);
    assert.deepEqual([page, arrival.ask, arrival.search], ['/yield.html', null, '?from=lesson'], item.id + ': a first link asks nothing and keeps its lesson marker');
    assert.ok(setup, item.id + ': the link opens a setup the lab can read');
  }
  const { setup: zero } = parts(lesson('buyers').experimentHref), { setup: early } = parts(lesson('timing').experimentHref), { setup: sale } = parts(lesson('exit').experimentHref);
  assert.deepEqual([zero.inputs.firstApy, zero.inputs.secondApy, zero.exit], [0, 0, null]);
  assert.deepEqual([early.inputs.firstApy, early.inputs.secondApy, early.inputs.switchDay, early.exit], [5, 15, 10, null]);
  assert.deepEqual(sale.exit, { exitDay: 45, exitApy: 15 });
  assert.deepEqual(parts(lesson('split').experimentHref).setup.inputs, SPLIT_DEFAULTS);
  // Only lesson 4 adds a line under its link.
  assert.deepEqual(YIELD_LESSONS.map(item => Boolean(item.experimentNote)), [false, false, false, true]);
});

test('lesson 3’s answer link opens the question’s own case and hands one question to the slider', () => {
  assert.deepEqual(YIELD_LESSONS.map(item => Boolean(item.answerEvidence)), [false, false, true, false], 'The other three lessons keep one link');
  const evidence = lesson('timing').answerEvidence;
  assert.deepEqual([evidence.title, evidence.note, evidence.explore.text],
    ['See it in the lab', 'Opens the swapped order: 15% for the first 10 days, then 5% for the other 80.', 'Try the falling rate in the lab ↗']);
  const { page, arrival, setup } = parts(evidence.explore.href);
  assert.deepEqual([page, arrival], ['/yield.html', { place: 'path', ask: 'falling', marked: true, search: '?from=lesson' }]);
  // The same deposit, price and term, with the two rates the other way round.
  assert.deepEqual(setup.inputs, { ...SPLIT_DEFAULTS, firstApy: 15, secondApy: 5, switchDay: 10 });
  assert.equal(setup.exit, null);
  assert.match(lesson('timing').applicationContext, /Now swap the order: 15% for the first 10 days, then 5% for the other 80\.$/);
  // It opens on the lesson's own figure: the same interest as the rise on day 80.
  const earned = day => splitDeposit({ ...setup.inputs, switchDay: day }).netInterest, paid = splitDeposit(setup.inputs).ytCost;
  assert.equal(cents(earned(10)), cents(splitDeposit(SPLIT_DEFAULTS).netInterest));
  assert.deepEqual([cents(earned(10)), cents(paid)], ['13.90', '20.00']);
  // The question has an answer the slider gives: a later change earns more, and it covers the
  // price from day 36. The page never names the day.
  for (let day = 1; day < 90; day++) assert.ok(earned(day) > earned(day - 1), 'day ' + day);
  assert.deepEqual([cents(earned(35)), cents(earned(36)), cents(earned(45))], ['19.92', '20.16', '22.34']);
  assert.ok(earned(35) < paid && earned(36) > paid);
  assert.doesNotMatch(JSON.stringify(YIELD_LESSONS), /day 36|20\.16/);
});

test('the question is in the lab’s words and stays true while the reader edits', () => {
  assert.deepEqual(yieldPrompt('falling'), { label: 'From lesson 3:', copy: 'Move the rate change later. By maturity, can the interest cover what the YT buyer paid?' });
  // It names the third lesson, the one whose answer link brings it.
  assert.equal(YIELD_LESSONS.findIndex(item => item.answerEvidence) + 1, 3);
  // No rate and no price: the reader can change both with the question on screen.
  assert.doesNotMatch(yieldPrompt('falling').copy, /\d|%|USDC/);
  // The panel it sits in speaks of the YT buyer, not of "you".
  assert.doesNotMatch(yieldPrompt('falling').copy, /\byou\b|\byour\b/i);
  for (const ask of [undefined, null, '', 'path', 'rising', '__proto__', 'constructor']) assert.equal(yieldPrompt(ask), null, String(ask));
});

test('a place or question the lab does not have shows nothing, and “from=lesson” always stays', () => {
  assert.equal(yieldLessonPath(), 'yield.html?from=lesson');
  assert.equal(yieldLessonPath('path'), 'yield.html?from=lesson&show=path');
  assert.equal(yieldLessonPath('split'), 'yield.html?from=lesson&show=split');
  assert.throws(() => yieldLessonPath('split', 'falling'), RangeError, 'That question belongs beside the slider.');
  assert.equal(yieldLessonPath('path', 'falling'), 'yield.html?from=lesson&show=path&ask=falling');
  assert.throws(() => yieldLessonPath('comparison'), RangeError);
  assert.throws(() => yieldLessonPath('path', 'rising'), RangeError);
  assert.throws(() => yieldLessonPath(undefined, 'falling'), RangeError);
  assert.deepEqual(readYieldArrival('?from=lesson'), { place: null, ask: null, marked: false, search: '?from=lesson' });
  assert.deepEqual(readYieldArrival(''), { place: null, ask: null, marked: false, search: '' });
  assert.deepEqual(readYieldArrival('?from=lesson&show=path'), { place: 'path', ask: null, marked: true, search: '?from=lesson' });
  // An unknown question at a known place lands there and asks nothing.
  assert.deepEqual(readYieldArrival('?from=lesson&show=path&ask=rising'), { place: 'path', ask: null, marked: true, search: '?from=lesson' });
  // Without the lesson marker, with an unknown place, or with a part given twice, nothing lands. The two parts still leave the address.
  for (const search of ['?show=path&ask=falling', '?from=saved&show=path&ask=falling', '?from=lesson&show=nowhere&ask=falling', '?from=lesson&show=path&show=path', '?from=lesson&ask=falling', '?from=lesson&from=lesson&show=path', '?from=lesson&show=__proto__']) {
    const read = readYieldArrival(search);
    assert.deepEqual([read.place, read.ask, read.marked, /show=|ask=/.test(read.search)], [null, null, true, false], search);
  }
  assert.equal(readYieldArrival('?a=1&from=lesson&show=path&ask=falling&b=2').search, '?a=1&from=lesson&b=2');
});

test('the recorded sDAI month opens in the lab as an example, with lesson 3’s question asked of it', async () => {
  const page = await readFile(new URL('../public/yield-inspect.html', import.meta.url), 'utf8');
  const [, href, label] = page.match(/<a id="case-lab-link" class="case-link" href="([^"]+)">([^<]+)<\/a>/);
  assert.equal(href.replaceAll('&amp;', '&'), SDAI_MONTH_PATH); assert.equal(label, 'Open this month in the lab →');
  assert.match(page, /This USDC example uses whole days and ends at maturity\. It takes 5% of YT interest as a fee\. The recorded DAI market took <span data-value="feePercent">—<\/span>\./);
  const { arrival, setup } = parts(SDAI_MONTH_PATH);
  assert.deepEqual(arrival, { place: 'path', ask: 'later', marked: true, search: '?from=case' });
  assert.equal(yieldExampleSource(arrival.search), 'case', 'The marker that keeps an example out of the reader’s own setup stays.');
  assert.deepEqual(yieldPrompt('later'), { label: 'From A month of sDAI:', copy: yieldPrompt('falling').copy });
  // The month in the lab's terms comes from the record: the price the 100 DAI of YT paid, and 30 days.
  const record = summarizeSdaiCase(JSON.parse(await readFile(new URL('../public/examples/pendle-sdai-march-2024.json', import.meta.url), 'utf8')));
  assert.deepEqual(setup.inputs, { ytPrice: Number((100 / record.ytUnits).toFixed(4)), days: 30, firstApy: record.entrySavingsApy, secondApy: record.changedSavingsApy, switchDay: 13, budget: 100 });
  // Near the record, not equal to it: whole days, maturity, no trading cost on PT and the lab's 5% fee.
  const lab = splitAtMaturity(setup.inputs);
  assert.deepEqual([lab.ptFinal, lab.ytFinal, lab.holdFinal].map(cents), ['100.44', '178.80', '100.83']);
  assert.deepEqual([record.small.pt, record.small.yt, record.small.hold].map(cents), ['100.41', '183.96', '100.83']);
  // Lesson 3's point on this month: one more day at the lower rate turns the gain into a loss.
  const at = day => cents(splitAtMaturity({ ...setup.inputs, switchDay: day }).ytFinal);
  assert.deepEqual([at(27), at(28)], ['102.97', '97.57']);
});

test('each kind of example keeps its own question, and only “lesson” and “case” mark an example', () => {
  assert.deepEqual(['?from=lesson', '?from=case', '?from=saved', '', '?from=case&from=lesson'].map(yieldExampleSource), ['lesson', 'case', null, null, null]);
  assert.equal(readYieldArrival('?from=case&show=path&ask=falling').ask, null);
  assert.equal(readYieldArrival('?from=lesson&show=path&ask=later').ask, null);
  assert.deepEqual(readYieldArrival('?from=case&show=path'), { place: 'path', ask: null, marked: true, search: '?from=case' });
  assert.throws(() => yieldLessonPath('path', 'later'), RangeError, 'A lesson link cannot carry the case’s question.');
});

test('the last yield lesson also leads to the recorded month', async () => {
  const page = await readFile(new URL('../public/yield-learn.html', import.meta.url), 'utf8');
  assert.match(page, /<a id="yl-case" class="learn-explore" href="yield-inspect\.html" hidden>See how PT, YT and holding compared in a real sDAI market →<\/a>/);
  // The lab already says it in these words.
  assert.match(await readFile(new URL('../public/yield.html', import.meta.url), 'utf8'), />See how PT, YT and holding compared in a real sDAI market →</);
});
