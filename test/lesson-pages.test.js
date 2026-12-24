import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { LEARNING_ROUTES } from '../public/lib/entry-links.js';
import { LESSON_ADDRESSES, lessonAddress, lessonAt, lessonFromLink, lessonRoute, pageLesson } from '../public/lib/lesson-pages.js';
import { cameFromLending } from '../public/lib/lesson-visit.js';
import { forgetLendingReturn, readLendingReturn, saveLendingReturn } from '../public/data/lending-return.js';
import { loanHash } from '../public/lib/lending-links.js';
import { LOAN_DEFAULTS } from '../public/models/collateral-loan-v1.js';
import { loopHash } from '../public/lib/loop-links.js';
import { LOOP_DEFAULTS } from '../public/models/borrowing-loop-v1.js';
import { LESSON_HEADS } from '../scripts/lib/lesson-heads.js';
import { lessonCard, lessonCardAlt, lessonCardHash } from '../scripts/lib/lesson-card.js';
import { lessonPage, lessonPages } from '../scripts/lib/lesson-pages.js';

const root = new URL('../public/', import.meta.url);
const text = html => html.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const element = (html, id) => text(new RegExp('<(\\w+)\\b[^>]*\\bid="' + id + '"[^>]*>([^<]*)</\\1>').exec(html)?.[2] ?? '');
const meta = (html, name) => text(new RegExp('<meta (?:name|property)="' + name + '" content="([^"]*)">').exec(html)?.[1] ?? '');
const pages = await lessonPages(root);

test('every lesson has one short address of its own', async () => {
  assert.equal(LESSON_ADDRESSES.length, 25);
  assert.deepEqual(LESSON_ADDRESSES.map(lessonRoute).sort(), Object.keys(LEARNING_ROUTES).sort());
  assert.equal(new Set(LESSON_ADDRESSES).size, 25);
  // An address must not hide a page or a folder of the site, nor be hidden by one.
  const taken = (await readdir(root)).map(name => name.replace(/\.html$/, ''));
  for (const address of LESSON_ADDRESSES) {
    assert.match(address, /^[a-z]+(?:-[a-z]+)*$/);
    assert.ok(!taken.includes(address), address);
    assert.equal(lessonAddress(lessonRoute(address)), address);
    for (const path of ['/' + address, '/' + address + '.html', '/project/' + address]) assert.equal(lessonAt(path), address);
  }
  assert.throws(() => lessonAddress('learn.html#lesson=unknown'), RangeError);
  assert.throws(() => lessonAddress('toString'), RangeError);
  for (const path of ['/', '/learn.html', '/toString', '/price-impact/', '/price-impact.js']) assert.equal(lessonAt(path), null, path);
  for (const address of ['toString', '', 'price-impact.html']) assert.equal(lessonRoute(address), null);
});

test('a link from before the lessons had pages opens the same lesson, and nothing else does', () => {
  for (const route of Object.keys(LEARNING_ROUTES)) {
    const [page, name] = route.split('#');
    assert.equal(lessonFromLink(page, '#' + name), route);
    assert.equal(lessonFromLink(page, '#' + name + '&extra=1'), null);
    if (page !== 'yield-learn.html') assert.equal(lessonFromLink('yield-learn.html', '#' + name), null);
  }
  assert.equal(lessonFromLink('learn.html', '#lesson=swap-impact&layout=play'), 'learn.html#lesson=swap-impact');
  assert.equal(lessonFromLink('learn.html', '#applied=between-samples'), 'learn.html#applied=claim-tokens');
  for (const hash of ['', '#', '#learn', '#lesson=', '#lesson=toString', '#lesson=pool-share&layout=play', '#lesson=pool-share&lesson=pool-share']) assert.equal(lessonFromLink('learn.html', hash), null, hash);
});

test('a page names its lesson for its own chapter only', () => {
  assert.equal(pageLesson('learn.html#lesson=', 'impermanent-loss'), 'loss-vs-profit');
  assert.equal(pageLesson('learn.html#manage=', 'impermanent-loss'), null);
  assert.equal(pageLesson('lending.html#loop-lesson=', 'unwind-a-loop'), 'unwind');
  assert.equal(pageLesson('learn.html#lesson=', ''), null);
});

test('a lesson’s page says what it is before any script runs', () => {
  assert.deepEqual([...pages.keys()], LESSON_ADDRESSES.map(address => address + '.html'));
  assert.deepEqual(Object.keys(LESSON_HEADS), [...LESSON_ADDRESSES]);
  for (const address of LESSON_ADDRESSES) {
    const html = pages.get(address + '.html'), { title, description } = LESSON_HEADS[address], route = lessonRoute(address);
    for (const name of ['og:title', 'twitter:title']) assert.equal(meta(html, name), title, address);
    for (const name of ['description', 'og:description', 'twitter:description']) assert.equal(meta(html, name), description, address);
    for (const name of ['og:image', 'twitter:image']) assert.equal(meta(html, name), 'https://teren.sh/assets/lessons/' + address + '.png', address);
    for (const name of ['og:image:alt', 'twitter:image:alt']) assert.equal(meta(html, name), lessonCardAlt(address), address);
    assert.equal(meta(html, 'og:url'), 'https://teren.sh/' + address);
    assert.ok(html.includes('<link rel="canonical" href="https://teren.sh/' + address + '">'), address);
    const topic = { 'learn.html': 'Liquidity', 'lending.html': 'Lending', 'yield-learn.html': 'Yield trading' }[route.split('#')[0]];
    assert.ok(text(html).includes('<title>' + LEARNING_ROUTES[route] + ' · ' + topic + ' lessons · Teren</title>'), address);
    assert.ok(html.includes('<body data-lesson="' + address + '"'), address);
    const prefix = ['manage', 'applied'].find(name => route.includes('#' + name)) ?? { Liquidity: 'learn', Lending: 'lend', 'Yield trading': 'yl' }[topic];
    // The page asks the question the link asked. Only one lesson's shown example is up, so its page leaves that out.
    const heading = element(html, prefix + (prefix === 'learn' ? '-lesson-title' : '-title'));
    assert.equal(heading, address === 'impermanent-loss' ? 'Did I beat holding?' : title, address);
    assert.ok(element(html, prefix + '-intro').length > 40, address + ' has its opening');
    assert.match(element(html, prefix + (prefix === 'lend' ? '-question' : '-prediction-question')), /\?$/, address + ' has its first question');
    if (topic === 'Liquidity') {
      const shown = ['essential', 'management', 'applied'].filter(name => !/ hidden/.test(new RegExp('<article\\b[^>]*id="learn-' + name + '"[^>]*>').exec(html)[0]));
      assert.deepEqual(shown, [{ learn: 'essential', manage: 'management', applied: 'applied' }[prefix]], address);
    }
  }
});

test('no two lessons share a title, a description or an opening', () => {
  const heads = Object.values(LESSON_HEADS);
  for (const part of ['title', 'description']) assert.equal(new Set(heads.map(head => head[part])).size, heads.length, part);
  for (const { title, description } of heads) {
    assert.match(title, /\?$/);
    assert.ok(title.length <= 60 && description.length <= 160, title);
    assert.doesNotMatch(title + description, /'|"/, title);
  }
});

test('a template that no longer fits the lessons stops the build', async () => {
  const template = await readFile(new URL('learn.html', root), 'utf8');
  await assert.rejects(lessonPage('price-impact', template.replace('id="learn-intro"', 'id="learn-opening"')), /one plain element #learn-intro, not 0/);
  await assert.rejects(lessonPage('range-width', template.replace('id="learn-management"', 'id="other"')), /learn-management/);
  await assert.rejects(lessonPage('nothing', template), /No lesson has the address nothing/);
});

test('every lesson has its own picture, drawn from what the lesson says today', async () => {
  const drawn = JSON.parse(await readFile(new URL('../scripts/lesson-cards.json', import.meta.url), 'utf8'));
  assert.deepEqual((await readdir(new URL('assets/lessons/', root))).sort(), LESSON_ADDRESSES.map(address => address + '.png').sort());
  for (const address of LESSON_ADDRESSES) assert.equal(drawn[address], lessonCardHash(address), address + ': run scripts/render-lesson-cards.js.');
  for (const address of LESSON_ADDRESSES) {
    const card = lessonCard(address);
    assert.ok(card.includes('<b class="q">?</b>'), address + ' leaves its answer open');
    assert.ok(card.includes('<h4>' + LESSON_HEADS[address].title + '</h4>'));
    assert.doesNotMatch(card, /undefined|NaN/);
  }
});

test('the lending lessons lead back to the lab the reader came from', () => {
  const memory = (values = {}) => ({ getItem: key => values[key] ?? null, setItem: (key, value) => { values[key] = String(value); }, removeItem: key => { delete values[key]; } });
  const storage = memory();
  assert.equal(readLendingReturn(() => storage), null);
  const loan = loanHash(LOAN_DEFAULTS), loop = loopHash(LOOP_DEFAULTS);
  for (const [lab, search, hash, address] of [['loan', '', loan, loan], ['loan', '?from=lesson', loan, '?from=lesson' + loan], ['loops', '', loop, loop],
    // An address that names no setup, or another lab's, still leads back to the lab the reader was in.
    ['loops', '', '#somewhere', '#loops'], ['lst', '?x=1', '', '#lst-loops'], ['loops', '', loan, '#loops']]) {
    assert.equal(saveLendingReturn(lab, search, hash, () => storage), true);
    assert.deepEqual(readLendingReturn(() => storage), { lab, address }, lab + ' ' + search + hash);
  }
  // What a campaign or an app adds to the address does not cost the reader the setup, and does not come along.
  for (const [added, mark] of [['?utm_source=conference', ''], ['?fbclid=x&ref=y', ''], ['?from=lesson&utm_source=x', '?from=lesson'], ['?utm_source=x&from=lesson', '?from=lesson'], ['?from=home', '']]) {
    for (const [lab, hash] of [['loan', loan], ['loops', loop]]) {
      assert.equal(saveLendingReturn(lab, added, hash, () => storage), true);
      assert.deepEqual(readLendingReturn(() => storage), { lab, address: mark + hash }, lab + ' ' + added);
    }
  }
  assert.equal(saveLendingReturn('other', '', loan, () => storage), false);
  forgetLendingReturn(() => storage);
  assert.equal(readLendingReturn(() => storage), null);
  // It counts only for a reader who came from the lab, or from one lending lesson to the next.
  const site = 'https://teren.sh';
  for (const path of ['/lending.html', '/lending', '/lending-learn.html', '/health-factor', '/loop-price-fall', '/wsteth-discount.html']) assert.equal(cameFromLending(site + path, site), true, path);
  for (const from of ['', 'nonsense', site + '/', site + '/yield.html', site + '/price-impact', site + '/toString', 'https://example.com/lending.html']) assert.equal(cameFromLending(from, site), false, from);
  for (const bad of ['{', '{}', '[]', '{"lab":"other","address":"lending.html"}', '{"lab":"loan","address":"https://example.com/"}']) assert.equal(readLendingReturn(() => memory({ 'teren-lending-return-v1': bad })), null, bad);
  assert.equal(readLendingReturn(() => { throw new Error('blocked'); }), null);
});
