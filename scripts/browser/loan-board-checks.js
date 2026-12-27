import assert from 'node:assert/strict';
import { fontWidth } from './font-width.js';

// The loan's two sliders and everything they change share one screen, and nothing there moves while either is dragged.
export async function checkLoanBoard({ evaluate, click, fill, text, navigate, base, call }) {
  const keys = ['teren-lending-draft-v1', 'teren-liquidation-draft-v1', 'teren-experiment-location-v1'];
  await navigate(base + 'lending.html#experiment');
  const saved = await evaluate(`${JSON.stringify(keys)}.map(key => [key, localStorage.getItem(key)])`);
  const frames = () => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))))');
  const readout = () => evaluate("document.getElementById('loan-quick-result').checkVisibility({ visibilityProperty: true })");
  try {
    // A wider font needs a phone as much larger to show the same words.
    const wider = await fontWidth(evaluate);
    for (const [plainWidth, plainHeight] of [[320, 640], [375, 667], [402, 730], [768, 1024], [1001, 768], [1440, 790]]) {
      const [width, height] = plainWidth > 1000 ? [plainWidth, plainHeight] : [Math.min(1000, Math.ceil(plainWidth * wider)), Math.ceil(plainHeight * wider)];
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
      await navigate(base + 'lending.html#experiment'); await click('loan-reset');
      for (const setup of ['the usual loan', 'simple interest at 40%', 'no debt', 'a $900 million loan']) {
        if (setup === 'simple interest at 40%') { await fill('loan-interestMode', 'simple'); await fill('loan-borrowAPR', '40'); }
        if (setup === 'no debt') await fill('loan-borrow', '0');
        if (setup === 'a $900 million loan') { await fill('loan-collateral', '500000'); await fill('loan-start', '3000'); await fill('loan-borrow', '900000000'); }
        const seen = await evaluate(`(() => {
          const $ = id => document.getElementById(id), box = element => element.getBoundingClientRect();
          const sliders = [$('loan-slider'), $('loan-time-slider')], parts = [...document.querySelectorAll('.loan-board :is(input, h3, dt, dd, p, .loan-presets, .loan-risk, .loan-accrual-track), .loan-interest-row')].filter(part => part.checkVisibility() && !part.classList.contains('sr-only'));
          const amounts = [...document.querySelectorAll('.loan-now dd:not(.loan-balance-note), #loan-health, #loan-boundary-price')];
          const places = new Set(); let broken = 0;
          for (const slider of sliders) {
            const low = Number(slider.min), reach = Number(slider.max) - low, was = slider.value;
            for (const value of [...Array.from({ length: 33 }, (_, step) => low + reach * step / 32), was]) {
              slider.value = value; slider.dispatchEvent(new Event('input', { bubbles: true }));
              places.add(parts.map(part => Math.round(box(part).top) + ':' + Math.round(box(part).height)).join());
              for (const amount of amounts) { const range = document.createRange(); range.selectNodeContents(amount); if (new Set([...range.getClientRects()].map(line => Math.round(line.top))).size > 1 || box(range).right > box(amount.closest('.loan-now')).right) broken++; }
            }
          }
          sliders[0].scrollIntoView({ block: 'center', behavior: 'instant' });
          const [price, time] = sliders.map(box), health = box($('loan-risk')), last = box(document.querySelector('.loan-now .loan-net'));
          return { places: places.size, broken, price: Math.max(price.bottom, last.bottom) - Math.min(price.top, health.top), time: Math.max(time.bottom, last.bottom) - Math.min(time.top, health.top),
            room: innerHeight - box(document.querySelector('.topbar')).bottom, beside: health.left >= price.right && last.left >= time.right, wide: document.documentElement.scrollWidth > innerWidth };
        })()`);
        const at = width + 'x' + height + ' ' + setup + ': ';
        assert.equal(seen.places, 1, at + 'something on the board moved while a slider was dragged');
        assert.equal(seen.broken, 0, at + 'an amount breaks or leaves the board');
        // On the narrowest phone a slider and its results need a little more than the screen.
        const spare = plainWidth === 320 ? 60 : 0;
        assert.ok(seen.price <= seen.room + spare, at + 'the price slider and its results take ' + seen.price + 'px of ' + seen.room);
        assert.ok(seen.time <= seen.room + spare, at + 'the time slider and its results take ' + seen.time + 'px of ' + seen.room);
        assert.equal(seen.beside, plainWidth === 1440, at + 'the results stand beside the sliders only where there is room for two columns');
        assert.equal(seen.wide, false, at + 'too wide');
      }
    }

    // At 150% zoom a phone is about this wide. The heading over the balances is longer once liquidation is possible.
    for (const width of [260, 268].map(plain => Math.ceil(plain * wider))) {
      await call('Emulation.setDeviceMetricsOverride', { width, height: 560, deviceScaleFactor: 1, mobile: true });
      await navigate(base + 'lending.html#experiment'); await click('loan-reset');
      const seen = await evaluate(`(() => { const slider = document.getElementById('loan-slider'), title = document.getElementById('loan-balances-title'), at = price => { slider.value = price; slider.dispatchEvent(new Event('input', { bubbles: true })); return [title.textContent, document.getElementById('loan-time-slider').getBoundingClientRect().top + scrollY]; }; return [at(2000), at(1000)]; })()`);
      assert.deepEqual(seen.map(([title]) => title), ['Keep both sides in view', 'Balances before liquidation']);
      assert.equal(seen[1][1], seen[0][1], width + 'px: the results below the heading moved when liquidation became possible');
    }

    // The field being typed in stays put while it is unfinished, and the results return to the same place.
    await call('Emulation.setDeviceMetricsOverride', { width: 402, height: 730, deviceScaleFactor: 1, mobile: true });
    await navigate(base + 'lending.html#experiment'); await click('loan-reset');
    const top = () => evaluate("document.getElementById('loan-days').getBoundingClientRect().top + scrollY"), days = await top();
    await fill('loan-days', '');
    assert.deepEqual([await top(), await text('loan-fix-input'), await evaluate("document.getElementById('loan-fix-input').checkVisibility()")], [days, 'Go to field ↓', true]);
    await fill('loan-days', '0');
    assert.equal(await top(), days);

    // On a phone the short result shows only while the full one is out of view, and points towards it.
    await evaluate('scrollTo(0, 0)'); await frames();
    assert.equal(await readout(), false, 'Nothing covers the start of the page');
    await evaluate("document.getElementById('loan-risk').scrollIntoView({ block: 'center', behavior: 'instant' })"); await frames();
    assert.equal(await readout(), false, 'The full result needs no short one');
    await evaluate("document.getElementById('loan-liquidation').scrollIntoView({ block: 'center', behavior: 'instant' })"); await frames();
    assert.deepEqual([await readout(), await text('loan-show-result')], [true, 'Full result ↑']);
    await evaluate("document.getElementById('loan-setup').open = true; document.getElementById('loan-borrow').scrollIntoView({ block: 'center', behavior: 'instant' })"); await frames();
    assert.deepEqual([await readout(), await text('loan-show-result')], [true, 'Full result ↓']);
    // One message once a change settles.
    await fill('loan-borrow', '7000');
    await evaluate('new Promise(resolve => setTimeout(resolve, 700))');
    assert.equal(await text('loan-announcement'), 'Health factor 1.14 at\u00a0$2,000. Above the liquidation boundary.');
    console.log('PASS: the loan keeps both sliders and what they change on one screen, still at every price and time, with a short result only while the full one is out of view');
  } finally {
    await evaluate(`${JSON.stringify(saved)}.forEach(([key, value]) => value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value))`);
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  }
}

// Stepping the rounds or pressing a price moves nothing around the loop's result, which stands beside both on a
// computer and between them on a phone.
export async function checkLoopBoard({ evaluate, click, fill, text, navigate, base, call }) {
  const keys = ['teren-loop-draft-v1', 'teren-experiment-location-v1'];
  await navigate(base + 'lending.html#loops');
  const saved = await evaluate(`${JSON.stringify(keys)}.map(key => [key, localStorage.getItem(key)])`);
  const frames = () => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))))');
  const readout = () => evaluate("document.getElementById('loop-quick-result').checkVisibility({ visibilityProperty: true })");
  try {
    for (const [width, height] of [[320, 640], [402, 730], [768, 1024], [1440, 790]]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
      await navigate(base + 'lending.html#loops'); await click('loop-reset');
      for (const setup of ['the usual loop', '500,000 ETH at $3,000']) {
        if (setup !== 'the usual loop') { await fill('loop-collateral', '500000'); await fill('loop-start', '3000'); await fill('loop-borrowPercent', '70'); await fill('loop-days', '365'); }
        const seen = await evaluate(`(() => {
          const $ = id => document.getElementById(id), box = element => element.getBoundingClientRect();
          const parts = [...document.querySelectorAll('#loop-build, #loop-build :is(input, button, p), #loop-now :is(h2, p, small, strong), #loop-now .loop-risk, [aria-labelledby=loop-conditions-title] :is(h2, input, button)')].filter(part => part.checkVisibility({ visibilityProperty: true }) && !part.closest('#loop-invalid'));
          const places = new Set(), amounts = [...document.querySelectorAll('#loop-outcome :is(.loop-built, .loop-worth) strong > span:not([aria-hidden]), #loop-boundary-price')]; let broken = 0;
          while (!$('loop-round-down').disabled) $('loop-round-down').click();
          for (let rounds = 0; rounds <= 5; rounds++) {
            for (const price of document.querySelectorAll('[data-loop-price]')) {
              price.click(); places.add(parts.map(part => Math.round(box(part).top + scrollY) + ':' + Math.round(box(part).height)).join());
              for (const amount of amounts) { const range = document.createRange(); range.selectNodeContents(amount); if (new Set([...range.getClientRects()].map(line => Math.round(line.top))).size > 1 || box(range).right > box($('loop-outcome')).right) broken++; }
            }
            if (rounds < 5) $('loop-round-up').click();
          }
          const build = box($('loop-build')), now = box($('loop-now')), conditions = box(document.querySelector('[aria-labelledby=loop-conditions-title]'));
          return { places: places.size, broken, beside: now.left >= build.right && now.left >= conditions.right, between: now.top >= build.bottom && now.bottom <= conditions.top, wide: document.documentElement.scrollWidth > innerWidth };
        })()`);
        const at = width + 'x' + height + ' ' + setup + ': ';
        assert.equal(seen.places, 1, at + 'something moved while the rounds or the price changed');
        assert.equal(seen.broken, 0, at + 'an amount breaks or leaves its card');
        assert.deepEqual([seen.beside, seen.between, seen.wide], [width > 750, width <= 750, false], at + 'the result stands with both sets of controls');
      }
    }
    // An unfinished field keeps the result's place, and the short result waits until the full one is out of view.
    await call('Emulation.setDeviceMetricsOverride', { width: 402, height: 730, deviceScaleFactor: 1, mobile: true });
    await navigate(base + 'lending.html#loops'); await click('loop-reset');
    const top = () => evaluate("document.getElementById('loop-future').getBoundingClientRect().top + scrollY"), before = await top();
    await fill('loop-future', '');
    assert.deepEqual([await top(), await evaluate("document.getElementById('loop-fix-input').checkVisibility()")], [before, true]);
    await fill('loop-future', '2000');
    await evaluate('scrollTo(0, 0)'); await frames();
    assert.equal(await readout(), false, 'Nothing covers the start of the page');
    await evaluate("document.getElementById('loop-difference').scrollIntoView({ block: 'center', behavior: 'instant' })"); await frames();
    assert.equal(await readout(), false, 'The full result needs no short one');
    await evaluate("document.getElementById('loop-days').scrollIntoView({ block: 'center', behavior: 'instant' })"); await frames();
    assert.deepEqual([await readout(), await text('loop-show-result')], [true, 'Full result ↑']);
    await fill('loop-rounds', '3');
    await evaluate('new Promise(resolve => setTimeout(resolve, 700))');
    assert.equal(await text('loop-announcement'), await text('loop-quick-value') + '. ' + await text('loop-quick-state') + '.');
    console.log('PASS: the borrowing loop keeps its result with both sets of controls, still at every round and price');
  } finally {
    await evaluate(`${JSON.stringify(saved)}.forEach(([key, value]) => value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value))`);
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  }
}

// The wstETH loop's two sliders come first, each with its result beside it, then the choice of oracle. All stay put while a slider is dragged.
export async function checkLSTBoard({ evaluate, click, navigate, base, call }) {
  await navigate(base + 'lending.html#lst-loops');
  const saved = await evaluate('Object.entries(localStorage)');
  try {
    for (const [width, height] of [[320, 640], [402, 730], [768, 1024], [1440, 790]]) for (const comparing of [false, true]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
      await navigate(base + 'lending.html#lst-loops'); await click('lst-reset'); await click('lst-view-hold');
      if (comparing) await click('lst-compare-toggle');
      const seen = await evaluate(`(() => {
        const $ = id => document.getElementById(id), box = element => element.getBoundingClientRect(), phone = innerWidth <= 750;
        const parts = [$('lst-days'), $('lst-carry-preview'), $('lst-discount'), $('lst-zone-line'), $('lst-oracle-choice'), $('lst-balance-label').parentElement, $('lst-net'), $('lst-difference'), $('lst-health')].filter(part => part.checkVisibility());
        const beside = [...(phone ? parts.slice(0, 5) : parts), $('lst-ahead')], places = new Set();
        for (const slider of [$('lst-days'), $('lst-discount')]) {
          const low = Number(slider.min), reach = Number(slider.max) - low, was = slider.value;
          // The days under the first slider change most at small discounts.
          for (const value of [...Array.from({ length: 25 }, (_, step) => low + reach * step / 24), .5, 3, 4.2, 4.3, was]) {
            slider.value = value; slider.dispatchEvent(new Event('input', { bubbles: true }));
            places.add(beside.map(part => Math.round(box(part).top + scrollY) + ':' + Math.round(box(part).height)).join());
          }
        }
        $('lst-days').scrollIntoView({ block: 'center', behavior: 'instant' });
        return { places: places.size, reach: Math.max(...parts.slice(0, 4).map(part => box(part).bottom)) - box($('lst-days-input')).top, room: innerHeight - box(document.querySelector('.topbar')).bottom,
          choice: box($('lst-oracle-choice')).bottom - box(phone ? $('lst-carry-preview') : $('lst-days')).top,
          order: [$('lst-days'), $('lst-carry-preview'), $('lst-discount'), $('lst-oracle-choice'), $('lst-stakingAPY'), $('lst-carry-threshold')].every((part, index, all) => !index || all[index - 1].compareDocumentPosition(part) & Node.DOCUMENT_POSITION_FOLLOWING), wide: document.documentElement.scrollWidth > innerWidth };
      })()`);
      const at = width + 'x' + height + (comparing ? ' comparing: ' : ': ');
      assert.equal(seen.places, 1, at + 'something beside the sliders moved while one was dragged');
      assert.ok(seen.reach <= seen.room, at + 'both sliders and their results take ' + seen.reach + 'px of ' + seen.room);
      if (width > 320) assert.ok(seen.choice <= seen.room, at + 'the result, the discount and the choice of oracle take ' + seen.choice + 'px of ' + seen.room);
      assert.deepEqual([seen.order, seen.wide], [true, false], at + 'the order or the width');
    }
    // A line that wraps at one discount only shows at some widths, and which ones depends on the computer's font.
    await navigate(base + 'lending.html#lst-loops'); await click('lst-reset'); await click('lst-view-hold');
    await evaluate("window.wider = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, window.wider]; true");
    for (const spacing of [0, 0.03, 0.06]) for (let width = 300; width <= 480; width += 12) {
      await call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true });
      const heights = await evaluate(`(() => {
        window.wider.replaceSync('#lst-ahead * { letter-spacing: ${spacing}em !important; }');
        const slider = document.getElementById('lst-discount'), at = value => { slider.value = value; slider.dispatchEvent(new Event('input', { bubbles: true })); return Math.round(document.getElementById('lst-ahead').getBoundingClientRect().height); };
        return [...new Set([.5, 2, 3, 4, 4.2, 4.3, 5, 50, 0].map(at))];
      })()`);
      assert.equal(heights.length, 1, width + 'px with ' + spacing + 'em wider letters: the line under the days slider takes ' + heights.join(' and ') + 'px');
    }
    console.log('PASS: the wstETH loop keeps both sliders and their results on one screen, still at every time and discount');
  } finally {
    await evaluate(`localStorage.clear(); ${JSON.stringify(saved)}.forEach(([key, value]) => localStorage.setItem(key, value))`);
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  }
}
