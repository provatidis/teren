import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { HOME_EXAMPLES } from '../public/lib/home-examples.js';
import { readYieldArrival, yieldExampleSource, yieldFromHome } from '../public/lib/yield-links.js';

const root = new URL('../public/', import.meta.url);
const file = path => readFile(new URL(path, root), 'utf8');
const plain = html => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
// The first heading is the one shown while a page starts.
const heading = html => plain([...html.matchAll(/<h1[^>]*>[\s\S]*?<\/h1>/g)].at(-1)[0]);

test('each lab carries the name Home gives it', async () => {
  const home = await file('index.html');
  const links = [...home.matchAll(/<a class="home-tool home-lab-link" href="([^"#]+)[^"]*">([\s\S]*?)<\/a>/g)].map(([, page, name]) => [page, plain(name).replace(' →', '')]);
  assert.deepEqual(links, [['liquidity.html', 'Liquidity lab'], ['lending.html', 'Lending lab'], ['yield.html', 'Yield trading lab']]);
  for (const [page, name] of links) assert.equal(heading(await file(page)), name, page);
  assert.match(await file('ui/workspaces.js'), /experiment: \['HYPOTHETICAL MODELS', 'Liquidity lab', /, 'Coming back to the lab from another tool shows the same title.');
  const lab = await file('yield.html');
  for (const tag of ['<title>', 'property="og:title" content="', 'name="twitter:title" content="']) assert.ok(lab.includes(tag + 'Yield trading lab · '), tag);
});

test('no page or label uses a name that was replaced, or a capital V for a Uniswap version', async () => {
  const names = (await readdir(root, { recursive: true })).filter(name => /\.(html|js)$/.test(name));
  assert.ok(names.length > 100);
  for (const name of names) {
    const text = await file(name);
    // Labels set in capitals throughout, such as UNISWAP V2-STYLE, keep them.
    assert.doesNotMatch(text, /V[23]-style|V2 pool snapshot|V3 position|Compare liquidity scenarios|[Ss]plit the yield/, name);
  }
  const lab = await file('liquidity.html');
  for (const id of ['source-pool-tab', 'source-position-tab']) {
    const label = plain(new RegExp('<button id="' + id + '"[^>]*>[^<]*</button>').exec(lab)[0]);
    assert.equal(label, id === 'source-pool-tab' ? 'Uniswap v2 pool' : 'Uniswap v3 position');
    assert.ok(lab.includes('hidden>' + label + '</a>'), 'The menu link to it says the same.');
  }
});

test('one line above the lessons in every topic', async () => {
  const line = html => [.../<div class="learn-meta">([\s\S]*?)<\/div>/.exec(html)[1].matchAll(/<span[^>]*>([^<]*)<\/span>/g)].map(match => match[1]).join(' · ');
  assert.equal(line(await file('learn.html')), 'Open any lesson · Progress saves in this browser.');
  for (const page of ['lending-learn.html', 'yield-learn.html']) assert.equal(line(await file(page)), 'Four lessons · Open any lesson · Progress saves in this browser.', page);
  // One place says whether progress is being saved, for every chapter.
  assert.ok((await file('lib/lesson-start.js')).includes("saved ? 'Progress saves in this browser.' : 'Saving is unavailable. You can keep learning in this tab.'"));
  for (const name of ['learning', 'applied-learning', 'management-learning', 'lending-learning', 'yield-learning']) {
    const text = await file('ui/' + name + '.js');
    assert.match(text, /showSaving\(/, name);
    assert.doesNotMatch(text, /'(Progress sav|Saving is unavailable)/, name);
  }
});

test('Home describes itself the same way to search engines and in link previews', async () => {
  const home = await file('index.html');
  const said = ['name="description"', 'property="og:description"', 'name="twitter:description"'].map(tag => new RegExp('<meta ' + tag + ' content="([^"]*)"').exec(home)?.[1]);
  assert.deepEqual(new Set(said), new Set(['Move a price or a rate and see what happens to a pool deposit, a loan or a yield trade. DeFi lessons and experiments. No wallet connection.']));
});

test('Home’s yield example opens the lab at its chart, as the reader’s own to change', () => {
  const { yield: example } = HOME_EXAMPLES;
  for (const n of [0, example.start, example.point, example.steps]) {
    const url = new URL(example.lab(n), 'https://teren.sh/');
    assert.deepEqual(readYieldArrival(url.search), { place: 'path', ask: null, marked: true, search: '?from=home' }, 'step ' + n);
    assert.deepEqual([yieldFromHome(url.search), yieldFromHome('?from=home')], [true, true]);
    assert.equal(yieldExampleSource(url.search), null, 'Edits are kept, as they are in the other two labs.');
  }
  assert.equal(readYieldArrival('?from=home&show=path&ask=falling').ask, null, 'Home asks no lesson question.');
  for (const search of ['', '?from=lesson&show=path', '?from=home&from=home&show=path']) assert.equal(yieldFromHome(search), false, search);
  assert.equal(readYieldArrival('?show=path').place, null);
});
