import assert from 'node:assert/strict';

// Two things the site does itself because Firefox does them differently. A press made by a script moves no slider in any
// browser, so here only the site's own answer shows. A real press must then not count twice.
export async function checkFirefoxHelp({ evaluate, navigate, call, base }) {
  const value = id => evaluate(`Number(document.getElementById('${id}').value)`);
  const press = (id, key) => evaluate(`{ const slider = document.getElementById('${id}'); slider.focus(); slider.dispatchEvent(new KeyboardEvent('keydown', { key: '${key}', bubbles: true, cancelable: true })); }`);
  const real = async (key, code) => { for (const type of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code }); };
  const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-6, `${message}: ${actual}, not ${expected}`);
  await navigate(base + 'about.html');
  const saved = await evaluate('[Object.entries(localStorage), Object.entries(sessionStorage)]');
  try {
    for (const [page, sliders] of [['lending.html#experiment', ['loan-slider', 'loan-choose-slider', 'loan-after-slider']], ['lending.html#loops', ['loop-slider']],
      ['liquidity.html#range-lab', ['cl-explorer']], ['liquidity.html#follow-fees', ['fee-flow-other-width']], ['loop-price-fall', ['stress-price']]]) {
      await navigate(base + 'about.html'); await navigate(base + page);
      if (page === 'loop-price-fall') await evaluate("document.getElementById('lend-reveal')?.click()");
      for (const id of sliders) {
        const [low, high] = await evaluate(`(slider => [Number(slider.min), Number(slider.max)])(document.getElementById('${id}'))`), start = await value(id), length = (high - low) / 100;
        // The labs round a price to what the slider can show, so a step may be off by one unit of that.
        const unit = id === 'fee-flow-other-width' || id === 'stress-price' ? 1e-6 : 1, moved = async (from, steps, how) => { const now = await value(id); assert.ok(Math.abs(now - from - steps * length) <= unit, `${id}, ${how}: ${from} to ${now}, a step is ${length}`); return now; };
        await press(id, 'ArrowRight'); const right = await moved(start, 1, 'one press');
        await press(id, 'ArrowDown'); await moved(right, -1, 'one press down');
        const before = await value(id); await real('ArrowRight', 39); await moved(before, 1, 'one real press');
      }
    }
    // Sliders with steps of their own are left to the browser, and the wstETH lab answers its keys itself.
    await navigate(base + 'about.html'); await navigate(base + 'yield.html');
    const day = await value('split-switch'); await press('split-switch', 'ArrowRight'); assert.equal(await value('split-switch'), day);
    await navigate(base + 'about.html'); await navigate(base + 'lending.html#lst-loops'); await evaluate("document.getElementById('lst-view-hold').click()");
    const discount = await value('lst-discount'); await press('lst-discount', 'ArrowRight'); near(await value('lst-discount'), discount + .1, 'The wstETH lab steps by a tenth');

    // A setup opened from Facebook: the tag goes, and what the address says about the setup stays.
    await navigate(base + 'about.html'); await navigate(base + 'lending.html#experiment'); const setup = await evaluate("document.getElementById('loan-reset').click(), location.hash");
    for (const [added, left] of [['?fbclid=x', ''], ['?from=lesson&fbclid=x', '?from=lesson'], ['?utm_source=x', '?utm_source=x']]) {
      await navigate(base + 'about.html'); await navigate(base + 'lending.html' + added + setup);
      assert.deepEqual(await evaluate('[location.search, location.hash]'), [left, setup], added);
    }
    console.log('PASS: an arrow key moves every slider without steps by a hundredth of its length, once, and a lending lab drops the tag that would cost a lesson the way back');
  } finally {
    await evaluate(`localStorage.clear(); sessionStorage.clear(); for (const [key, value] of ${JSON.stringify(saved[0])}) localStorage.setItem(key, value); for (const [key, value] of ${JSON.stringify(saved[1])}) sessionStorage.setItem(key, value)`);
  }
}
