import assert from 'node:assert/strict';
import { fontWidth } from './font-width.js';
import { dragRangeToMax } from './touch-range.js';

// The borrowing loop's price slider: the loop beside holding on two bars, and stripes up to the price where it becomes eligible for liquidation.
export async function checkLoopPrice({ evaluate, click, fill, text, navigate, reload, base, call }) {
  const keys = ['teren-loop-draft-v1', 'teren-experiment-location-v1'];
  await navigate(base + 'lending.html#loops');
  const saved = await evaluate(`${JSON.stringify(keys)}.map(key => [key, localStorage.getItem(key)])`);
  const lessonLoop = async () => { await click('loop-reset'); for (const [key, value] of [['rounds', 3], ['swapCost', 0], ['supplyAPR', 0], ['borrowAPR', 0], ['future', 1500]]) await fill('loop-' + key, String(value)); };
  const press = change => evaluate(`document.querySelector('[data-loop-price="${change}"]').click()`);
  const pressed = () => evaluate("[...document.querySelectorAll('[data-loop-price][aria-pressed=true]')].map(button => button.textContent)");
  const slider = () => evaluate("(slider => [slider.min, slider.max, slider.value].map(Number))(document.getElementById('loop-slider'))");
  const lines = async () => { const all = []; for (const name of ['difference', 'net', 'hold', 'health', 'status']) all.push(await text('loop-' + name)); return all; };
  // Where the stripes and the bars end, against the prices and amounts they stand for.
  const drawn = () => evaluate(`(() => {
    const $ = id => document.getElementById(id), box = element => element.getBoundingClientRect(), number = id => Number($(id).textContent.replace('−', '-').replace(/[^0-9.-]/g, ''));
    const slider = $('loop-slider'), line = box(slider), zone = $('loop-slider-zone'), at = price => line.left + 14 + (price - slider.min) / (slider.max - slider.min) * (line.width - 28);
    const bars = ['net', 'hold'].map(name => { const bar = $('loop-' + name + '-bar'), start = box(bar.children[1]); return { width: box(bar.children[0]).width, start: start.left + start.width / 2 - box(bar).left, all: box(bar).width, value: number('loop-' + name) }; });
    const own = Number($('loop-collateral').value) * Number($('loop-start').value);
    return { striped: !zone.hidden, off: zone.hidden ? 0 : Math.abs(box(zone).right - at(number('loop-boundary-price'))), key: $('loop-zone-key').checkVisibility({ visibilityProperty: true }),
      bars: Math.max(...bars.map(bar => Math.abs(bar.width - Math.max(0, bar.value) / own * bar.start))), past: bars.some(bar => bar.width > bar.all + .5 || bar.start > bar.all) };
  })()`);
  try {
    await lessonLoop();
    assert.deepEqual([await slider(), await pressed()], [[500, 3500, 1500], ['−25%']]);
    assert.deepEqual(await lines(), ['$2,187.50 less than holding', '$5,312.50', '$7,500.00', 'Health factor: 1.29', 'Above the liquidation boundary']);
    assert.deepEqual([await text('loop-net-label'), await text('loop-worth-key'), await text('loop-zone-key')],
      ['Your loop', 'Your loop = assets minus debt, before any liquidation. White line = $10,000.00, where both started.', 'Striped = eligible for liquidation.']);
    assert.equal(await text('loop-net-note'), 'ETH value $14,062.50 minus debt; no borrowed cash remains.');
    assert.equal(await evaluate("/SAME ORIGINAL CAPITAL|Borrowed cash was spent buying ETH/.test(document.getElementById('lending-loops').textContent)"), false);

    // The line under the difference names the price that settles it, and the unwind names its own, a little higher.
    const needs = async () => [await text('loop-break-even'), await evaluate("(unwind => unwind.checkVisibility() ? [...unwind.children].map(line => line.textContent) : [])(document.getElementById('loop-unwind-versus'))")];
    assert.deepEqual(await needs(), ['It beats holding above $2,000.00/ETH.', ['$2,187.50 less than holding', 'Beats holding above $2,000.00/ETH']]);
    await click('loop-reset');
    assert.deepEqual(await needs(), ['It beats holding above $2,006.02/ETH.', ['$30.05 less than holding', 'Beats holding above $2,012.05/ETH']]);
    await fill('loop-days', '365'); await fill('loop-borrowAPR', '10');
    assert.deepEqual(await needs(), ['It beats holding above $2,090.07/ETH.', ['$254.76 less than holding', 'Beats holding above $2,096.36/ETH']]);
    await fill('loop-slider', '2089'); assert.equal(await text('loop-difference'), '$2.83 less than holding');
    await fill('loop-slider', '2091'); assert.equal(await text('loop-difference'), '$2.45 more than holding');
    await fill('loop-slider', '800'); assert.deepEqual(await needs(), ['It beats holding above $2,090.07/ETH.', []], 'A stopped unwind is not compared');
    await fill('loop-rounds', '0'); assert.deepEqual(await needs(), ['It beats holding at any ETH price.', []]);
    await fill('loop-days', '0'); assert.deepEqual(await needs(), ['It matches holding at any ETH price.', []]);
    await lessonLoop();

    // A drag sets the typed price, the results and the saved loop, and never moves its own scale.
    await fill('loop-slider', '1166.4');
    assert.deepEqual([await evaluate("document.getElementById('loop-future').value"), await slider(), await pressed()], ['1166', [500, 3500, 1166], []], 'A drag picks whole dollars');
    assert.deepEqual([(await lines()).slice(3), await evaluate("document.getElementById('loop-risk').dataset.state"), await evaluate("document.getElementById('loop-slider').getAttribute('aria-valuetext')")],
      [['Health factor: < 1.00', 'Eligible for liquidation'], 'eligible', '$1,166.00 per ETH']);
    await reload();
    assert.deepEqual([await evaluate("document.getElementById('loop-future').value"), (await slider())[2]], ['1166', 1166], 'A reload keeps the price');
    await press(0.5);
    assert.deepEqual([await pressed(), (await lines())[1]], [['−50%'], '$625.00']);

    // A price typed beyond the usual ends stretches the slider, and a usual one brings them back. A price the model refuses has no button.
    await fill('loop-future', '5000'); assert.deepEqual(await slider(), [500, 5000, 5000]);
    await fill('loop-slider', '1500'); assert.deepEqual(await slider(), [500, 5000, 1500], 'A drag keeps the scale it started on');
    await fill('loop-future', '200'); assert.deepEqual([await slider(), (await lines())[1], await evaluate("document.getElementById('loop-net-bar').children[0].getBoundingClientRect().width")], [[200, 3500, 200], '−$6,875.00', 0]);
    await press(1); assert.deepEqual(await slider(), [500, 3500, 2000]);
    await fill('loop-start', '9000000'); await press(1);
    assert.deepEqual([await slider(), await evaluate("document.querySelector('[data-loop-price=\"1.25\"]').disabled")], [[2250000, 10000000, 9000000], true]);

    // From an unfinished price, the slider still sets one.
    await lessonLoop(); await fill('loop-future', '');
    assert.equal(await evaluate("document.getElementById('loop-invalid').checkVisibility()"), true);
    await fill('loop-slider', '1200');
    assert.deepEqual([await evaluate("document.getElementById('loop-invalid').hidden"), (await lines())[3]], [true, 'Health factor: 1.03']);

    // The stripes and both bars stand where the amounts say, at any number of rounds. Without debt there are none.
    for (const rounds of [5, 3, 1, 0]) for (const price of [500, 900, 1500, 2000, 3500]) {
      await fill('loop-rounds', String(rounds)); await fill('loop-slider', String(price));
      const seen = await drawn(), at = rounds + ' rounds at $' + price + ': ';
      assert.deepEqual([seen.striped, seen.key, seen.past], [rounds > 0, rounds > 0, false], at + 'stripes, their key and the bars’ ends');
      assert.ok(seen.off < 1 && seen.bars < 1, at + 'the stripes are ' + seen.off + 'px and a bar ' + seen.bars + 'px off');
    }
    // A boundary below the slider leaves its line plain, and one above it stripes the whole line.
    await fill('loop-rounds', '1'); await fill('loop-borrowPercent', '10');
    assert.deepEqual([await text('loop-boundary-price'), (({ striped, key }) => [striped, key])(await drawn())], ['$227.27/ETH', [false, false]]);
    await fill('loop-borrowPercent', '50'); await fill('loop-borrowAPR', '100'); await fill('loop-days', '1825');
    assert.deepEqual(await evaluate("(zone => [zone.hidden, zone.style.width])(document.getElementById('loop-slider-zone'))"), [false, '100%']);
    await lessonLoop(); await fill('loop-rounds', '0');
    assert.deepEqual([await text('loop-net-label'), await text('loop-worth-key')], ['Supply only', 'White line = $10,000.00, where both started.']);

    // A finger drags it to its end.
    await call('Emulation.setDeviceMetricsOverride', { width: 402, height: 730, deviceScaleFactor: 1, mobile: true });
    await navigate(base + 'lending.html#loops'); await lessonLoop();
    await dragRangeToMax({ evaluate, call, fill }, 'loop-slider', { inset: 14 });
    assert.equal(await evaluate("document.getElementById('loop-future').value"), '3500');

    // The slider shares a phone's screen with the result, and a short laptop window shows it without scrolling the controls.
    const wider = await fontWidth(evaluate);
    for (const [width, height] of [[390, 730], [402, 730], [440, 780], [1024, 700], [1366, 640], [1440, 790]]) {
      const phone = width < 750;
      await call('Emulation.setDeviceMetricsOverride', { width: phone ? Math.ceil(width * wider) : width, height: Math.ceil(height * wider), deviceScaleFactor: 1, mobile: phone });
      await navigate(base + 'lending.html#loops'); await lessonLoop();
      // On a phone the slider is scrolled to the foot of the screen; the header's last row stays at its top.
      const seen = await evaluate(`(async () => { const box = selector => document.querySelector(selector).getBoundingClientRect();
        if (${phone}) { scrollTo({ top: box('#loop-slider').bottom + scrollY - innerHeight + 2, behavior: 'instant' }); await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))); }
        return { result: box('#loop-difference').top - box('.topbar').bottom, covered: document.getElementById('loop-quick-result').checkVisibility({ visibilityProperty: true }), spare: box('.loop-controls').bottom - box('#loop-slider').bottom }; })()`);
      if (phone) { assert.ok(seen.result >= 0, width + 'px: the header covers ' + -seen.result + 'px of the result'); assert.equal(seen.covered, false, width + 'px: the short result covers the full one'); }
      else assert.ok(seen.spare >= 0, width + 'x' + height + ': the slider is ' + -seen.spare + 'px below the controls that show');
    }

    // Nothing moves over the slider or the rounds, and every amount stays whole and readable. Which width wraps a line depends on
    // the computer's font, so every phone width is tried, with wider letters too, and with a very large loop.
    await navigate(base + 'lending.html#loops');
    await evaluate("window.wider = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, window.wider]; true");
    for (const [setup, spacing] of [['the lesson’s loop', 0], ['the lesson’s loop', 0.03], ['a $1.5 billion loop', 0], ['a $1.5 billion loop', 0.03]]) {
      await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
      await lessonLoop();
      if (setup !== 'the lesson’s loop') for (const [key, value] of [['collateral', 500000], ['start', 3000], ['future', 3000], ['borrowPercent', 70], ['days', 365], ['borrowAPR', 5]]) await fill('loop-' + key, String(value));
      await evaluate(`window.wider.replaceSync('.loop-layout * { letter-spacing: ${spacing}em !important; }')`);
      for (const width of [240, 268, ...Array.from({ length: 19 }, (_, step) => 300 + step * 10), 768, 1001, 1440]) {
        await call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: width < 750 });
        // Past 750px the page puts its parts back in their wide places with the next frame. Measure after that.
        await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
        const seen = await evaluate(`(() => {
          const $ = id => document.getElementById(id), box = element => element.getBoundingClientRect(), slider = $('loop-slider'), card = $('loop-outcome');
          const parts = [...document.querySelectorAll('#loop-build *, #loop-outcome *, [aria-labelledby=loop-conditions-title] *')].filter(part => part.checkVisibility() && !part.closest('[aria-hidden]') && !part.classList.contains('sr-only'));
          const amounts = [...card.querySelectorAll(':is(.loop-built, .loop-worth) strong > span:not([aria-hidden])')], low = Number(slider.min), high = Number(slider.max);
          const moved = new Set(), broken = new Set(); let first;
          while (!$('loop-round-down').disabled) $('loop-round-down').click();
          for (let rounds = 0; rounds <= 5; rounds++) {
            const edge = Number($('loop-boundary-price').textContent.replace(/[^0-9.]/g, '')) || low;
            for (const price of [low, edge * .999, edge, edge * 1.001, (low + high) / 2, high]) {
              slider.value = price; slider.dispatchEvent(new Event('input', { bubbles: true }));
              const places = parts.map(part => Math.round(box(part).top + scrollY)); first ??= places;
              places.forEach((top, index) => { if (top !== first[index]) moved.add((parts[index].id || parts[index].className || parts[index].localName) + ' at ' + rounds + ' rounds, ' + $('loop-future').value); });
              for (const amount of amounts) { const range = document.createRange(); range.selectNodeContents(amount); if (new Set([...range.getClientRects()].map(line => Math.round(line.top))).size > 1 || box(range).right > box(card).right - 12) broken.add(amount.id); }
            }
            if (rounds < 5) $('loop-round-up').click();
          }
          return { width: innerWidth, moved: [...moved].slice(0, 6), broken: [...broken], small: amounts.filter(amount => parseFloat(getComputedStyle(amount).fontSize) < 12).map(amount => amount.id), slides: Math.max(0, document.documentElement.scrollWidth - innerWidth) };
        })()`);
        assert.deepEqual(seen, { width, moved: [], broken: [], small: [], slides: 0 }, setup + ' at ' + width + 'px with ' + spacing + 'em wider letters');
      }
    }
    console.log('PASS: the borrowing loop’s price slider shows the loop beside holding and where liquidation begins, shares a screen with the result, and moves nothing');
  } finally {
    await evaluate(`${JSON.stringify(saved)}.forEach(([key, value]) => value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value))`);
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  }
}
