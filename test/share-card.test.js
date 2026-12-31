import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { cardHash } from '../scripts/lib/lesson-card.js';
import { shareCard, SHARE_CARDS } from '../scripts/lib/share-card.js';

const root = new URL('../public/', import.meta.url), file = name => readFile(new URL(name, root), 'utf8');
const words = html => html.replace(/<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/g, '').replace(/<br>/g, ' ').replace(/<[^>]+>/g, '\n').replaceAll('&amp;', '&');
const LABS = ['liquidity.html', 'lending.html', 'yield.html'];

test('Home, each lab, the sDAI month, One fall and The extra $10 have a picture of their own, drawn from what it says today', async () => {
  const drawn = JSON.parse(await readFile(new URL('../scripts/lesson-cards.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(SHARE_CARDS), ['index.html', ...LABS, 'yield-inspect.html', 'one-fall.html', 'extra-10.html']);
  assert.deepEqual((await readdir(new URL('assets/labs/', root))).sort(), LABS.map(page => page.replace('.html', '.png')).sort());
  for (const [page, { document, file: picture }] of Object.entries(SHARE_CARDS)) {
    const png = await readFile(new URL('assets/' + picture, root));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630], picture);
    assert.equal(drawn[page], cardHash(document), page + ': run scripts/render-lesson-cards.js.');
    assert.doesNotMatch(document, /undefined|NaN/, page);
  }
});

test('every page that is not a lesson links its picture and says what it shows', async () => {
  for (const page of (await readdir(root)).filter(name => name.endsWith('.html') && name !== '404.html')) {
    const html = await file(page), { file: picture, alt } = shareCard(page);
    for (const tag of ['property="og:image"', 'name="twitter:image"']) assert.ok(html.includes(`<meta ${tag} content="https://teren.sh/assets/${picture}">`), page + ' ' + tag);
    for (const tag of ['property="og:image:alt"', 'name="twitter:image:alt"']) assert.ok(html.includes(`<meta ${tag} content="${alt}">`), page + ' ' + tag);
  }
  assert.equal(shareCard('about.html'), SHARE_CARDS['index.html']);
});

test('Home’s picture is the example Home opens on', async () => {
  const home = words(await file('index.html')).replace(/\s+/g, ' '), said = words(SHARE_CARDS['index.html'].document).replace(/\s+/g, ' ');
  for (const phrase of ['DeFi lessons and experiments', 'Look closely.', 'Up $414, yet $86 behind holding.', 'Same as holding']) assert.ok(said.includes(phrase) && home.includes(phrase), phrase);
  assert.ok(said.includes('$1,000 in a pool, before fees. ETH rose from $2,000 to $4,000.'));
});

test('the sDAI month’s picture gives the recorded rate and days in the page’s words, and leaves the results open', async () => {
  const { document, alt } = SHARE_CARDS['yield-inspect.html'], said = words(document), page = words(await file('yield-inspect.html'));
  for (const phrase of ['Pendle · Historical case', 'A month of sDAI', 'Dai Savings Rate', '27 February', '10 March', '28 March 2024', 'Buy PT', 'Buy YT', 'Hold sDAI']) assert.ok(said.includes(phrase) && page.includes(phrase), phrase);
  // Its only amounts are the two rates and the days. What each choice paid stays on the page.
  assert.deepEqual(said.match(/\d[\d.,]*%?/g), ['5%', '15%', '27', '10', '28', '2024']);
  assert.equal(said.match(/^\?$/gm).length, 3);
  assert.equal(alt, 'Pendle · Historical case. A month of sDAI. The Dai Savings Rate from 27 February to 28 March 2024: 5%, then 15% from 10 March. The results of Buy PT, Buy YT and Hold sDAI are left open.');
  // Drawn to scale: from zero, 15% stands three times as high as 5%, and the rise falls 12.8 days into 30.
  const [, before, x, after] = document.match(/class="mint" d="M0 ([\d.]+)H([\d.]+)V([\d.]+)H100"/).map(Number);
  assert.ok(Math.abs((96 - after) / (96 - before) - 3) < 1e-9); assert.ok(Math.abs(x - 12.83 / 30 * 100) < .1);
});

test('One fall’s picture is the fall the page opens on, in the page’s words', async () => {
  const { document, alt } = SHARE_CARDS['one-fall.html'], said = words(document).replace(/\s+/g, ' '), page = words(await file('one-fall.html')).replace(/\s+/g, ' ');
  for (const phrase of ['One fall, four positions', 'ETH came back. The loan could stay $188 short.', 'Loan at risk', '$1,200', 'Pool', 'Loan', 'if liquidated', 'wstETH loop', 'PT and YT', '$812.50']) assert.ok(said.includes(phrase) && page.includes(phrase), phrase);
  assert.deepEqual([...document.matchAll(/<strong>([^<]+)<\/strong>/g)].map(match => match[1]), ['$1,000', '$812.50', '$1,000', '$1,000']);
  // Drawn to scale: the loan's bar stops where its $812.50 of $1,000 does, and the price crosses the dashed line at $1,250.
  assert.deepEqual([...document.matchAll(/<u style="width:([\d.]+)%"/g)].map(match => Number(match[1])), [100, 81.25, 100, 100]);
  const line = Number(document.match(/class="zone" style="top:([\d.]+)%"/)[1]), [, top, bottom] = document.match(/class="mint" d="M0 (\d+)L50 (\d+)L100 \1"/).map(Number);
  assert.ok(Math.abs((line - top) / (bottom - top) - 750 / 800) < 1e-9);
  assert.ok(document.includes(`class="amber" d="M${50 * 750 / 800} ${line}L50 ${bottom}L${100 - 50 * 750 / 800} ${line}"`));
  assert.equal(alt, 'One fall, four positions. ETH came back. The loan could stay $188 short. Each started with $1,000. ETH fell from $2,000 to $1,200, then returned to $2,000. Pool, wstETH loop, and PT and YT: $1,000. Loan, if liquidated: $812.50.');
});

test('The extra $10’s picture asks Home’s question over the sums the page opens with', async () => {
  const { document, alt } = SHARE_CARDS['extra-10.html'], read = html => words(html).replace(/\s+/g, ' '), said = read(document), page = read(await file('extra-10.html')).replace(/ (?=[.,])/g, '');
  for (const phrase of ['Staking on the borrowed $2,000', 'Interest on the loan', 'Compared with just holding', 'The extra $10', '+$80.00', '−$70.00', '+$10.00', 'Staking earns 4% a year. The loan costs 3.44%.']) assert.ok(said.includes(phrase) && page.includes(phrase), phrase);
  const question = 'Would you borrow $2,000 to earn another $10?'; assert.ok(said.includes(question) && read(await file('index.html')).includes(question));
  assert.deepEqual([...document.matchAll(/<strong>([^<]+)<\/strong>/g)].map(match => match[1]), ['+$80.00', '−$70.00', '+$10.00']);
  // Drawn to scale from zero: the loan's bar is as much of staking's as its interest is of the $80.
  const [earned, cost] = [...document.matchAll(/<u style="width:([\d.]+)%"/g)].map(match => Number(match[1]));
  assert.equal(earned, 100); assert.ok(Math.abs(cost - 2000 * (Math.exp(.0344) - 1) / 80 * 100) < 1e-9);
  assert.equal(alt, 'The extra $10. Would you borrow $2,000 to earn another $10? Staking earns 4% a year. The loan costs 3.44%. Staking on the borrowed $2,000: +$80.00. Interest on the loan: −$70.00. Compared with just holding: +$10.00.');
});

test('a lab’s picture uses the lab’s words and leaves every result open', async () => {
  const own = { 'liquidity.html': ['Liquidity lab', 'Change price, range or fees. Compare with holding.', 'Your position'],
    'lending.html': ['Lending lab', 'Supply ETH, borrow USDC, then change price or time.', 'Health factor', 'Liquidation boundary', 'Assets minus debt'],
    'yield.html': ['Yield trading lab', 'Buy PT', 'Buy YT'] };
  for (const [page, phrases] of Object.entries(own)) {
    const said = words(SHARE_CARDS[page].document), lab = words(await file(page));
    for (const phrase of phrases) assert.ok(said.includes(phrase) && lab.includes(phrase), page + ': ' + phrase);
    // A link to somebody's own setup shows this picture, so an amount in it could be wrong.
    assert.doesNotMatch(said, /\d/, page);
    assert.equal(said.match(/^\?$/gm).length, page === 'yield.html' ? 3 : 2, page);
  }
});
