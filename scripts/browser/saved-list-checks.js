import assert from 'node:assert/strict';
import { addExperiment, createExperiment, emptyLibrary, libraryJSON } from '../../public/data/saved-experiments.js';
import { LST_DEFAULTS } from '../../public/models/lst-loop-v2.js';
import { LOOP_DEFAULTS } from '../../public/models/borrowing-loop-v1.js';
import { DEFAULT_SCENARIO } from '../../public/models/cp50-v2.js';
import { DEFAULT_RANGE } from '../../public/models/cl-range-v2.js';

const KEY = 'degenerator-experiments-v1', price = 2534.123456;
const lst = (inputs, more = {}) => ({ model: 'lst-loop-v2', inputs: { ...LST_DEFAULTS, ...inputs }, ...more });
// In the order of the list, first on top.
const SETUPS = [
  ['Rates rise in month three', lst({ targetExposure: 8, borrowAPR: 5, rateChange: true, laterAPR: 25, changeDay: 90 }), 'Does the loop survive a rate spike?'],
  ['Market <b>lender</b> beside 2×', lst({ discount: 35, oracleMode: 'market' }, { comparison: { targetExposure: 2 } })],
  ['Calm year', lst({})],
  ['Four rounds', { model: 'borrowing-loop-v1', inputs: { ...LOOP_DEFAULTS, collateral: 5, start: 2000, future: 1400, days: 90, rounds: 4, borrowPercent: 70 } }],
  ['A deliberately long name that uses all of the eighty characters a name may have', { model: 'cl-range-v2', inputs: { ...DEFAULT_RANGE, investment: 1e9, initialPrice: price, lowerPrice: price / 2, upperPrice: price * 2, futurePrice: 9876543.21, fees: 123456789.12 } }],
  ['Full range', { model: 'cp50-v2', inputs: { ...DEFAULT_SCENARIO, futurePrice: 4000, fees: 100, openingCost: 12 } }],
];
const FRAMES = 'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 30))))';
// What else is drawn over the list, such as a result that stayed behind from the lab above it.
const COVER = `(() => { const area = document.getElementById('saved-experiments').getBoundingClientRect(), over = [];
  for (let y = Math.ceil(Math.max(area.top + 4, document.querySelector('.topbar').getBoundingClientRect().bottom + 4)); y < Math.min(area.bottom, innerHeight) - 4; y += 12) for (const x of [area.left + 40, area.left + area.width / 2, area.right - 40]) {
    const item = document.elementFromPoint(x, y); if (!item.closest('#saved-experiments')) over.push(item.closest('[id]').id);
  }
  return [...new Set(over)]; })()`;
// Everything a reader could trip over in the cards and the bar, in one reading.
const READ = `(async () => {
  await ${FRAMES};
  const wrong = [], text = document.createRange(), bar = document.getElementById('experiments-comparison-controls');
  if (document.documentElement.scrollWidth > innerWidth) wrong.push('the page is wider than the screen');
  for (const box of [...document.querySelectorAll('.experiment-entry'), bar]) {
    const edge = box.getBoundingClientRect(), seen = [], name = box === bar ? 'bar' : box.querySelector('h3').textContent.slice(0, 16);
    for (const item of box.querySelectorAll('h3, p, dt, dd, label, button')) {
      if (!item.checkVisibility() || !item.textContent.trim()) continue;
      text.selectNodeContents(item); const place = text.getBoundingClientRect(), say = what => wrong.push(name + ', ' + what + ': ' + item.textContent.slice(0, 30));
      if (place.left < edge.left - 1 || place.right > edge.right + 1) say('outside');
      if (item.scrollWidth > item.clientWidth + 1) say('cut');
      if (item.matches('button, label') && item.getBoundingClientRect().height < 43.5) say('low');
      for (const other of seen) if (Math.min(place.right, other.right) - Math.max(place.left, other.left) > 1 && Math.min(place.bottom, other.bottom) - Math.max(place.top, other.top) > 3) say('over another text');
      seen.push(place);
    }
  }
  return [...new Set(wrong)];
})()`;
const BAR = `(() => { const bar = document.getElementById('experiments-comparison-controls').getBoundingClientRect(), go = document.getElementById('experiments-compare'), box = go.getBoundingClientRect();
  return { inView: bar.top >= 0 && bar.bottom <= innerHeight, onTop: document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) === go, enabled: !go.disabled, listEnds: Math.round(document.getElementById('experiments-list').getBoundingClientRect().bottom) > innerHeight }; })()`;

export async function checkSavedList({ evaluate, click, fill, text, navigate, base, call }) {
  await navigate(base + 'lending.html');
  const before = await evaluate(`localStorage.getItem('${KEY}')`), id = index => '00000000-0000-4000-8000-' + String(index + 1).padStart(12, '0');
  const library = setups => libraryJSON(setups.map(([name, draft, notes = ''], index) => createExperiment(draft, name, notes, { id: id(index), now: '2026-12-25T12:00:00.000Z' })).reverse().reduce(addExperiment, emptyLibrary()));
  const size = (width, height = 730) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 });
  const settle = () => evaluate(FRAMES), shown = selector => evaluate(`Array.from(document.querySelectorAll(${JSON.stringify(selector)}), item => item.checkVisibility())`);
  const tick = async index => { await evaluate(`document.querySelector('[data-compare-id="${id(index)}"]').click()`); await settle(); };
  const open = async setups => { await evaluate(`localStorage.setItem('${KEY}', ${JSON.stringify(library(setups))})`); await navigate(base + 'about.html'); await navigate(base + 'lending.html#saved-experiments'); await settle(); };
  const middle = index => evaluate(`document.querySelector('[data-experiment-id="${id(index)}"]').scrollIntoView({ block: 'center', behavior: 'instant' })`);
  const results = index => evaluate(`Array.from(document.querySelectorAll('[data-experiment-id="${id(index)}"] > .experiment-entry-figures > div'), row => [row.children[0].textContent, row.children[1].textContent, row.classList.contains('is-warn')])`);
  const press = async key => { for (const type of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: 9 }); };
  try {
    await size(402); await open(SETUPS.slice(0, 5));
    assert.deepEqual(await shown('#experiments-controls'), [false], 'Five setups need no search.');
    await open(SETUPS); assert.deepEqual(await shown('#experiments-controls'), [true], 'Six setups can be searched.');

    // The labs keep a short result on a phone's screen. It leaves with its lab.
    for (const lab of ['#experiment', '#loops', '#lst-loops']) {
      await navigate(base + 'about.html'); await navigate(base + 'lending.html' + lab); await evaluate("document.getElementById('saved-experiments').open = true");
      for (const index of [0, 2, 5]) { await middle(index); await settle(); assert.deepEqual(await evaluate(COVER), [], `Over the list, below the lab at ${lab}`); }
    }
    await navigate(base + 'about.html'); await navigate(base + 'lending.html#saved-experiments'); await settle();

    // Closed cards show the results and every liquidation warning. The rest waits under More.
    assert.deepEqual(await shown('.experiment-entry-more'), SETUPS.map(() => false));
    assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('.experiment-entry h3'), name => name.textContent)"), SETUPS.map(([name]) => name), 'Names are text, never HTML.');
    assert.deepEqual(await results(0), [['Difference vs holding', '−8.1511 WETH', false], ['Health factor', '0.90 · Eligible for liquidation', true], ['Liquidation boundary reached', 'Around day 197.8', true]]);
    assert.deepEqual((await results(1)).map(([label, , warned]) => [label, warned]), [['Your setup · vs holding', false], ['Your setup · health factor', true]]);
    assert.match((await results(3))[1][1], / · Eligible for liquidation$/);
    assert.deepEqual((await results(5)).map(([label]) => label), ['Position after fees & costs', 'Difference vs holding']);
    assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('.experiment-entry-toggle'), item => item.textContent)"), ['Notes and more', 'More', 'More', 'More', 'More', 'More']);

    // The bar arrives with the first tick, stays on screen while the list runs on, and says what a tick did.
    for (const width of [1280, 700, 402, 320, 268]) {
      await size(width); await settle();
      for (const more of [false, true]) {
        await evaluate(`document.querySelectorAll('.experiment-entry-toggle').forEach(item => { if ((item.getAttribute('aria-expanded') === 'true') !== ${more}) item.click(); })`);
        const where = `${width}px, ${more ? 'open' : 'closed'}`;
        await middle(0); await tick(0); assert.deepEqual(await evaluate(READ), [], where);
        assert.equal(await text('experiments-selection'), '1 selected. Add one or two more.');
        let bar = await evaluate(BAR); assert.ok(bar.inView && !bar.enabled, `${where}: the bar follows from the first tick.`);
        if (width < 700) assert.ok(bar.listEnds, 'The list runs on below the screen.');
        await tick(3); assert.deepEqual(await evaluate(READ), [], where + ', mixed');
        assert.equal(await text('experiments-selection'), 'Compare wstETH loops with other wstETH loops. Clear the selection to switch model families.');
        assert.ok((await evaluate(BAR)).inView, where + ': the message is on screen.');
        await tick(1); assert.deepEqual(await evaluate(READ), [], where + ', two'); bar = await evaluate(BAR);
        assert.equal(await text('experiments-selection'), '2 of 3 selected.'); assert.ok(bar.inView && bar.onTop && bar.enabled, `${where}: Compare can be pressed.`);
        await click('experiments-clear-selection');
        assert.equal(await evaluate('document.activeElement.dataset.compareId'), id(1), 'Clearing returns focus to the setup ticked last.');
      }
    }

    // With the keyboard, no control stops behind the bar or the top bar.
    for (const width of [402, 268]) {
      await size(width); await tick(0); await evaluate("document.querySelector('[data-compare-id]').focus()");
      const visited = new Set();
      for (let step = 0; step < 24; step++) {
        await press('Tab'); await settle();
        const hidden = await evaluate(`(() => { const item = document.activeElement; if (!item.closest('.experiment-entry')) return ''; const box = item.getBoundingClientRect();
          return box.bottom > document.getElementById('experiments-comparison-controls').getBoundingClientRect().top + 1 || box.top < document.querySelector('.topbar').getBoundingClientRect().bottom - 1 ? item.textContent + ' ' + Math.round(box.top) : ''; })()`);
        assert.equal(hidden, '', `${width}px: a focused control is hidden.`);
        visited.add(await evaluate("document.activeElement.closest('.experiment-entry')?.dataset.experimentId"));
      }
      assert.ok(visited.size >= 4, 'The keyboard reaches several cards.');
      await click('experiments-clear-selection');
    }

    // A filter keeps the selection and says so. An opened card stays open when the list is drawn again.
    await size(402); await tick(0); await tick(1); await fill('experiments-search', 'calm'); await settle();
    assert.equal(await text('experiments-selection'), '2 of 3 selected. Selection is kept while filtering.');
    await fill('experiments-search', ''); await settle(); assert.equal(await text('experiments-selection'), '2 of 3 selected.');
    await evaluate("Array.from(document.querySelectorAll('.experiment-entry-more button')).find(item => item.textContent === 'Edit name / notes').click()");
    await fill('experiment-name', 'Renamed'); await click('experiment-save-confirm'); await settle();
    assert.deepEqual(await evaluate("[document.querySelector('.experiment-entry h3').textContent, document.querySelector('.experiment-entry-more').checkVisibility()]"), ['Renamed', true]);
    await click('experiments-compare'); await settle();
    assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('#experiments-comparison-table > .experiment-table thead th'), name => name.textContent)"), ['Figure', 'Renamed', 'Market <b>lender</b> beside 2×']);
    console.log('PASS: saved experiments are short cards with every liquidation warning in view, and Compare stays on screen from the first tick, from 268px to 1280px');
  } finally {
    await evaluate(before === null ? `localStorage.removeItem('${KEY}')` : `localStorage.setItem('${KEY}', ${JSON.stringify(before)})`);
    await size(320);
  }
}
