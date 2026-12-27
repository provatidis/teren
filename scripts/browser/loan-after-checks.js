import assert from 'node:assert/strict';
import { fontWidth } from './font-width.js';

// Repay or add collateral, then ETH moves again: each choice keeps what it bought, and the slider shows all three at once.
export async function checkLoanAfter({ evaluate, click, fill, text, navigate, base, call }) {
  const keys = ['teren-lending-draft-v1', 'teren-liquidation-draft-v1', 'teren-experiment-location-v1'];
  await navigate(base + 'lending.html#experiment');
  const saved = await evaluate(`${JSON.stringify(keys)}.map(key => [key, localStorage.getItem(key)])`);
  const frames = () => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))))');
  const press = share => evaluate(`document.querySelector('[data-loan-after="${share}"]').click()`);
  const choices = async () => { const all = []; for (const name of ['unchanged', 'repay', 'add']) all.push([await text('loan-response-' + name), await text('loan-response-' + name + '-holds'), await text('loan-response-' + name + '-state')]); return all; };
  const pressed = () => evaluate("[...document.querySelectorAll('[data-loan-after][aria-pressed=true]')].map(button => button.textContent)");
  try {
    await click('loan-reset'); await fill('loan-future', '1500'); await fill('loan-budget', '1000');
    assert.deepEqual([await text('loan-choose-price'), await evaluate("document.getElementById('loan-choose-slider').value"), await text('loan-choose-note')], ['$1,500.00', '1500', 'This also changes the ETH price set above.']);
    assert.deepEqual([await text('loan-after-price'), await pressed()], ['$1,500.00', ['Unchanged']], 'ETH starts where the choice is made');
    assert.deepEqual(await choices(), [
      ['1.20', '5 ETH · $5,000.00 debt', 'Above the boundary at $1,250.00'],
      ['1.50', '5 ETH · $4,000.00 debt', 'Above the boundary at $1,000.00'],
      ['1.36', '5.6667 ETH · $5,000.00 debt', 'Above the boundary at $1,102.94'],
    ]);
    assert.equal(await text('loan-after-money'), 'Before any liquidation, both choices are level with keeping the $1,000.00.');

    // The comparison explores only itself: the loan, what is saved and the address stay as they are.
    const kept = () => evaluate(`JSON.stringify([location.href, document.getElementById('loan-health').textContent, document.getElementById('loan-future').value, ${JSON.stringify(keys)}.map(key => localStorage.getItem(key))])`);
    const before = await kept();
    await press(0.7);
    assert.deepEqual([await text('loan-after-price'), await pressed()], ['$1,050.00', ['−30%']]);
    assert.deepEqual(await choices(), [
      ['0.84', '5 ETH · $5,000.00 debt', 'Eligible for liquidation below $1,250.00'],
      ['1.05', '5 ETH · $4,000.00 debt', 'Above the boundary at $1,000.00'],
      ['0.95', '5.6667 ETH · $5,000.00 debt', 'Eligible for liquidation below $1,102.94'],
    ], 'After a 30% fall only the repaid loan is above its boundary');
    assert.equal(await text('loan-after-money'), 'Before any liquidation, repaying is level with keeping the $1,000.00. Adding ETH is $300.00 behind.');
    await evaluate('new Promise(resolve => setTimeout(resolve, 700))');
    assert.equal(await text('loan-announcement'), 'Health factor at $1,050.00. Leave unchanged: 0.84. Repay USDC debt: 1.05. Add ETH collateral: 0.95.');
    await press(1.3);
    assert.match(await text('loan-after-money'), /Adding ETH is \$300\.00 ahead\.$/, 'A rise pays the choice that holds more ETH');
    assert.equal(await kept(), before);

    // ETH bought at $1,500 stays 5.6667 ETH at $1,100. Choosing at $1,100 is another case, and the slider starts over there.
    await fill('loan-after-slider', '1100');
    assert.deepEqual([(await choices())[2], await evaluate("document.querySelector('[data-choice=add]').dataset.state")], [['< 1.00', '5.6667 ETH · $5,000.00 debt', 'Eligible for liquidation below $1,102.94'], 'eligible']);
    await fill('loan-after-slider', '1000');
    assert.equal((await choices())[1][2], 'At the boundary, $1,000.00');
    await fill('loan-budget', '500');
    assert.deepEqual([await text('loan-after-price'), (await choices())[1]], ['$1,000.00', ['0.89', '5 ETH · $4,500.00 debt', 'Eligible for liquidation below $1,125.00']], 'Another budget keeps the later price');
    await fill('loan-future', '1100'); await fill('loan-budget', '1000');
    assert.deepEqual([await text('loan-after-price'), await pressed(), (await choices())[2]], ['$1,100.00', ['Unchanged'], ['1.04', '5.9091 ETH · $5,000.00 debt', 'Above the boundary at $1,057.69']]);
    await fill('loan-future', '2000'); await press(0.8); await click('loan-reset');
    assert.deepEqual([await text('loan-after-price'), await pressed()], ['$2,000.00', ['Unchanged']], 'Reset takes the later price back too');

    // The first slider is the lab's own ETH price, beside the choices: it sets the field and the results above, the saved draft and what the budget buys.
    await fill('loan-budget', '1000'); await press(0.7); await fill('loan-choose-slider', '1200');
    assert.deepEqual([await text('loan-choose-price'), await text('loan-after-price'), await pressed()], ['$1,200.00', '$1,200.00', ['Unchanged']], 'A new first price starts the later one over');
    assert.deepEqual(await evaluate("[document.getElementById('loan-future').value, document.getElementById('loan-slider').value, document.getElementById('loan-health').textContent, document.getElementById('loan-state').textContent, JSON.parse(localStorage.getItem('teren-lending-draft-v1')).input.future]"), ['1200', '1200', '0.96', 'Eligible for liquidation', 1200]);
    assert.deepEqual(await choices(), [
      ['0.96', '5 ETH · $5,000.00 debt', 'Eligible for liquidation below $1,250.00'],
      ['1.20', '5 ETH · $4,000.00 debt', 'Above the boundary at $1,000.00'],
      ['1.12', '5.8333 ETH · $5,000.00 debt', 'Above the boundary at $1,071.43'],
    ], 'Below the boundary either choice brings this loan back above it');
    await evaluate('new Promise(resolve => setTimeout(resolve, 700))');
    assert.equal(await text('loan-announcement'), 'Health factor at $1,200.00. Leave unchanged: 0.96. Repay USDC debt: 1.20. Add ETH collateral: 1.12.');
    await fill('loan-future', '1800');
    assert.deepEqual([await text('loan-choose-price'), await evaluate("document.getElementById('loan-choose-slider').value")], ['$1,800.00', '1800'], 'It follows the price set above');
    await click('loan-reset');

    // Budgets with nothing to compare, and one that clears the debt.
    await fill('loan-budget', '0');
    assert.equal(await evaluate("document.querySelector('.loan-after-money').checkVisibility()"), false);
    await fill('loan-budget', '6000'); await press(0.7);
    assert.deepEqual((await choices())[1], ['No debt', '5 ETH · $0.00 debt', 'No loan to liquidate']);
    await fill('loan-budget', '');
    assert.equal(await evaluate("document.getElementById('loan-response-results').checkVisibility()"), false);
    await fill('loan-budget', '1000'); await fill('loan-future', '');
    assert.equal(await evaluate("document.getElementById('loan-choose-slider').checkVisibility()"), false, 'An unfinished price has no slider below');
    // The slider and the buttons stay inside the prices the model accepts.
    await click('loan-reset'); await fill('loan-collateral', '1'); await fill('loan-borrow', '100'); await fill('loan-future', '10000000');
    assert.deepEqual(await evaluate("[document.getElementById('loan-after-slider').max, document.querySelector('[data-loan-after=\"1.3\"]').disabled]"), ['10000000', true]);
    await press(0.7);
    assert.equal(await text('loan-after-price'), '$7,000,000.00');

    // Nothing moves over the whole slider, each mark stays under the thumb, and the slider shares a phone's screen with all three results.
    const wider = await fontWidth(evaluate);
    for (const [plainWidth, plainHeight] of [[320, 640], [360, 640], [390, 730], [402, 730], [768, 1024], [1001, 768], [1440, 790]]) {
      const [width, height] = plainWidth > 1000 ? [plainWidth, plainHeight] : [Math.min(1000, Math.ceil(plainWidth * wider)), Math.ceil(plainHeight * wider)];
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
      await navigate(base + 'lending.html#experiment'); await click('loan-reset');
      for (const setup of ['the lesson’s loan', 'a budget over the debt', 'a $900 million loan', 'ETH at $5 million']) {
        if (setup === 'the lesson’s loan') { await fill('loan-future', '1500'); await fill('loan-budget', '1000'); }
        if (setup === 'a budget over the debt') await fill('loan-budget', '6000');
        if (setup === 'a $900 million loan') { await fill('loan-collateral', '500000'); await fill('loan-start', '3000'); await fill('loan-future', '2500'); await fill('loan-borrow', '900000000'); await fill('loan-budget', '1000000'); }
        if (setup === 'ETH at $5 million') { await click('loan-reset'); await fill('loan-future', '5000000'); await fill('loan-budget', '1000'); }
        const seen = await evaluate(`(() => {
          const slider = document.getElementById('loan-after-slider'), box = element => element.getBoundingClientRect(), board = document.querySelector('.loan-after-board');
          const parts = [...board.querySelectorAll('*'), document.querySelector('.loan-responses > .fine-print:last-child')].filter(part => part.checkVisibility() && !part.closest('[aria-hidden]') && !part.classList.contains('sr-only'));
          const low = Number(slider.min), reach = Number(slider.max) - low, places = new Set(); let off = 0, past = [];
          for (let step = 0; step <= 60; step++) {
            slider.value = low + reach * step / 60; slider.dispatchEvent(new Event('input', { bubbles: true }));
            places.add(parts.map(part => Math.round(box(part).top) + (part.matches('strong, input, h3, .steady-line') ? ':' + Math.round(box(part).height) : '')).join());
            const line = box(slider), thumb = line.left + 14 + (slider.value - low) / reach * (line.width - 28);
            for (const mark of board.querySelectorAll('.loan-after-mark')) off = Math.max(off, Math.abs(box(mark).left + box(mark).width / 2 - thumb));
            for (const part of parts) if (box(part).right > box(board).right + 1 || (part.clientWidth && part.scrollWidth > part.clientWidth + 1 && !part.matches('input'))) past.push(part.id || part.className || part.localName);
          }
          return { places: places.size, off, past: [...new Set(past)], reach: box(board.querySelector('[data-choice=add]')).bottom - box(slider).top, room: innerHeight - box(document.querySelector('.topbar')).height,
            wide: document.documentElement.scrollWidth > innerWidth };
        })()`);
        const at = width + 'x' + height + ' ' + setup + ': ';
        assert.equal(seen.places, 1, at + 'something moved while the slider was dragged');
        assert.ok(seen.off < 1, at + 'a mark is ' + seen.off + 'px from the thumb');
        assert.deepEqual([seen.past, seen.wide], [[], false], at + 'something runs past its place');
        // On the narrowest phone the third result can end a little below the screen.
        if (setup === 'the lesson’s loan') assert.ok(seen.reach <= seen.room + (plainWidth === 320 ? 60 : 0), at + 'the slider and the three results take ' + seen.reach + 'px of ' + seen.room);
      }
    }

    // A line that wraps at one price only shows at some widths, and which ones depends on the computer's font.
    // So every phone width is tried, with letters up to a tenth wider too.
    await navigate(base + 'lending.html#experiment'); await click('loan-reset'); await fill('loan-future', '1500'); await fill('loan-budget', '1000');
    await evaluate("window.wider = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, window.wider]; true");
    for (const spacing of [0, 0.03, 0.06]) {
      await evaluate(`window.wider.replaceSync('.loan-after-board * { letter-spacing: ${spacing}em !important; }')`);
      for (let width = 300; width <= 480; width += 6) {
        await call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true });
        const moved = await evaluate(`(() => {
          const slider = document.getElementById('loan-after-slider'), parts = [...document.querySelectorAll('.loan-after-board *')].filter(part => part.checkVisibility() && !part.closest('[aria-hidden]'));
          const at = price => { slider.value = price; slider.dispatchEvent(new Event('input', { bubbles: true })); return parts.map(part => Math.round(part.getBoundingClientRect().top)); };
          const first = at(1500); return [750, 990, 1000, 1100, 1110, 1250, 1255, 2250].filter(price => at(price).some((top, index) => top !== first[index]));
        })()`);
        assert.deepEqual([await evaluate('document.documentElement.clientWidth'), moved], [width, []], width + 'px with ' + spacing + 'em wider letters: something moved at these prices');
        // Below the boundary “What would liquidation take?” opens further up: the page follows, so the first slider stays under the finger.
        const first = await evaluate(`(() => {
          const slider = document.getElementById('loan-choose-slider'), parts = [...document.querySelectorAll('.loan-after-board *')].filter(part => part.checkVisibility() && !part.closest('[aria-hidden]'));
          document.getElementById('loan-liquidation').open = false; slider.scrollIntoView({ block: 'center', behavior: 'instant' });
          const at = price => { slider.value = price; slider.dispatchEvent(new Event('input', { bubbles: true })); return parts.map(part => part.getBoundingClientRect().top); };
          const start = at(2000), moved = [500, 990, 1000, 1110, 1240, 1250, 1260, 1500, 3500].filter(price => at(price).some((top, index) => Math.abs(top - start[index]) > 1.5));
          const opened = document.getElementById('loan-liquidation').open; at(1500); return [moved, opened];
        })()`);
        assert.deepEqual(first, [[], true], width + 'px with ' + spacing + 'em wider letters: something moved under the first slider at these prices');
      }
    }

    // On a phone the short result at the top steps aside while these results are on the screen: it repeats the loan at the price above.
    await call('Emulation.setDeviceMetricsOverride', { width: 402, height: 730, deviceScaleFactor: 1, mobile: true });
    await navigate(base + 'lending.html#experiment'); await click('loan-reset');
    const strip = async place => { await evaluate(`document.querySelector(${JSON.stringify(place)}).scrollIntoView({ block: 'center', behavior: 'instant' })`); await frames(); return evaluate("document.getElementById('loan-quick-result').checkVisibility({ visibilityProperty: true })"); };
    assert.deepEqual([await strip('#loan-liquidation'), await strip('#loan-after-slider'), await strip('[data-choice=add]'), await strip('.loan-method')], [true, false, false, true]);
    await fill('loan-budget', '');
    assert.equal(await strip('#loan-budget'), true, 'With no comparison to contradict, the short result stays');
    console.log('PASS: after repaying or adding collateral, ETH moves again: each choice keeps what it bought, all three share a screen with the slider, the price of the choice can change right there, and nothing moves');
  } finally {
    await evaluate(`${JSON.stringify(saved)}.forEach(([key, value]) => value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value))`);
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  }
}
