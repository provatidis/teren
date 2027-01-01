import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { HALVED, headlineHalves, HOME_EXAMPLES } from '../public/lib/home-examples.js';
import { calculateScenario, DEFAULT_SCENARIO } from '../public/models/cp50-v2.js';
import { calculateLoan, LOAN_DEFAULTS } from '../public/models/collateral-loan-v2.js';
import { splitAtMaturity } from '../public/models/split-yield-v1.js';
import { scenarioHash } from '../public/lib/scenario-links.js';
import { loanHash } from '../public/lib/lending-links.js';
import { splitHash } from '../public/data/split-yield-state.js';
import { LEARNING_ROUTES } from '../public/lib/entry-links.js';
import { lessonRoute } from '../public/lib/lesson-pages.js';

const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
const styles = await readFile(new URL('../public/styles/home.css', import.meta.url), 'utf8');
const plain = text => text.replace(/<[^>]+>/g, '').replaceAll('&amp;', '&').replaceAll('&nbsp;', ' ').replace(/\s+/g, ' ').trim();
const byId = id => plain(new RegExp('<(\\w+)[^>]*\\bid="' + id + '"[^>]*>([\\s\\S]*?)</\\1>').exec(html)?.[2] ?? '');
const href = id => (new RegExp('<a[^>]*\\bid="' + id + '"[^>]*href="([^"]+)"').exec(html)?.[1] ?? '').replaceAll('&amp;', '&');
const amount = text => Number(text.replace(/[^\d.]/g, '').replace(/\.$/, ''));
const { liquidity, lending, yield: yieldTrading } = HOME_EXAMPLES;
const steps = example => Array.from({ length: example.steps + 1 }, (_, n) => ({ n, shown: example.shown(n), ...example.view(n) }));
const story = (example, n) => example.story(n).join('') + example.shown(n) + '.';
// The nearest whole dollar, or cents below one dollar, as the sentences print it.
const spoken = value => value < .995 ? '$' + value.toFixed(2) : '$' + Math.round(value).toLocaleString('en-US');

test('the page carries the first example in full before any script runs', () => {
  const view = liquidity.view(liquidity.start);
  assert.equal(byId('home-example-headline'), view.headline);
  assert.equal(byId('home-example-setup'), story(liquidity, liquidity.start));
  view.values.forEach(([label, value], i) => assert.deepEqual([byId('home-example-label-' + i), byId('home-example-value-' + i)], [label, value]));
  for (const [id, text] of [['slider-label', liquidity.slider], ['shown', liquidity.shown(liquidity.start)], ['chart', view.chart], ['level', liquidity.level],
    ['kind', liquidity.kind], ['low', liquidity.ends[0]], ['high', liquidity.ends[1]], ['jump', liquidity.tryPoint], ['why', view.why]]) assert.equal(byId('home-example-' + id), text, id);
  assert.equal(href('home-example-lab'), liquidity.lab(liquidity.start));
  assert.equal(href('home-example-lesson'), liquidity.lesson);
  assert.equal(byId('home-example-lesson'), liquidity.lessonText);
  assert.match(html, new RegExp('id="home-example-slider" type="range" min="0" max="' + liquidity.steps + '" step="1" value="' + liquidity.start + '"'));
  for (const part of ['area', 'line', 'curve']) assert.ok(html.includes('id="home-example-' + part + '" d="' + liquidity.paths()[part] + '"'), part);
});

test('each question links to the lesson that answers it until its example can run', () => {
  const links = [...html.matchAll(/<a href="([^"]+)" data-example="(\w+)">/g)].map(([, lesson, name]) => [name, lesson]);
  assert.deepEqual(links, Object.entries(HOME_EXAMPLES).map(([name, { lesson }]) => [name, lesson]));
  for (const [, lesson] of links) assert.ok(LEARNING_ROUTES[lessonRoute(lesson)], lesson);
});

test('every example opens on its surprise, and its button leads to where the surprise ends', () => {
  assert.equal(liquidity.view(liquidity.start).headline, 'Up $414, yet $86 behind holding.');
  assert.equal(liquidity.view(liquidity.point).chart, 'No gap');
  assert.equal(lending.view(lending.start).headline, '$200 above the debt, yet the loan can be liquidated.');
  assert.equal(lending.view(lending.point).headline, 'Exactly on the liquidation line.');
  assert.equal(yieldTrading.view(yieldTrading.start).headline, '$57 in interest, yet you lost $43.');
  assert.equal(yieldTrading.view(yieldTrading.point).headline, 'You got your $100 back.');
  // The break-even rate has no end, so its button says "about"; the other two points are exact.
  assert.deepEqual(Object.values(HOME_EXAMPLES).map(({ tryPoint }) => tryPoint), ['Try $2,000', 'Try $1,250', 'Try about 10.53%']);
});

test('on a phone every headline turns to its second line where its second half starts', () => {
  for (const example of [liquidity, lending, yieldTrading]) for (const { headline } of steps(example)) {
    const halves = headlineHalves(headline);
    assert.equal(halves.join(''), headline);
    assert.ok(halves.length === 2 && halves[0].endsWith(' ') && /^(?:yet |and |Almost |Same |the |your |You )/.test(halves[1]), halves.join('|'));
  }
  assert.ok(html.includes('<h2 id="home-example-headline">' + headlineHalves(liquidity.view(liquidity.start).headline).map(half => '<span>' + half + '</span>').join('') + '</h2>'));
  assert.ok(styles.includes('@media ' + HALVED + ' { .home-example h2:not(.is-whole) span:first-child::after { content: "\\A"'), 'The stylesheet and the script name the same widths.');
});

test('a lesson link that starts a course says what the course teaches', () => {
  assert.deepEqual(Object.values(HOME_EXAMPLES).map(({ lesson, lessonText }) => [lesson, lessonText]), [
    ['impermanent-loss', 'See the lesson →'], ['health-factor', 'See the lesson →'],
    ['pt-and-yt', 'Learn how yield is split →']]);
  assert.equal(liquidity.view(liquidity.start).why, 'As ETH rose, traders bought it from the pool. Earning $85.79 in fees would close the gap.');
});

test('the pool example says what the full-range model works out, at every price', () => {
  const setup = { ...DEFAULT_SCENARIO, investment: 1000, initialPrice: 2000, fees: 0 };
  for (const { n, shown, headline, chart, why, values } of steps(liquidity)) {
    const futurePrice = amount(shown), result = calculateScenario({ ...setup, futurePrice }), gap = -result.difference;
    assert.ok(Math.abs(amount(values[0][1]) - result.holdValue) <= .005 && Math.abs(amount(values[1][1]) - result.lpValue) <= .005, shown);
    assert.equal(liquidity.lab(n), 'liquidity.html' + scenarioHash({ ...setup, futurePrice }), shown);
    assert.match(story(liquidity, n), futurePrice > 2000 ? /Then ETH rose from \$2,000 to / : futurePrice < 2000 ? /Then ETH fell from \$2,000 to / : /ETH is still at \$2,000\.$/);
    if (futurePrice === 2000) { assert.equal(Math.abs(gap), 0); assert.equal(headline, 'Same price. Same $1,000.'); continue; }
    assert.ok(gap > 0, 'Before fees the pool never matches holding away from the start: ' + shown);
    const change = Math.round(Math.abs(result.lpValue - 1000)).toLocaleString('en-US');
    assert.ok(headline.startsWith((result.lpValue > 1000 ? 'Up $' : 'Down $') + change), shown + ' ' + headline);
    if (gap < .005) assert.ok(headline.endsWith('Almost the same as holding.') && why.includes(' A cent in fees'), shown);
    else {
      assert.ok(headline.endsWith(spoken(gap) + ' behind holding.'), shown + ' ' + headline);
      // The fees named have to be enough: cents, and never fewer than the gap.
      const fees = amount(/Earning (\$[\d,]+\.\d\d) in fees would close the gap\.$/.exec(why)?.[1] ?? 'none');
      assert.ok(fees >= gap - 1e-9 && fees < gap + .01, shown + ' needs ' + gap + ': ' + why);
    }
    if (gap / result.holdValue >= .0005) assert.ok(Math.abs(parseFloat(chart) - 100 * gap / result.holdValue) <= .0501, shown + ' ' + chart);
    else assert.equal(chart, 'Less than 0.1% behind holding');
  }
});

test('the loan example agrees with the loan model about liquidation, at every price', () => {
  for (const { n, shown, headline, why, values } of steps(lending)) {
    const input = { ...LOAN_DEFAULTS, collateral: 1, start: 2000, borrow: 1000, days: 0, future: amount(shown) }, { end } = calculateLoan(input);
    assert.deepEqual(values, [['You owe', '$1,000'], ['80% of your ' + shown, '$' + (end.collateralValue * LOAN_DEFAULTS.threshold / 100).toLocaleString('en-US')]]);
    assert.equal(lending.lab(n), 'lending.html' + loanHash(input), shown);
    assert.match(story(lending, n), input.future === 2000 ? /ETH is still at \$2,000\.$/ : /Then ETH fell to /);
    // The counted line crosses the debt exactly where the health factor reaches 1.
    assert.equal(amount(values[1][1]) < 1000, end.healthFactor < 1, shown);
    const spare = end.collateralValue - end.debt;
    if (end.healthFactor > 1) assert.ok(headline === 'ETH is $' + (input.future - 1250) + ' above the liquidation price.' && why.startsWith('Below $1,250, '), shown);
    else if (end.healthFactor === 1) assert.match(why, /^80% of its value is exactly what you owe\. Any lower/);
    else assert.ok(/Your ETH can be taken|so your ETH can be taken/.test(why) && !why.startsWith('Below'), shown + ' ' + why);
    if (end.healthFactor < 1 && spare > 0) assert.equal(headline, '$' + spare + ' above the debt, yet the loan can be liquidated.');
    if (spare < 0) assert.ok(headline === 'Your ETH is $' + -spare + ' short of the debt.' && why.endsWith('even all of it would not be enough.'), shown);
  }
});

test('the yield example compares what the buyer made with what the deposit would have made', () => {
  for (const { n, shown, headline, why, values } of steps(yieldTrading)) {
    const rate = yieldTrading.rate(n), input = { ytPrice: .1, days: 365, firstApy: rate, secondApy: rate, switchDay: 0, budget: 100 }, result = splitAtMaturity(input);
    assert.ok(Math.abs(parseFloat(shown) - rate) <= .005, shown);
    assert.ok(Math.abs(amount(values[1][1]) - result.ytFinal) <= .005 && values[0][1] === '$100', shown);
    assert.equal(yieldTrading.lab(n), 'yield.html?from=home&show=path' + splitHash(input), shown);
    if (n === yieldTrading.point) { assert.ok(Math.abs(result.ytFinal - 100) < 1e-9); assert.match(why, /would have made \$10\.53\.$/); continue; }
    if (result.ytFinal < 100) { assert.match(headline, n ? /, yet you lost \$/ : /^No interest\. You lost the full \$100\.$/); assert.match(why, /about 10\.53% over the year/); continue; }
    assert.ok(Math.abs(amount(headline.split('You made')[1]) - (result.ytFinal - 100)) <= .005, shown + ' ' + headline);
    assert.equal(why.startsWith('You beat the deposit: '), result.ytFinal > result.holdFinal, shown);
    assert.ok(Math.abs(amount(why.split('would have made')[1]) - (result.holdFinal - 100)) <= .005, shown + ' ' + why);
  }
});

test('the last line names what the examples leave out', () => {
  const line = plain(/<p class="home-methods">([\s\S]*?)<\/p>/.exec(html)[1]);
  assert.equal(line, 'The examples use made-up prices and rates, with USDC at $1. They leave out gas, the loan leaves out interest, and the yield fee is 5%. How the results are made →');
});
