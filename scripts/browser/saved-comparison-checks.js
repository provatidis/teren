import assert from 'node:assert/strict';
import { addExperiment, createExperiment, emptyLibrary, libraryJSON } from '../../public/data/saved-experiments.js';
import { LST_DEFAULTS } from '../../public/models/lst-loop-v2.js';
import { LOAN_DEFAULTS } from '../../public/models/collateral-loan-v2.js';
import { LOOP_DEFAULTS } from '../../public/models/borrowing-loop-v1.js';
import { DEFAULT_SCENARIO } from '../../public/models/cp50-v2.js';
import { DEFAULT_RANGE } from '../../public/models/cl-range-v2.js';

const KEY = 'degenerator-experiments-v1';
const lst = inputs => ({ model: 'lst-loop-v2', inputs: { ...LST_DEFAULTS, ...inputs } });
const loan = { collateral: 5, start: 2000, future: 1400, days: 90 }, price = 2534.123456;
const range = inputs => ({ model: 'cl-range-v2', inputs: { ...DEFAULT_RANGE, futurePrice: 2100, ...inputs } });
const SETS = {
  loops: [['Calm year', lst({})], ['Discount 20%', lst({ discount: 20 })], ['Market <b>lender</b>', lst({ discount: 35, oracleMode: 'market' }), 'What if the lender follows the market?']],
  loans: [['One loan', { model: 'collateral-loan-v2', inputs: { ...LOAN_DEFAULTS, ...loan, borrow: 5000 } }],
    ['Two rounds', { model: 'borrowing-loop-v1', inputs: { ...LOOP_DEFAULTS, ...loan, rounds: 2, borrowPercent: 60 } }], ['Four rounds', { model: 'borrowing-loop-v1', inputs: { ...LOOP_DEFAULTS, ...loan, rounds: 4, borrowPercent: 70 } }]],
  years: [['Supply earns nothing', { model: 'collateral-loan-v2', inputs: { ...LOAN_DEFAULTS, ...loan, days: 365, borrow: 5000, supplyAPR: 0 } }], ['No loan', { model: 'borrowing-loop-v1', inputs: { ...LOOP_DEFAULTS, ...loan, days: 365, rounds: 0 } }],
    ['Five years', { model: 'borrowing-loop-v1', inputs: { ...LOOP_DEFAULTS, ...loan, future: 2200, days: 1825, rounds: 5, borrowPercent: 75, supplyAPR: 10, borrowAPR: 6 } }]],
  targets: [['3× target', lst({ days: 730, borrowAPR: 6 })], ['5× target', lst({ days: 730, borrowAPR: 6, targetExposure: 5 })]],
  pools: [['Full range', { model: 'cp50-v2', inputs: { ...DEFAULT_SCENARIO, futurePrice: 2600, fees: 100 } }], ['Wide range', range({ futurePrice: 2600, lowerPrice: 1200, upperPrice: 3200, fees: 180 })], ['Narrow range', range({ futurePrice: 2600, fees: 420 })]],
  fees: [['Full range', { model: 'cp50-v2', inputs: { ...DEFAULT_SCENARIO, futurePrice: 2100, fees: 100 } }], ['Wide range', range({ lowerPrice: 1000, upperPrice: 3000, fees: 100 })], ['Narrow range', range({ fees: 100 })]],
  sides: [['Starts above its range', range({ lowerPrice: 1500, upperPrice: 1800, fees: 50 })], ['No fees yet', range({ fees: 0 })], ['Costs above fees', { model: 'cp50-v2', inputs: { ...DEFAULT_SCENARIO, futurePrice: 2100, fees: 100, openingCost: 150 } }]],
  large: [['Range $1,267.06–$5,068.25 · ETH → $9,876,543.21', range({ investment: 1e9, initialPrice: price, lowerPrice: price / 2, upperPrice: price * 2, futurePrice: 9876543.21, fees: 123456789.12 })],
    ['A deliberately long name that uses all of the eighty characters a name may have', { model: 'cp50-v2', inputs: { ...DEFAULT_SCENARIO, investment: 1e9, initialPrice: price, futurePrice: 1200, fees: 100, openingCost: 1234567.89 } }],
    ['Narrow', range({ investment: 1e9, initialPrice: price, lowerPrice: 2400, upperPrice: 2600, futurePrice: 1200, fees: 0 })]],
};
// Everything a reader could trip over in the tables on screen, in one reading.
const READ = `(async () => {
  const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 30))));
  const area = document.getElementById('experiments-comparison'), main = area.querySelector('.experiment-table'), wrong = [];
  for (const fold of area.querySelectorAll('details')) fold.open = true;
  await frames();
  if (document.documentElement.scrollWidth > innerWidth) wrong.push('the page is wider than the screen');
  const text = document.createRange(), stackedNow = table => table.classList.contains('is-stacked') && getComputedStyle(table).display === 'block';
  for (const table of area.querySelectorAll('.experiment-table')) {
    const names = [...table.querySelectorAll('thead th')].slice(1), stacked = stackedNow(table), edge = table.getBoundingClientRect();
    for (const row of table.querySelectorAll('tbody tr:not(.experiment-table-title, .experiment-table-remark)')) {
      let last = -Infinity, line = null;
      [...row.querySelectorAll('td')].forEach((cell, index) => {
        const value = cell.querySelector('.experiment-table-value, button'), say = what => wrong.push(what + ': ' + value.textContent.slice(0, 30));
        text.selectNodeContents(value); const box = text.getBoundingClientRect();
        if (parseFloat(getComputedStyle(value).fontSize) < 12) say('small text');
        if (box.left < edge.left - 1 || box.right > edge.right + 1) say('outside the table');
        if (value.matches('button') && value.getBoundingClientRect().height < 43.5) say('low button');
        if (stacked) {
          const name = cell.querySelector('.experiment-table-name');
          if (!name.checkVisibility() || name.textContent !== names[index].textContent) say('no name beside');
          return;
        }
        if (box.left < last + 2) say('touches its neighbour'); last = box.right;
        const left = value.matches('button') ? value.getBoundingClientRect().left : box.left;
        if (Math.abs(left - names[index].getBoundingClientRect().left - parseFloat(getComputedStyle(names[index]).paddingLeft)) > 2.5) say('not under its name');
        line ??= box.top; if (!value.matches('.is-text, button') && Math.abs(box.top - line) > 2) say('not on the line of its figure');
        if (value.matches('.is-text')) for (const node of value.childNodes) if (node.nodeType === 3) {
          let at = 0;
          for (const word of node.data.split(/[ -]/)) { text.setStart(node, at); text.setEnd(node, at + word.length); if (text.getClientRects().length > 1) say('cut word ' + word); at += word.length + 1; }
        }
      });
    }
  }
  for (const remark of area.querySelectorAll('.experiment-table-remark')) {
    text.selectNodeContents(remark); const box = text.getBoundingClientRect(), edge = remark.closest('table').getBoundingClientRect();
    if (box.left < edge.left - 1 || box.right > edge.right + 1 || box.width < edge.width * .6) wrong.push('the remark does not run along the table');
  }
  const stacked = stackedNow(main); let under = null;
  // The hidden names belong at the table, or a screen reader that reaches them moves the page away from it.
  if (stacked && Math.abs(main.querySelector('thead').getBoundingClientRect().top - main.getBoundingClientRect().top) > 4) wrong.push('the hidden names are away from the table');
  if (!stacked) {
    const box = main.getBoundingClientRect(); scrollTo({ top: scrollY + box.top + box.height / 2 - 200, behavior: 'instant' }); await frames();
    const tops = [...main.querySelectorAll('thead th')].slice(1).map(name => name.getBoundingClientRect().top);
    under = Math.round(Math.min(...tops) - document.querySelector('.topbar').getBoundingClientRect().bottom);
    for (const name of [...main.querySelectorAll('thead th')].slice(1)) { const place = name.getBoundingClientRect(); if (!name.contains(document.elementFromPoint(place.left + place.width / 2, place.bottom - 6))) wrong.push('a name is covered'); }
  }
  return { wrong: [...new Set(wrong)], stacked, under };
})()`;

export async function checkSavedComparison({ evaluate, click, text, navigate, base, call }) {
  await navigate(base + 'lending.html');
  const before = await evaluate(`localStorage.getItem('${KEY}')`), ids = {};
  let library = emptyLibrary(), count = 0;
  for (const [set, items] of Object.entries(SETS)) ids[set] = items.map(([name, draft, notes = '']) => {
    const id = '00000000-0000-4000-8000-' + String(++count).padStart(12, '0');
    library = addExperiment(library, createExperiment(draft, name, notes, { id, now: '2026-12-25T12:00:00.000Z' })); return id;
  });
  const size = (width, height = 740) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 });
  const settle = () => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 30))))');
  const compare = async set => {
    if (!await evaluate("document.getElementById('experiments-clear-selection').hidden")) await click('experiments-clear-selection');
    for (const id of ids[set]) await evaluate(`document.querySelector('[data-compare-id="${id}"]').click()`);
    await click('experiments-compare'); await settle();
  };
  const row = label => evaluate(`Array.from(Array.from(document.querySelectorAll('#experiments-comparison-table > .experiment-table tbody th')).find(name => name.textContent === ${JSON.stringify(label)})?.parentElement.querySelectorAll('.experiment-table-value') ?? [], value => value.innerText.replace(/\\s+/g, ' '))`);
  const remark = () => evaluate(`(() => { const row = document.querySelector('#experiments-comparison-table > .experiment-table .experiment-table-remark'); return row && [row.previousElementSibling.querySelector('th').textContent, row.textContent]; })()`);
  try {
    await evaluate(`localStorage.setItem('${KEY}', ${JSON.stringify(libraryJSON(library))})`);
    await size(402); await navigate(base + 'lending.html#saved-experiments'); await compare('loops');
    // The newest setup stands first, as in the list above the comparison.
    assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('#experiments-comparison-table > .experiment-table thead th'), name => name.textContent)"), ['Figure', 'Market <b>lender</b>', 'Discount 20%', 'Calm year']);
    assert.deepEqual(await row('Health factor'), ['0.92 Eligible for liquidation', '1.42', '1.42']);
    assert.deepEqual(await row('Difference vs holding (WETH)'), ['−4.2268', '−2.3728', '+0.0992']);
    assert.deepEqual(await row('Oracle'), ['Market price', 'Conversion rate', 'Conversion rate']);
    assert.deepEqual(await row('Time held'), [], 'A setting that is the same everywhere stays out of the table.');
    assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('#experiments-comparison-table summary'), fold => fold.textContent)"), ['More figures', '20 settings are the same', 'Notes']);
    assert.equal(await text('experiments-comparison-context'), 'Same starting wstETH, different conditions.');
    const first = await evaluate("document.querySelector('.experiment-table-value').getBoundingClientRect().top - document.getElementById('experiments-comparison').getBoundingClientRect().top");
    assert.ok(first < 240, 'The first result stands near the top of the comparison, at ' + first + 'px.');
    for (const width of [1280, 700, 402, 320, 268]) {
      await size(width); await settle();
      for (const set of Object.keys(SETS)) {
        await compare(set); const seen = await evaluate(READ), where = `${set} at ${width}px`;
        assert.deepEqual(seen.wrong, [], where);
        // Two prices in one value take more lines on a small phone. They do not cost the table its columns.
        if (seen.stacked) assert.ok(width < (['pools', 'fees', 'sides'].includes(set) ? 320 : 402) || set === 'large', where + ' has room for columns.');
        else assert.ok(seen.under >= 0 && seen.under <= 12, `${where}: the names stay under the top bar, now ${seen.under}px from it.`);
      }
    }
    await size(402); await compare('pools');
    assert.deepEqual(await row('Difference vs holding'), ['−$177.31', '−$45.94', '+$50.88']);
    assert.deepEqual(await row('ETH price to beat holding'), ['$1,593.45 to $2,450.87', '$1,530.84 to $2,531.77', '$1,280.00 to $2,880.00']);
    assert.match(await text('experiments-comparison-scope'), /^Assumed fee income and any entered costs are included and stay the same at every ETH price;/);
    assert.equal(await remark(), null, 'Different fees need no note.');
    // Equal fees favor the widest range in the row above, so the note stands right under it.
    await compare('fees');
    assert.deepEqual(await row('ETH price to beat holding'), ['$1,826.96 to $2,180.87', '$1,628.61 to $2,409.50', '$1,280.00 to $2,880.00']);
    assert.deepEqual(await remark(), ['ETH price to beat holding', 'These setups assume the same fees. In the same pool, a narrower range earns more while ETH stays inside it, so equal fees can make the wider one look better.']);
    await compare('sides'); assert.equal(await remark(), null);
    assert.deepEqual(await row('ETH price to beat holding'), ['None', 'None Matches at $2,000.00', 'Above $1,695.30']);
    await compare('loans'); assert.deepEqual(await row('ETH price to beat holding'), ['Above $2,015.29', 'Above $2,010.57', 'Above $2,509.28']);
    assert.equal((await row('Liquidation boundary (ETH price)')).length, 3, 'The boundary stands with the results, not under “More figures”.');
    await compare('years'); assert.deepEqual(await row('ETH price to beat holding'), ['Above liquidation $1,425.42', 'Any price', 'None']);
    // The same library on the liquidity page, where the card is narrower on a small phone.
    await navigate(base + 'liquidity.html#saved-experiments');
    for (const width of [402, 320]) for (const set of ['pools', 'fees', 'sides']) {
      await size(width); await settle(); await compare(set); const seen = await evaluate(READ);
      assert.deepEqual([seen.wrong, seen.stacked], [[], false], `${set} on the liquidity page at ${width}px`);
    }
    await navigate(base + 'lending.html#saved-experiments'); await size(402);
    // A turned phone or a resized window is measured again, both ways.
    await compare('loans');
    for (const [width, stacked] of [[268, true], [844, false], [268, true], [402, false]]) {
      await size(width); await settle(); const seen = await evaluate(READ);
      assert.deepEqual([seen.wrong, seen.stacked], [[], stacked], `Resized to ${width}px`);
    }
    await size(402); await compare('loops');
    await click('experiments-close-comparison');
    assert.deepEqual(await evaluate("[document.getElementById('experiments-comparison').hidden, document.activeElement.id]"), [true, 'experiments-compare']);
    await click('experiments-compare'); await settle();
    await evaluate("document.querySelectorAll('.experiment-table-actions button')[1].click()"); await settle();
    assert.equal(await evaluate("document.getElementById('lst-discount-input').value"), '20', 'Each button opens the setup above it.');
    console.log('PASS: saved experiments stand side by side with results first and only the settings that differ, the ETH prices at which each pool, loan and loop beats holding, a note where equal fees favor the wider range, in columns that fit from 268px to 1280px or one under another, under names that stay in view');
  } finally {
    await evaluate(before === null ? `localStorage.removeItem('${KEY}')` : `localStorage.setItem('${KEY}', ${JSON.stringify(before)})`);
    await evaluate("localStorage.removeItem('teren-lst-loop-draft-v1')");
    await size(320);
  }
}
