import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateRecordedCase, recordedPeriod } from '../public/data/position-history.js';
import { validateMatchedComparison } from '../public/data/matched-comparison.js';
import { REPLAY_CASES } from '../public/data/replay-cases.js';
import { periodPointView } from '../public/lib/period-presentation.js';
import { LOAN_DEFAULTS } from '../public/models/collateral-loan-v2.js';
import { singleLiquidation } from '../public/models/loan-explanations.js';
import { LST_DEFAULTS, calculateLST } from '../public/models/lst-loop-v2.js';
import { DEPOSIT, SPLIT_DEFAULTS, YT_FEE, splitAtMaturity } from '../public/models/split-yield-v1.js';
import { splitAtExit } from '../public/models/split-yield-exit-v1.js';
import { DEFAULT_WIDTHS } from '../public/models/range-width.js';
import { DEFAULT_FEE_FLOW, allocateFeeBatch } from '../public/models/range-fee-flow-v2.js';
import { initialState } from '../public/amm.js';
import { LENDING_LESSONS } from '../public/learning/lending-essentials.js';

const file = path => readFile(new URL('../public/' + path, import.meta.url), 'utf8');
const page = await file('methods.html');
const plain = html => html.replace(/<[^>]+>/g, '').replaceAll('&amp;', '&').replace(/\s+/g, ' ').trim();
const contents = /<nav class="methods-contents"[\s\S]*?<\/nav>/.exec(page)?.[0] ?? '';
const body = page.slice(page.indexOf('<div class="information-content">'), page.indexOf('<footer'));
// Each subject with its paragraphs, by the id its heading carries.
const subjects = new Map([...body.matchAll(/<h3 id="([^"]+)">([^<]+)<\/h3>([\s\S]*?)(?=<h3|<\/section>)/g)]
  .map(([, id, title, html]) => [id, { title, text: plain(html), leads: [...html.matchAll(/<p><strong>([^<]+)<\/strong>/g)].map(match => match[1]) }]));
const says = (id, words) => assert.ok(subjects.get(id)?.text.includes(words), id + ': ' + words);

test('the contents name every section as its heading does, and older links still land', () => {
  const links = [...contents.matchAll(/<a href="#([^"]+)">([^<]+)<\/a>/g)].map(match => match.slice(1));
  assert.deepEqual(links.filter(([id]) => id !== 'reading'), [...subjects].map(([id, { title }]) => [id, title]));
  assert.match(body, /<section id="reading"><h2>Reading a result<\/h2>/);
  for (const id of ['models', 'lst-loops', 'split-yield', 'snapshots', 'history', 'sdai-case']) assert.equal(page.split('id="' + id + '"').length, 2, id);
});

test('each experiment says what it works out, assumes and leaves out; each record what was read, checked and cannot be shown', () => {
  for (const id of ['endpoint-labs', 'compare-widths', 'follow-the-fees', 'swap-sandbox', 'single-loan', 'eth-loops', 'lst-loops', 'split-yield']) {
    const { leads } = subjects.get(id);
    for (const part of [/^(It|They) works? out$/, /^(It|They) assumes?$/, /^(It|They) leaves? out$/]) assert.equal(leads.filter(lead => part.test(lead)).length, 1, id + ' ' + part);
  }
  for (const id of ['snapshots', 'history', 'same-week', 'sdai-case']) {
    const { leads } = subjects.get(id);
    for (const part of [/^What (is|was) read\.$/, /^How it (is|was) checked\.$/, /^What it can’t show\.$/]) assert.equal(leads.filter(lead => part.test(lead)).length, 1, id + ' ' + part);
  }
  assert.doesNotMatch(page, /teaching facts/);
});

test('the experiments do what the page says', async () => {
  // A liquidation is capped by the collateral: half of a $5,000 debt asks for more than five ETH at $300 can repay.
  says('single-loan', 'You choose the repayment percentage and the liquidation bonus. The available collateral limits how much debt can be repaid.');
  const event = singleLiquidation({ ...LOAN_DEFAULTS, future: 300 });
  assert.ok(event.requested === 2500 && event.repaid < 1429 && event.remainingDebt > 0);
  says('single-loan', 'New setups compound; the four lending lessons'); assert.equal(LOAN_DEFAULTS.interestMode, 'compound'); assert.equal(LENDING_LESSONS.length, 4);
  // Staking can be negative, so it changes the rate rather than raising it.
  says('lst-loops', 'Staking changes how much stETH each wstETH represents.');
  assert.ok(calculateLST({ ...LST_DEFAULTS, stakingAPY: -5 }).end.marketPrice < LST_DEFAULTS.rate);
  says('lst-loops', 'If it follows the conversion rate, a discount can reduce what you keep while your health factor stays the same.');
  const end = (oracleMode, discount) => calculateLST({ ...LST_DEFAULTS, oracleMode, discount }).end;
  assert.equal(end('rate', 5).healthFactor, end('rate', 0).healthFactor); assert.ok(end('rate', 5).net < end('rate', 0).net);
  assert.ok(end('market', 5).healthFactor < end('market', 0).healthFactor);
  // The targets belong to the deposit, before the fee, and do not follow the buyer's budget.
  says('split-yield', 'the original 1,000 USDC deposit must earn before the 5% fee'); assert.deepEqual([DEPOSIT, YT_FEE], [1000, .05]);
  const targets = budget => { const r = splitAtMaturity({ ...SPLIT_DEFAULTS, budget }); return [r.recoverGross, r.matchGross]; };
  assert.deepEqual(targets(500), targets(1000));
  says('split-yield', 'On the same sale day, a higher implied APY lowers PT’s price and raises YT’s.');
  const sale = exitApy => splitAtExit(SPLIT_DEFAULTS, { exitDay: 45, exitApy });
  assert.ok(sale(15).ytSale > sale(5).ytSale && sale(15).ptSale < sale(5).ptSale);
  // Equal dollar amounts of each token, after the protocol's share.
  says('follow-the-fees', 'Each batch has equal dollar amounts traded in ETH and USDC'); says('follow-the-fees', 'After the protocol takes its share');
  const batch = allocateFeeBatch(DEFAULT_WIDTHS, { ...DEFAULT_FEE_FLOW, price: 2000, protocolDivisor: 4 });
  assert.equal(batch.lpFees, batch.traderFees * .75);
  for (const range of batch.ranges) {
    assert.ok(range.active && Math.abs(range.tokens.eth * 2000 - range.tokens.usdc) < 1e-9 && Math.abs(range.value + range.others - batch.lpFees) < 1e-9);
  }
  // The sandbox starts where the page says.
  says('swap-sandbox', 'a start of 100 ETH and 200,000 USDC');
  const { pool } = initialState(); assert.deepEqual([pool.eth, pool.usdc], [100, 200000]);
});

test('the records hold what the page says', async () => {
  const views = [];
  for (const record of REPLAY_CASES) { const period = recordedPeriod(validateRecordedCase(JSON.parse(await file('examples/' + record.file)))); views.push(period.points.map((_, index) => periodPointView(period, index))); }
  const [first, second, third] = views, last = list => list.at(-1);
  says('history', 'The first stayed in range for 83 minutes.');
  assert.ok(first.every(view => view.state === 'inside') && last(first).secondsInRange === last(first).durationSeconds && Math.floor(last(first).durationSeconds / 60) === 83);
  says('history', 'The second, over about 33 hours, left its range, came back and ended outside it again.');
  assert.equal(Math.round(last(second).durationSeconds / 3600), 33);
  assert.equal(second.map(view => view.state).filter((state, index, all) => state !== all[index - 1]).join(' '), 'inside above inside above');
  says('history', 'The third was below its range at every check for a week. The contract recorded no time in range and no new fees, so it matched holding while its dollar value fell.');
  assert.ok(third.every(view => view.state === 'below') && last(third).durationSeconds === 7 * 86400 && last(third).secondsInRange === 0 && last(third).feesUSD === 0 && last(third).gapUSD === 0 && last(third).lpChangeUSD < 0);
  const { records } = validateMatchedComparison(JSON.parse(await file('examples/uniswap-v3-matched-week.json')));
  says('same-week', 'both in range at the start'); assert.equal(records.length, 2);
  // The market ran from 27 February to 28 March 2024 and settled 96 minutes and 47 seconds after maturity.
  const { block_headers: blocks } = JSON.parse(await file('examples/pendle-sdai-march-2024.json'));
  const at = number => new Date(Number(blocks[number].timestamp) * 1000).toISOString();
  assert.deepEqual([at(19315170), at(19529386)], ['2024-02-27T00:00:11.000Z', '2024-03-28T01:36:47.000Z']);
  says('sdai-case', 'from 27 February to 28 March 2024'); says('sdai-case', '96 minutes and 47 seconds after maturity');
});

test('links to Methods open the section they are about, and the share picture uses the labs’ words', async () => {
  assert.match(await file('liquidity.html'), /<a href="methods\.html#compare-widths"[^>]*>Teren methods ↗<\/a>/);
  assert.match(await file('lending.html'), /<a href="methods\.html#lending">Read the methods →<\/a>/);
  const picture = await file('assets/social-preview.svg');
  assert.match(picture, />Position<\/text>/); assert.doesNotMatch(picture, /Range LP/);
});
