import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { cardHash } from '../scripts/lib/lesson-card.js';
import { shareCard, SHARE_CARDS } from '../scripts/lib/share-card.js';

const root = new URL('../public/', import.meta.url), file = name => readFile(new URL(name, root), 'utf8');
const words = html => html.replace(/<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/g, '').replace(/<br>/g, ' ').replace(/<[^>]+>/g, '\n').replaceAll('&amp;', '&');
const LABS = ['liquidity.html', 'lending.html', 'yield.html'];

test('Home, each lab and the sDAI month have a picture of their own, drawn from what it says today', async () => {
  const drawn = JSON.parse(await readFile(new URL('../scripts/lesson-cards.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(SHARE_CARDS), ['index.html', ...LABS, 'yield-inspect.html']);
  assert.deepEqual((await readdir(new URL('assets/labs/', root))).sort(), LABS.map(page => page.replace('.html', '.png')).sort());
  for (const [page, { document }] of Object.entries(SHARE_CARDS)) {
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
