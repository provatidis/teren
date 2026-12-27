import assert from 'node:assert/strict';
import { fontWidth } from './font-width.js';

// On a phone, Home and each lab open on the control and its result. The liquidity labs and the sandbox hold one
// order for every screen. The yield lab keeps one copy of every part and moves it, so a computer shows its own places.
export async function checkPhoneStarts({ evaluate, navigate, click, fill, text, call, base }) {
  const size = (width, height) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
  const settle = () => evaluate('new Promise(resolve => { let left = 8; const step = () => --left ? requestAnimationFrame(step) : resolve(); requestAnimationFrame(step); })');
  // Which of these are not wholly on the screen, below the header.
  const missing = selectors => evaluate(`(() => { const under = document.querySelector('.topbar').getBoundingClientRect().bottom;
    return ${JSON.stringify(selectors)}.filter(selector => { const node = document.querySelector(selector), box = node?.getBoundingClientRect(); return !node?.checkVisibility() || box.top < under - 1 || box.bottom > innerHeight; }); })()`);
  const shown = selector => evaluate(`Boolean(document.querySelector(${JSON.stringify(selector)})?.checkVisibility())`);
  // The parts in the order the page holds them, which is the order a screen reader and the Tab key follow.
  const order = selectors => evaluate(`(() => { const nodes = ${JSON.stringify(selectors)}.map(selector => [selector, document.querySelector(selector)]);
    return nodes.sort((a, b) => a[1].compareDocumentPosition(b[1]) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1).map(([selector]) => selector); })()`);
  const wide = () => evaluate('document.documentElement.scrollWidth > innerWidth');
  const open = async route => { await navigate(base + 'about.html'); await navigate(base + route); await settle(); };
  const words = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).innerText.replace(/\\s+/g, ' ').trim()`);
  await navigate(base + 'about.html');
  const saved = await evaluate('[Object.entries(localStorage), Object.entries(sessionStorage)]');
  const clear = () => evaluate('localStorage.clear(); sessionStorage.clear()');
  // A computer without the site's usual fonts shows a wider one. The phone is then as much larger, so that both
  // hold the same words.
  const wider = await fontWidth(evaluate);
  const phone = (width, height) => size(Math.ceil(width * wider), Math.ceil(height * wider));
  const full = ['.scenario-totals', '#scenario-explorer-gap', '#scenario-fees-included', '#scenario-price-slider', '.scenario-assets', '#scenario-explorer-start', '#scenario-explorer-help', '.scenario-metrics', '#scenario-verdict', '#scenario-meaning', '#scenario-economics', '.scenario-figure', '.quick-changes'];
  const range = ['.cl-state-line', '.cl-totals', '#cl-gap', '#cl-explorer', '#cl-explorer-holds', '.cl-price-presets', '#cl-state-note', '.cl-metrics', '#cl-reference', '#cl-meaning', '#cl-economics'];
  const yieldParts = ['.yield-path', '#split-rates', '#split-try-rate', '#split-reading', '#yield-plot-panel', '[aria-labelledby=split-title]', '#comparison'];
  try {
    // An iPhone 17 shows 402 by 730 above Safari's bar.
    await phone(402, 730); await clear();

    // Home, returning: both ways back stay together above the example, whose slider is on the first screen.
    await navigate(base + 'yield.html'); await fill('split-switch', '30');
    await navigate(base + 'pool-balances'); await evaluate("document.querySelector('.learn-lesson input[type=radio]').click()");
    await open('');
    assert.deepEqual(await order(['#home-continue', '#home-experiment', '.home-choose', '#home-example']), ['#home-experiment', '#home-continue', '.home-choose', '#home-example']);
    assert.deepEqual(await missing(['#home-experiment', '#home-continue', '#home-example-slider']), []);
    assert.equal(await shown('.home-description'), false, 'A returning reader has read the introduction.');
    for (const id of ['home-experiment', 'home-continue']) assert.ok(await evaluate(`document.getElementById('${id}').getBoundingClientRect().height`) >= 44, id);
    await clear(); await open('');
    assert.equal(await shown('.home-description'), true, 'A first visit keeps the introduction.');

    // The full-range lab: both results, how far they are apart, the fees they include and the slider. The setup is one row.
    await open('liquidity.html#experiment');
    assert.deepEqual(await missing(['#workspace-title', '#scenario-setup-summary', '#scenario-hold-value', '#scenario-lp-value', '#scenario-fees-included', '#scenario-price-slider', '#scenario-explorer-gap']), []);
    assert.deepEqual(await order(full), full);
    assert.equal(await words('#scenario-setup-summary'), 'Edit prices, fees & costs Invested $5,000.00');
    assert.equal(await words('#scenario-fees-included'), 'Position includes $0.00 assumed fees · $0.00 costs');
    assert.equal(await words('#scenario-explorer-gap'), '$34.83 behind holding');
    // The slider moves the token amounts, so both are seen together: from the results to the last amount is less than a screen.
    const reach = (first, last) => evaluate(`document.querySelector('${last}').getBoundingClientRect().bottom - document.querySelector('${first}').getBoundingClientRect().top < innerHeight - document.querySelector('.topbar').getBoundingClientRect().height`);
    assert.equal(await reach('.scenario-totals', '.scenario-assets'), true);
    // Impermanent loss and the fees needed follow them, still on the slider's screen once the page is scrolled to it.
    const together = (first, last) => evaluate(`(() => { const top = document.querySelector('${first}'); top.scrollIntoView({ block: 'start', behavior: 'instant' }); const end = document.querySelector('${last}').getBoundingClientRect().bottom - top.getBoundingClientRect().top;
      const room = innerHeight - document.querySelector('.topbar').getBoundingClientRect().bottom; scrollTo(0, 0); return end <= room; })()`);
    assert.equal(await together('.scenario-totals', '#scenario-break-even'), true);
    assert.deepEqual([await words('#scenario-hold-return'), await words('#scenario-lp-return')], ['+12.50% vs. investment', '+11.80% vs. investment']);
    for (const hidden of ['#example-start', '#experiment-entry', '#workspace-subtitle', '#scenario-form']) assert.equal(await shown(hidden), false, hidden);
    // Back at the starting price the position matches holding; assumed fees then put it ahead by exactly those fees.
    await click('scenario-explorer-start');
    assert.deepEqual([await text('scenario-lp-value'), await text('scenario-hold-value'), await text('scenario-explorer-gap')], ['$5,000.00', '$5,000.00', 'Level with holding']);
    await fill('scenario-fees', '100');
    assert.deepEqual([await text('scenario-lp-value'), await text('scenario-hold-value'), await text('scenario-explorer-gap')], ['$5,100.00', '$5,000.00', '$100.00 ahead of holding']);
    await click('scenario-setup-summary'); await settle();
    assert.deepEqual(await missing(['#scenario-investment']), [], 'One tap reaches the first field.');
    assert.equal(await shown('#scenario-controls h3'), false, 'The row says what this is, once.');
    await fill('scenario-investment', '8000'); await fill('scenario-fees', '50'); await fill('scenario-opening-cost', '5');
    assert.equal(await words('#scenario-setup-summary'), 'Edit prices, fees & costs Invested $8,000.00');
    assert.equal(await words('#scenario-fees-included'), 'Position includes $50.00 assumed fees · $5.00 costs');
    await click('scenario-setup-summary'); await settle();
    assert.equal(await shown('#scenario-form'), false);
    await fill('scenario-investment', ''); await settle();
    assert.equal(await shown('#scenario-investment-error'), true, 'A setup that needs correcting opens.');
    // A quick change stands below what it changes, so it leads back up: the heading, its message and the new result together.
    await clear(); await open('liquidity.html#experiment'); await click('scenario-setup-summary');
    await evaluate("document.querySelector('.quick-changes').open = true; document.querySelector('[data-experiment=half]').click()"); await settle();
    assert.equal(await evaluate('document.activeElement.id'), 'scenario-results');
    assert.deepEqual(await missing(['#scenario-heading', '#experiment-status']), []);
    await click('scenario-setup-summary'); await evaluate("document.querySelector('[data-experiment=double]').click()"); await settle();
    assert.deepEqual(await missing(['#scenario-heading', '#experiment-status', '#scenario-hold-value', '#scenario-lp-value', '#scenario-price-slider', '#scenario-explorer-gap']), []);
    assert.equal(await words('#scenario-fees-included'), 'Position includes $0.00 assumed fees · $0.00 costs');
    // A phone turned on its side is wide: the setup opens beside the results, and turning back keeps the control in hand.
    await evaluate("document.getElementById('scenario-price-slider').focus()");
    await size(874, 402); await settle();
    assert.deepEqual([await shown('#scenario-form'), await evaluate('document.activeElement.id')], [true, 'scenario-price-slider']);
    await phone(402, 730); await settle();
    assert.deepEqual([await shown('#scenario-form'), await evaluate('document.activeElement.id')], [false, 'scenario-price-slider']);

    // The range lab: results side by side, the slider and what the claim holds.
    await clear(); await open('liquidity.html#range-lab');
    assert.deepEqual(await missing(['#cl-setup-summary', '#cl-hold-value', '#cl-value', '#cl-gap', '#cl-explorer', '#cl-explorer-holds']), []);
    assert.equal(await words('#cl-gap'), '$478.41 behind holding');
    // Both labs open on the same numbers, so this lab's full-range reference is what the other lab shows.
    assert.deepEqual(await evaluate("[['cl-future', 'scenario-future'], ['cl-investment', 'scenario-investment'], ['cl-start', 'scenario-start'], ['cl-fees', 'scenario-fees']].map(ids => new Set(ids.map(id => document.getElementById(id).value)).size)"), [1, 1, 1, 1]);
    assert.equal(await evaluate("document.getElementById('cl-full-value').textContent === document.getElementById('scenario-lp-value').textContent"), true);
    assert.deepEqual(await order(range), range);
    assert.equal(await together('#cl-gap', '#cl-break-even'), true);
    const notes = async point => { await evaluate(`document.querySelector('#range-lab [data-range-price=${point}]').click()`); return words('#cl-state-note'); };
    assert.match(await notes('above'), /^At \$[\d,.]+, your claim is all USDC\. It earns no trading fees until the price is back in your range\.$/);
    assert.match(await notes('below'), /^At \$[\d,.]+, your claim is all ETH\. It earns no trading fees until the price is back in your range\.$/);

    // The sandbox: what you pay and receive, then the pool's price beside the average you get.
    await clear(); await open('liquidity.html#swap-sandbox');
    assert.deepEqual(await missing(['#reset', '#swap-amount', '#swap-output']), []);
    assert.deepEqual(await order(['.stats', '.trade-card', '.curve-card']), ['.trade-card', '.stats', '.curve-card']);
    assert.deepEqual([await words('#swap-form .quote-details > div:first-child'), await words('#swap-form .quote-details > div:nth-child(2) dd')], ['Pool price $2,000.00 per ETH', '$1,974.32 per ETH']);
    assert.deepEqual(await evaluate("['.trade-card', '.stats', '.curve-card', '.loss-card', '.activity-card'].map(card => document.querySelector('#mechanics-workspace ' + card).getBoundingClientRect().top).every((top, index, all) => !index || top > all[index - 1])"), true, 'The cards are seen in the order the page holds them.');
    await fill('swap-amount', '5'); await click('swap-button'); await settle();
    assert.equal(await words('#quote-pool-price'), (await text('price')) + ' per ETH');
    assert.notEqual(await text('price'), '$2,000.00');

    // The yield lab: both tokens explained, the slider and its result, and the way to an early sale.
    await clear(); await open('yield.html');
    assert.equal(await words('#split-basis'), 'A 1,000 USDC deposit is split in two. The principal token (PT) redeems the principal at maturity. The yield token (YT) earns the interest until then, less a 5% fee. Here YT costs 20.00 USDC.');
    assert.deepEqual(await missing(['#yield-compare-link', '#path-title', '#split-basis', '#split-switch', '#split-rates', '#split-reading']), []);
    assert.deepEqual(await order(yieldParts), yieldParts);
    assert.equal(await shown('.yield-question'), false);
    assert.ok(await evaluate("document.getElementById('yield-compare-link').getBoundingClientRect().height") >= 44);
    await fill('split-price', '0.035');
    assert.match(await words('#split-basis'), /Here YT costs 35\.00 USDC\.$/);
    await fill('split-price', 'x');
    assert.deepEqual([await shown('#split-reading'), await shown('#yield-path-error')], [false, true], 'No earlier answer stays beside a setup that cannot be read.');
    await fill('split-price', '0.02');
    assert.equal(await shown('#split-reading'), true);

    // Amounts never leave their box: the two results stand side by side while they fit, and stack when they do not.
    const cards = selector => evaluate(`(() => { const found = [...document.querySelectorAll(${JSON.stringify(selector)})].slice(0, 2); const tops = found.map(card => Math.round(card.getBoundingClientRect().top));
      const spill = found.map(card => { const range = document.createRange(); range.selectNodeContents(card.querySelector('strong')); return Math.round(range.getBoundingClientRect().right - card.getBoundingClientRect().right); });
      return { beside: tops[0] === tops[1], inside: Math.max(...spill) < 0 }; })()`);
    for (const [width, larger, beside] of [[402, 1, true], [375, 1, true], [320, 1.4, false]]) {
      await phone(width, 730); await clear();
      for (const [route, selector] of [['liquidity.html#experiment', '.scenario-totals > div'], ['liquidity.html#range-lab', '.cl-totals > .cl-total']]) {
        await open(route);
        if (larger > 1) await evaluate(`(() => { const all = [...document.querySelectorAll('main *')], sizes = all.map(node => parseFloat(getComputedStyle(node).fontSize)); all.forEach((node, i) => node.style.setProperty('font-size', sizes[i] * ${larger} + 'px', 'important')); })()`);
        await settle();
        assert.deepEqual(await cards(selector), { beside, inside: true }, route + ' at ' + width + 'px, text times ' + larger);
        if (larger === 1) assert.equal(await wide(), false, route + ' at ' + width);
      }
    }
    for (const route of ['', 'liquidity.html#experiment', 'liquidity.html#range-lab', 'liquidity.html#swap-sandbox', 'yield.html']) { await size(320, 730); await open(route); assert.equal(await wide(), false, route + ' at 320'); }

    // On a computer the liquidity labs hold the same order beside an open setup: results, the distance from holding
    // and the slider on a laptop's first screen, and the token amounts with them where the window allows.
    const key = async (name, code) => { for (const type of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: name, code: name, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code }); };
    const near = ['#workspace-title', '#scenario-hold-value', '#scenario-lp-value', '#scenario-explorer-gap', '#scenario-fees-included', '#scenario-price-slider'];
    const nearRange = ['#cl-hold-value', '#cl-value', '#cl-gap', '#cl-explorer', '#cl-explorer-holds'];
    for (const [width, height, rest, restRange] of [[1440, 790, ['#scenario-hold-usdc', '#scenario-lp-usdc', '#scenario-explorer-start'], ['.cl-price-presets']], [1280, 720, [], []], [1024, 768, [], []], [1000, 768, [], []]]) {
      await phone(width, height); await clear(); await open('liquidity.html#experiment');
      assert.deepEqual(await missing([...near, ...rest]), [], 'full range at ' + width);
      assert.deepEqual([await shown('#scenario-form'), await shown('#example-start'), await shown('#scenario-setup-summary'), await wide()], [true, true, false, false]);
      // Tab goes from the slider to what stands under it.
      await evaluate("document.getElementById('scenario-price-slider').focus()"); await key('Tab', 9);
      assert.equal(await evaluate('document.activeElement.id'), 'scenario-explorer-start');
      await open('liquidity.html#range-lab');
      assert.deepEqual(await missing([...nearRange, ...restRange]), [], 'price range at ' + width);
      await evaluate("document.getElementById('cl-explorer').focus()"); await key('Tab', 9);
      assert.equal(await evaluate('document.activeElement.dataset.rangePrice'), 'below');
      assert.equal(await wide(), false);
    }
    // The slider stays where it is while it is dragged: nothing above it takes a line more at one price than at another.
    // These widths are for the site's usual font; a wider one wraps at others.
    if (wider < 1.02) for (const width of [375, 390, 402, 768, 820, 1024, 1440]) for (const [route, id] of [['liquidity.html#experiment', 'scenario-price-slider'], ['liquidity.html#range-lab', 'cl-explorer']]) {
      await size(width, 800); await clear(); await open(route);
      assert.equal(await evaluate(`(() => { const slider = document.getElementById('${id}'), low = Number(slider.min), high = Number(slider.max), places = new Set();
        for (let step = 0; step <= 40; step++) { slider.value = low + (high - low) * step / 40; slider.dispatchEvent(new Event('input', { bubbles: true })); places.add(Math.round(slider.getBoundingClientRect().top + scrollY)); }
        return places.size; })()`), 1, route + ' at ' + width);
    }
    // A quick change stands below the results here too, and leads back up to its message and what it changed.
    await phone(1440, 790); await clear(); await open('liquidity.html#experiment');
    await evaluate("document.querySelector('.quick-changes').open = true; document.querySelector('[data-experiment=break-even]').click()"); await settle();
    assert.equal(await evaluate('document.activeElement.id'), 'scenario-results');
    assert.equal(await words('#scenario-explorer-gap'), 'Level with holding');
    assert.deepEqual(await missing(['#experiment-status', '#scenario-hold-value', '#scenario-lp-value', '#scenario-explorer-gap', '#scenario-price-slider']), []);

    // The menu scrolls away with the page: held in place it covered the edge of the results.
    for (const route of ['liquidity.html#experiment', 'liquidity.html#range-lab']) {
      await open(route);
      assert.equal(await evaluate("(() => { scrollTo({ top: 600, behavior: 'instant' }); const under = document.querySelector('.topbar').getBoundingClientRect().bottom, end = document.getElementById('experiment-tools').getBoundingClientRect().bottom; return end <= under; })()"), true, route);
    }
    // The sandbox on a computer: the swap's button and all four totals share the window, and the amounts keep to one line.
    for (const [width, height] of [[1440, 790], [768, 1024]]) {
      await phone(width, height); await clear(); await open('liquidity.html#swap-sandbox');
      await fill('swap-amount', '5'); await click('swap-button'); await settle();
      await evaluate("document.querySelector('#mechanics-workspace .workspace').scrollIntoView({ block: 'start', behavior: 'instant' })");
      assert.deepEqual(await missing(['.stats', '#portfolio', '#price', '#liquidity', '#share', '#swap-amount', '#swap-output', '#swap-done', '#swap-button']), [], 'sandbox at ' + width);
      assert.deepEqual(await evaluate("[...document.querySelectorAll('#mechanics-workspace .stat strong')].map(amount => amount.scrollWidth <= amount.clientWidth && amount.getBoundingClientRect().height < 50)"), [true, true, true, true]);
      assert.deepEqual([await text('price'), await wide()], ['$1,814.32', false]);
    }

    // The parts that do move are the yield lab's, with the phone's extra lines away. Turning a phone or
    // narrowing a window moves them, and back again; the others keep their order throughout.
    const computer = async route => {
      if (route.startsWith('yield')) {
        assert.deepEqual(await order(yieldParts), ['[aria-labelledby=split-title]', '.yield-path', '#split-rates', '#split-try-rate', '#yield-plot-panel', '#split-reading', '#comparison']);
        assert.deepEqual([await shown('#split-basis'), await shown('.yield-question')], [false, true]);
      } else {
        assert.deepEqual(await order(full), full);
        assert.deepEqual(await order(range), range);
        assert.deepEqual(await order(['.stats', '.trade-card', '.curve-card']), ['.trade-card', '.stats', '.curve-card']);
        assert.equal(await shown('#scenario-setup-summary'), false);
        assert.equal(await shown('#scenario-form'), true);
        assert.equal(await shown('#example-start'), true);
        assert.equal(await words('#scenario-hold-return'), '+12.50% vs. initial investment');
      }
    };
    await clear();
    for (const route of ['liquidity.html#experiment', 'yield.html']) {
      await size(1280, 900); await open(route); await computer(route);
      await phone(402, 730); await settle(); assert.deepEqual(await order(route.startsWith('yield') ? yieldParts : full), route.startsWith('yield') ? yieldParts : full);
      await size(1280, 900); await settle(); await computer(route);
    }
    await open('liquidity.html#swap-sandbox'); assert.equal(await shown('#quote-pool-price'), false);
  } finally {
    await navigate(base + 'about.html');
    await evaluate(`localStorage.clear(); sessionStorage.clear(); for (const [key, value] of ${JSON.stringify(saved[0])}) localStorage.setItem(key, value); for (const [key, value] of ${JSON.stringify(saved[1])}) sessionStorage.setItem(key, value);`);
    await size(1440, 1100);
  }
  console.log('PASS: on a phone, Home and the four labs open on their control and its result; a computer shows both liquidity labs in the same order');
}
