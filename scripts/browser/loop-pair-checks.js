import assert from 'node:assert/strict';
import { fontWidth } from './font-width.js';

const AMOUNT = "text => Number((text.match(/−?\\$[\\d,.]+/)?.[0] ?? '').replace('−', '-').replace(/[$,]/g, ''))";

// Comparing two loops on a phone: both stand beside the price slider, where the single result was. A wider page keeps the result and the table.
export async function checkLoopPair({ evaluate, click, fill, text, navigate, reload, base, call }) {
  const keys = ['teren-loop-draft-v1', 'teren-experiment-location-v1'];
  await navigate(base + 'lending.html#loops');
  const saved = await evaluate(`${JSON.stringify(keys)}.map(key => [key, localStorage.getItem(key)])`);
  const size = (width, height) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
  const settle = () => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))))');
  const shows = id => evaluate(`document.getElementById('${id}').checkVisibility({ visibilityProperty: true })`);
  const reference = rounds => evaluate(`{ const field = document.getElementById('loop-reference-rounds'); field.value = '${rounds}'; field.dispatchEvent(new Event('change', { bubbles: true })); }`);
  const compareLesson = async () => {
    await click('loop-reset');
    for (const [key, value] of [['rounds', 3], ['swapCost', 0], ['supplyAPR', 0], ['borrowAPR', 0], ['future', 1500]]) await fill('loop-' + key, String(value));
    await click('loop-compare-toggle');
  };
  const side = async part => {
    const lines = []; for (const line of ['name', 'net', 'health', 'status']) lines.push((await text('loop-pair-' + part + '-' + line)).replaceAll('\u00a0', ' '));
    return [...lines, await evaluate(`document.getElementById('loop-pair-${part}').dataset.state`)];
  };
  const rows = () => evaluate("[...document.querySelectorAll('#loop-compare-rows tr')].filter(row => row.checkVisibility()).map(row => row.cells[0].textContent)");
  // How far a control moves on the screen when it is used.
  const moves = (id, use) => evaluate(`(async () => { const control = document.getElementById('${id}'); control.scrollIntoView({ block: 'center', behavior: 'instant' });
    const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))); await frames();
    const { top } = control.getBoundingClientRect(); ${use}; await frames(); return Math.abs(Math.round(control.getBoundingClientRect().top - top)); })()`);
  try {
    await size(402, 730);
    await navigate(base + 'lending.html#loops'); await compareLesson();
    assert.deepEqual([await shows('loop-pair'), await shows('loop-outcome')], [true, false], 'The two loops take the single result’s place');
    assert.deepEqual([await text('loop-pair-title'), await text('loop-pair-difference'), await text('loop-pair-context'), await text('loop-pair-hold')],
      ['Your setup vs the reference', '$937.50 less than the reference', 'At $1,500.00/ETH, with no time elapsed.', '$7,500.00']);
    assert.deepEqual(await side('setup'), ['Your setup · 3 rounds', '$5,312.50', 'Health factor: 1.29', 'Above the boundary at $1,166.67', 'above']);
    assert.deepEqual(await side('reference'), ['Reference · 1 round', '$6,250.00', 'Health factor: 1.80', 'Above the boundary at $833.33', 'above']);
    assert.deepEqual([await text('loop-pair-key'), await text('loop-zone-key'), await text('loop-compare-show')],
      ['Both loops = assets minus debt, before any liquidation. White line = $10,000.00, where all three started.', 'Striped = eligible for liquidation. Top: your setup. Bottom: reference.', 'See the comparison ↑']);
    // Under the controls the table keeps only what the two loops' own card does not show.
    assert.deepEqual([await rows(), await shows('loop-reference-difference')], [['ETH price to beat holding', 'Supplied ETH', 'USDC debt'], false]);

    // Each loop turns at its own boundary, and a reload keeps both.
    await fill('loop-slider', '1000');
    assert.deepEqual([(await side('setup')).slice(1), (await side('reference')).slice(1)],
      [['$625.00', 'Health factor: 0.86', 'Eligible for liquidation below $1,166.67', 'eligible'], ['$2,500.00', 'Health factor: 1.20', 'Above the boundary at $833.33', 'above']]);
    await reload();
    assert.deepEqual([await shows('loop-pair'), await text('loop-pair-difference')], [true, '$1,875.00 less than the reference']);
    await fill('loop-slider', '700');
    assert.deepEqual([(await side('setup'))[4], (await side('reference'))[4]], ['eligible', 'eligible']);
    await reference(0);
    assert.deepEqual(await side('reference'), ['Reference · supply only', '$3,500.00', 'Health factor: No debt', 'No loan to liquidate', 'no-debt']);
    await fill('loop-slider', '1500'); await reference(3);
    assert.equal(await text('loop-pair-difference'), 'Matches the reference');
    await click('loop-reference-shared'); await fill('loop-reference-borrow', '30');
    assert.deepEqual([(await side('setup'))[0], (await side('reference')).slice(0, 2)], ['Your setup · 3 rounds at 50%', ['Reference · 3 rounds at 30%', '$6,457.50']]);

    // An unfinished reference keeps the card's room, says where to look, and moves nothing under the finger.
    for (const value of ['', '3', '30', '999', '40']) assert.ok(await moves('loop-reference-borrow', `control.value = '${value}'; control.dispatchEvent(new Event('input', { bubbles: true }))`) <= 1, 'Typing "' + value + '" moves the field');
    await fill('loop-reference-borrow', '');
    assert.deepEqual([await shows('loop-pair'), await shows('loop-outcome'), await shows('loop-invalid'), await text('loop-fix-input')], [false, false, true, 'Go to the first field ↓']);
    assert.equal(await text('loop-zone-key'), 'Striped = eligible for liquidation. Top: your setup. Bottom: reference.');
    await click('loop-fix-input'); await settle();
    assert.equal(await evaluate('document.activeElement.id'), 'loop-reference-borrow');
    await fill('loop-future', '');
    assert.equal(await text('loop-fix-input'), 'Go to the first field ↑');
    await fill('loop-future', '1500'); await fill('loop-reference-borrow', '30');
    assert.deepEqual([await shows('loop-pair'), await shows('loop-invalid')], [true, false]);

    // The control in use stays in place while the result above it changes, both ways.
    await compareLesson();
    for (const [id, times] of [['loop-reference-shared', 2], ['loop-compare-toggle', 2]]) for (let time = 0; time < times; time++) assert.ok(await moves(id, 'control.click()') <= 1, id + ' moves when it is pressed');

    // The way to the comparison brings both loops and the slider to one screen, with nothing over them.
    const wider = await fontWidth(evaluate);
    for (const [width, height] of [[402, 730], [440, 780]]) {
      await size(Math.ceil(width * wider), Math.ceil(height * wider));
      await navigate(base + 'lending.html#loops'); await compareLesson(); await click('loop-compare-show'); await settle();
      assert.equal(await evaluate('document.activeElement.id'), 'loop-pair');
      const seen = await evaluate("(() => { const box = selector => document.querySelector(selector).getBoundingClientRect(); return { above: box('#loop-pair').top - box('.topbar').bottom, below: innerHeight - box('#loop-slider').bottom, covered: document.getElementById('loop-quick-result').checkVisibility({ visibilityProperty: true }) }; })()");
      assert.ok(seen.above >= 0 && seen.below >= 0 && !seen.covered, width + 'px: ' + JSON.stringify(seen));
      // Further down, the short result waits until the reader's own loop has gone under the header too.
      for (const [part, covered] of [['setup-net', false], ['setup-bar', true]]) {
        await evaluate(`scrollBy({ top: document.getElementById('loop-pair-${part}').getBoundingClientRect().top - document.querySelector('.topbar').getBoundingClientRect().bottom - 2, behavior: 'instant' })`); await settle();
        assert.equal(await shows('loop-quick-result'), covered, width + 'px: the short result with the loop’s ' + part + ' under the header');
      }
    }

    // Turned to a wide page, the result, the whole table and its own link come back. The slider keeps a line for each loop.
    await size(1280, 800); await settle();
    assert.deepEqual([await shows('loop-pair'), await shows('loop-outcome'), await shows('loop-reference-difference'), (await rows()).length, await text('loop-compare-show')], [false, true, true, 7, 'See the comparison ↓']);
    // The table names the price each loop needs, and what stands there without one. No figure breaks, on a tablet or with amounts in the millions.
    const needs = () => evaluate("[...document.querySelectorAll('#loop-compare-rows tr')[1].cells].map(cell => cell.textContent)");
    assert.deepEqual(await needs(), ['ETH price to beat holding', 'Above $2,000.00', 'Above $2,000.00']);
    await reference(0); assert.equal((await needs())[2], 'None · always the same');
    await fill('loop-supplyAPR', '2'); await fill('loop-days', '365'); assert.equal((await needs())[2], 'Any price');
    await fill('loop-supplyAPR', '50'); await fill('loop-days', '1825'); assert.equal((await needs())[1], 'Above liquidation');
    await compareLesson(); await reference(1); await fill('loop-borrowAPR', '5'); await fill('loop-days', '365');
    for (const start of [2000, 123456]) {
      await fill('loop-start', String(start)); await fill('loop-future', String(start)); if (start > 2000) await fill('loop-collateral', '50');
      for (const width of [240, 320, 344, 360, 390, 430, 751, 768, 820, 900, 1024]) {
        await size(width, 800); await settle();
        const split = await evaluate(`[...document.querySelectorAll('#loop-compare-rows td')].filter(cell => cell.checkVisibility()).flatMap(cell => [...cell.firstChild.data.matchAll(/\\S+/g)].filter(word => {
          const range = document.createRange(); range.setStart(cell.firstChild, word.index); range.setEnd(cell.firstChild, word.index + word[0].length);
          return new Set([...range.getClientRects()].map(line => Math.round(line.top))).size > 1; }).map(word => word[0]))`);
        assert.deepEqual(split, [], width + 'px at $' + start + ': figures broken over two lines');
      }
    }
    await size(1280, 800); await settle();
    assert.deepEqual(await evaluate("[...document.querySelectorAll('.loop-slide-line')].map(line => line.checkVisibility())"), [true, true]);
    await click('loop-compare-show'); await settle();
    assert.equal(await evaluate('document.activeElement.id'), 'loop-round-comparison');
    await click('loop-compare-toggle');
    assert.deepEqual([await evaluate("[...document.querySelectorAll('.loop-slide-line')].map(line => line.checkVisibility())"), await text('loop-zone-key')], [[true, false], 'Striped = eligible for liquidation.']);

    // Over the slider, both loops' rounds and every phone width: nothing moves, each amount stays whole and readable,
    // and the stripes and bars end where the figures say. Wider letters and a very large loop too.
    await size(390, 844); await navigate(base + 'lending.html#loops');
    await evaluate("window.wider = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, window.wider]; true");
    for (const [setup, spacing] of [['the lesson’s loop', 0], ['the lesson’s loop', 0.03], ['a $1.5 billion loop', 0], ['a $1.5 billion loop', 0.03]]) {
      await size(390, 844); await compareLesson();
      if (setup !== 'the lesson’s loop') for (const [key, value] of [['collateral', 500000], ['start', 3000], ['future', 3000], ['borrowPercent', 70], ['days', 365], ['borrowAPR', 5]]) await fill('loop-' + key, String(value));
      await evaluate(`window.wider.replaceSync('.loop-layout * { letter-spacing: ${spacing}em !important; }')`);
      for (const width of [240, 268, ...Array.from({ length: 19 }, (_, step) => 300 + step * 10), 750]) {
        await size(width, 844);
        const seen = await evaluate(`(() => {
          const $ = id => document.getElementById(id), box = element => element.getBoundingClientRect(), amount = ${AMOUNT}, slider = $('loop-slider'), card = $('loop-pair');
          const parts = [...document.querySelectorAll('#loop-build *, #loop-pair, #loop-pair *, [aria-labelledby=loop-conditions-title] *, #loop-compare-toggle')].filter(part => part.checkVisibility() && !part.closest('[aria-hidden]') && !part.classList.contains('sr-only'));
          const amounts = [...card.querySelectorAll('strong > span:not([aria-hidden])')], low = Number(slider.min), high = Number(slider.max), line = box(slider), own = Number($('loop-collateral').value) * Number($('loop-start').value);
          const moved = new Set(), broken = new Set(), drawn = new Set(); let first;
          const look = when => {
            const places = parts.map(part => Math.round(box(part).top + scrollY)); first ??= places;
            places.forEach((top, index) => { if (top !== first[index]) moved.add((parts[index].id || parts[index].className || parts[index].localName) + ' at ' + when); });
            for (const figure of amounts) { const range = document.createRange(); range.selectNodeContents(figure); if (new Set([...range.getClientRects()].map(row => Math.round(row.top))).size > 1 || box(range).right > box(card).right - 12) broken.add(figure.id); }
            for (const [part, zone] of [['setup', 'loop-slider-zone'], ['reference', 'loop-slider-zone-reference'], ['hold']]) {
              const [bar, start] = $('loop-pair-' + part + '-bar').children, net = $('loop-pair-' + part + (zone ? '-net' : '')).textContent, middle = box(start).left + box(start).width / 2 - box(bar).left;
              if (/^−?[$][\\d,.]+$/.test(net) && Math.abs(box(bar).width - Math.max(0, amount(net)) / own * middle) > 1) drawn.add(part + ' bar at ' + when);
              if (!zone) continue;
              const edge = amount($('loop-pair-' + part + '-status').textContent);
              if ($(zone).hidden !== !(edge > low)) drawn.add(part + ' stripes at ' + when);
              else if (edge > low && Math.abs(box($(zone)).right - Math.min(line.right, line.left + 14 + (edge - low) / (high - low) * (line.width - 28))) > 1) drawn.add(part + ' stripes end at ' + when);
            }
          };
          const set = (id, value, type) => { $(id).value = value; $(id).dispatchEvent(new Event(type, { bubbles: true })); };
          for (const rounds of [0, 1, 3, 5]) { set('loop-rounds', rounds, 'input');
            for (const other of [0, 2, 5]) { set('loop-reference-rounds', other, 'change'); const edge = amount($('loop-pair-setup-status').textContent) || low;
              for (const price of [low, edge * .999, edge * 1.001, high]) { set('loop-slider', price, 'input'); look(rounds + ' and ' + other + ' rounds, ' + $('loop-future').value); } } }
          return { width: innerWidth, moved: [...moved].slice(0, 6), broken: [...broken], drawn: [...drawn].slice(0, 6), small: [...card.querySelectorAll('span, p, h2')].filter(part => part.checkVisibility() && part.textContent && parseFloat(getComputedStyle(part).fontSize) < 12).map(part => part.id), slides: Math.max(0, document.documentElement.scrollWidth - innerWidth) };
        })()`);
        assert.deepEqual(seen, { width, moved: [], broken: [], drawn: [], small: [], slides: 0 }, setup + ' at ' + width + 'px with ' + spacing + 'em wider letters');
      }
    }
    console.log('PASS: on a phone two loops stand beside the price slider, each with its own stripes, and a wider page keeps the full table');
  } finally {
    await evaluate(`${JSON.stringify(saved)}.forEach(([key, value]) => value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value))`);
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  }
}
