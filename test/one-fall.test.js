import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { depth, FALL, fallAt, fallLinks, fallPath, fallWords, loanAt, loopAt, poolAt } from '../public/lib/one-fall.js';
import { scenarioHash } from '../public/lib/scenario-links.js';
import { loanHash, readLoanHash } from '../public/lib/lending-links.js';
import { lstHash, readLSTHash } from '../public/lib/lst-links.js';
import { splitHash } from '../public/data/split-yield-state.js';
import { SPLIT_DEFAULTS, splitAtMaturity, splitDeposit } from '../public/models/split-yield-v1.js';
import { calculateLST } from '../public/models/lst-loop-v2.js';

// The deposit the yield link opens: YT at 0.10 USDC, 6% throughout.
const DEPOSIT = { ...SPLIT_DEFAULTS, ytPrice: .1, days: 365, firstApy: 6, secondApy: 6, switchDay: 0, budget: 100 };
const file = name => readFile(new URL('../public/' + name, import.meta.url), 'utf8');
const html = await file('one-fall.html'), css = await file('styles/one-fall.css'), home = await file('index.html');
const plain = markup => markup.replace(/<[^>]+>/g, '').replaceAll('&amp;', '&').replaceAll('&nbsp;', ' ').replace(/\s+/g, ' ').trim();
const inside = id => new RegExp('<(\\w+)[^>]*\\bid="fall-' + id + '"[^>]*>([\\s\\S]*?)</\\1>').exec(html)[2];
const prices = Array.from({ length: (FALL.max - FALL.min) / FALL.step + 1 }, (_, n) => FALL.min + n * FALL.step);
const near = (actual, expected, what) => assert.ok(Math.abs(actual - expected) < 1e-9, `${what}: ${actual}, not ${expected}`);

test('the page carries its opening example in full before any script runs', () => {
  const said = fallWords(FALL.start);
  assert.equal(plain(inside('headline')), said.headline);
  assert.equal(plain(inside('setup')), said.before + said.at + said.after);
  assert.equal(plain(inside('shown')), said.shown);
  assert.equal(plain(inside('lowest')), said.lowest);
  assert.equal(plain(inside('key')), said.key);
  assert.equal(plain(inside('jump')), 'Try ' + fallWords(FALL.point).at);
  for (const [name, row] of Object.entries(said.rows)) {
    const markup = inside(name);
    assert.deepEqual([...markup.matchAll(/<strong>([^<]*)<\/strong> <small>([^<]*)<\/small>/g)].map(match => match.slice(1)), [[row.low, row.change], [row.back, row.condition]], name);
    assert.equal(plain(markup.match(/<p class="fall-note">([\s\S]*?)<\/p>/)[1]), (row.health ? 'Health factor ' + row.health + '. ' : '') + row.note, name);
    // The words a screen reader gets before each amount are the two column heads.
    assert.deepEqual([...markup.matchAll(/<span class="sr-only">([^<]*) <\/span>/g)].map(match => match[1]), [said.lowest, 'Back at $2,000'], name);
    assert.equal(html.match(new RegExp('id="fall-' + name + '-lab" href="([^"]+)"'))[1].replaceAll('&amp;', '&'), fallLinks(FALL.start)[name]);
  }
  assert.match(html, new RegExp('<input id="fall-slider" type="range" min="1000" max="2000" step="10" value="1200" aria-valuetext="' + (said.shown + '. ' + said.headline).replace(/[$.]/g, '\\$&') + '"'));
  const { path, under } = fallPath(FALL.start, fallAt(FALL.start).loan.line);
  assert.ok(html.includes(`id="fall-path" d="${path}"`) && html.includes(`id="fall-under" d="${under}"`));
});

test('the stylesheet’s marks stand where the numbers put them', () => {
  const { line } = fallAt(FALL.start).loan, rows = fallWords(FALL.start).rows, across = (FALL.point - FALL.min) / (FALL.max - FALL.min);
  assert.equal(line, 1250);
  assert.ok(html.includes('Loan at risk below $1,250'));
  assert.ok(css.includes(`inset: auto 0 0; height: ${100 - depth(line)}%`), 'the striped zone starts at the liquidation price');
  assert.ok(css.includes(`left: 50%; top: ${Number(depth(FALL.start).toFixed(3))}%`), 'the dot starts at the lowest price');
  assert.ok(css.includes(`left: calc(${100 * across}% + ${(14 - 28 * across).toFixed(1)}px)`), 'the button stands under its price');
  assert.ok(css.includes(`#fall-pool .fall-left { width: ${rows.pool.left.toFixed(2)}%`) && css.includes(`:is(#fall-loan, #fall-loop) .fall-left { width: ${rows.loan.left}%`) && css.includes(`#fall-loan .fall-again { width: ${rows.loan.again}%`));
  assert.equal(rows.loop.left, rows.loan.left);
});

test('every step of the slider agrees with the same sums done by hand', () => {
  for (const low of prices) {
    const { pool, loan, loop, split } = fallAt(low), liquidated = low < 1250;
    near(pool.low, 1000 * Math.sqrt(low / 2000), 'pool at ' + low);
    near(pool.behind, 500 + low / 4 - pool.low, 'behind holding at ' + low);
    near(pool.back, 1000, 'pool once ETH is back');
    // Half an ETH, less the 500 USDC owed, plus the 500 USDC kept.
    near(loan.low, low / 2, 'loan at ' + low);
    near(loan.health, low * .5 * .8 / 500, 'health factor at ' + low);
    assert.equal(loan.status, low > 1250 ? 'above' : low === 1250 ? 'boundary' : 'eligible', String(low));
    // A liquidator repays half of the debt and receives 5% more than that in ETH.
    near(loan.back, liquidated ? (.5 - 262.5 / low) * 2000 + 250 : 1000, 'loan once ETH is back from ' + low);
    assert.deepEqual([loan.taken, loan.repaid], liquidated ? [262.5, 250] : [0, 0]);
    // Once ETH is back, what was taken is worth what the loan is short by and the debt it repaid, together.
    near(loan.missed, liquidated ? 262.5 / low * 2000 : 0, 'the ETH taken at ' + low); near(loan.missed - loan.repaid, 1000 - loan.back, 'the shortfall from ' + low);
    assert.equal(loan.still, low < 1150, 'still below 1 after one event at ' + low);
    near(loop.low, low / 2, 'loop at ' + low);
    near(loop.back, 1000, 'loop once ETH is back');
    near(loop.health, 1.41, 'the loop’s health factor');
    assert.deepEqual(split, { low: 1000, back: 1000 });
  }
});

test('the four setups are the ones the page describes', () => {
  assert.ok(html.includes('Here: $500 of ETH and $500 of USDC.') && poolAt(1200).investment === 1000);
  const loan = loanAt(1200); assert.ok(html.includes('Here: $1,000 of ETH, and $500 of USDC borrowed and kept.'));
  assert.deepEqual([loan.collateral * loan.start, loan.borrow, loan.days], [1000, 500, 0]);
  const start = calculateLST(loopAt(2000)).end; assert.ok(html.includes('Here: $3,000 of wstETH, $2,000 of it bought with borrowed WETH.'));
  near(start.debt * 2000, 2000, 'WETH owed'); near(start.net * 2000, 1000, 'of the reader’s own');
  const { ptCost, ytCost } = splitDeposit(DEPOSIT); assert.ok(html.includes('Here: a $1,000 USDC deposit, split into $900 of PT and $100 of YT.'));
  assert.deepEqual([ptCost, ytCost], [900, 100]);
});

test('each lab link carries this page’s setup exactly, at every step', () => {
  for (const low of prices) {
    const links = fallLinks(low);
    assert.equal(links.pool, 'liquidity.html' + scenarioHash(poolAt(low)));
    assert.equal(links.loan, 'lending.html' + loanHash(loanAt(low), { repayPercent: 50, bonusPercent: 5 }));
    assert.equal(links.loop, 'lending.html' + lstHash(loopAt(low), 'hold'));
    assert.equal(links.split, 'yield.html?from=home&show=split' + splitHash(DEPOSIT));
    assert.equal(readLoanHash(links.loan.slice('lending.html'.length)).status, 'ready');
    assert.equal(readLSTHash(links.loop.slice('lending.html'.length)).status, 'ready');
  }
});

test('the words change where the outcome does', () => {
  const headlines = [[2000, 'No fall, and $1,000 in all four.'], [1990, 'ETH came back. So did all four.'], [1260, 'ETH came back. So did all four.'],
    [1250, 'ETH came back. So did all four, but only just.'], [1240, 'ETH came back. The loan could stay $173 short.'], [1200, 'ETH came back. The loan could stay $188 short.'],
    [1150, 'ETH came back. The loan could stay $207 short.'], [1140, 'ETH came back. The loan could stay $211 short, or more.'], [1000, 'ETH came back. The loan could stay $275 short, or more.']];
  for (const [low, headline] of headlines) assert.equal(fallWords(low).headline, headline);
  const loan = low => fallWords(low).rows.loan;
  assert.equal(loan(1260).note, 'Above 1, so nothing can be taken.');
  assert.deepEqual([loan(1250).health, loan(1250).note, loan(1250).condition], ['1.00', 'Any lower, and your ETH can be taken.', '']);
  assert.equal(loan(1150).note, '$262.50 of your ETH can be taken to repay $250. That ETH does not come back, and at $2,000 it is worth $456.52.');
  assert.equal(loan(1140).note, '$262.50 of your ETH can be taken to repay $250, then more. That ETH does not come back, and at $2,000 it is worth $460.53.');
  // One event is not enough from there down, and the amount beside it counts only one.
  assert.deepEqual([1240, 1150, 1140, 1000].map(low => loan(low).condition), ['if liquidated', 'if liquidated', 'if liquidated once', 'if liquidated once']);
  const pool = low => fallWords(low).rows.pool.note;
  assert.deepEqual([2000, 1990, 1980, 1000].map(pool), ['Level with holding, before any fees.', 'Under a cent behind holding, then level again.', '$0.01 behind holding both, then level again.', '$42.89 behind holding both, then level again.']);
  // A health factor printed as 1.00 is exactly on the line, never just under or over it.
  assert.deepEqual(prices.filter(low => loan(low).health === '1.00'), [1250]);
  for (const low of prices) for (const text of JSON.stringify(fallWords(low)).match(/"[^"]*"/g)) assert.doesNotMatch(text, /undefined|NaN|\$-|-\$|−0%/, low + ' ' + text);
});

test('what each one notices, and the way to the page about the loop', () => {
  const page = plain(html);
  assert.ok(page.includes('PT pays back the deposit at the end. YT collects its interest until then. When rates rise, YT earns more. PT still pays the same.'));
  // What each half pays at the end, per PT or YT: YT follows the rate, PT is the deposit back.
  const at = (firstApy, budget = 100) => splitAtMaturity({ ...DEPOSIT, firstApy, secondApy: firstApy, budget });
  assert.ok(at(9).ytFinal > at(6).ytFinal, 'YT earns more when rates rise'); assert.equal(at(9).ptFinal, at(6).ptFinal);
  near(at(6, 900).ptFinal, 1000, 'the $900 of PT pays back the $1,000');
  assert.match(html, /<a href="extra-10">The extra \$10 →<\/a>/);
  // The loop's rate is the one that page opens with. No time passes here, so it changes no result.
  assert.equal(loopAt(2000).borrowAPR, 3.44); assert.equal(loopAt(2000).days, 0);
});

test('Home links the page after its three topics', () => {
  const card = home.match(/<a class="home-across" href="([^"]+)">([\s\S]*?)<\/a>/);
  assert.equal(card[1], 'one-fall');
  assert.equal(plain(card[2]), 'ALL THREE TOPICS One fall, four positions → ETH falls and comes back. Does everything else?');
  assert.ok(home.indexOf('home-across') > home.lastIndexOf('</article>'));
});
