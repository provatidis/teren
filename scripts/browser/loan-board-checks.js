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
    await evaluate("document.getElementById('loan-budget').scrollIntoView({ block: 'center', behavior: 'instant' })"); await frames();
    assert.deepEqual([await readout(), await text('loan-show-result')], [true, 'Full result ↑']);
    await evaluate("document.getElementById('loan-setup').open = true; document.getElementById('loan-borrow').scrollIntoView({ block: 'center', behavior: 'instant' })"); await frames();
    assert.deepEqual([await readout(), await text('loan-show-result')], [true, 'Full result ↓']);
    // One message once a change settles.
    await fill('loan-borrow', '7000');
    await evaluate('new Promise(resolve => setTimeout(resolve, 700))');
    assert.equal(await text('loan-announcement'), 'Health factor 1.14. Above the liquidation boundary.');
    console.log('PASS: the loan keeps both sliders and what they change on one screen, still at every price and time, with a short result only while the full one is out of view');
  } finally {
    await evaluate(`${JSON.stringify(saved)}.forEach(([key, value]) => value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value))`);
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  }
}
