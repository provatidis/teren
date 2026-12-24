import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { cardHash } from '../scripts/lib/lesson-card.js';
import { shareCard, SHARE_CARDS } from '../scripts/lib/share-card.js';

const root = new URL('../public/', import.meta.url), file = name => readFile(new URL(name, root), 'utf8');
const words = html => html.replace(/<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/g, '').replace(/<br>/g, ' ').replace(/<[^>]+>/g, '\n').replaceAll('&amp;', '&');
const LABS = ['liquidity.html', 'lending.html', 'yield.html'];

test('Home and each lab have a picture of their own, drawn from what it says today', async () => {
  const drawn = JSON.parse(await readFile(new URL('../scripts/lesson-cards.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(SHARE_CARDS), ['index.html', ...LABS]);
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
