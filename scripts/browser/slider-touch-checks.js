import assert from 'node:assert/strict';

const PAGES = ['', 'liquidity.html#lp-lab', 'liquidity.html#range-lab', 'liquidity.html#swap-sandbox', 'liquidity.html#compare-widths', 'lending.html#experiment',
  'lending.html#loops', 'lending.html#lst-loops', 'yield.html', 'impermanent-loss.html', 'range-width.html'];
const SLIDERS = ['home-example-slider', 'scenario-price-slider', 'cl-explorer', 'price-ratio', 'width-price-slider', 'loan-slider', 'loan-time-slider', 'loop-slider', 'lst-days', 'lst-discount', 'split-switch'];

// Chrome moves a slider to where a finger touches it before it knows whether the finger will scroll the page. On Android a scroll that
// started on a slider would change its number, and with it the results and the setup a lab keeps.
export async function checkSliderTouch({ evaluate, navigate, call, base }) {
  const frames = (count = 2) => evaluate(`new Promise(done => { let left = ${count}; const next = () => left-- ? requestAnimationFrame(next) : done(); next(); })`);
  const touch = (type, ...points) => call('Input.dispatchTouchEvent', { type, touchPoints: points });
  const seen = new Set();
  await call('Emulation.setDeviceMetricsOverride', { width: 402, height: 844, deviceScaleFactor: 1, mobile: false });
  await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  try {
    for (const page of PAGES) {
      await navigate(base + page);
      await evaluate(`new Promise(done => { let was = '', since = performance.now(); const look = () => { const now = [document.documentElement.scrollHeight, scrollY, document.querySelectorAll('input[type=range]').length].join();
        if (now !== was) { was = now; since = performance.now(); } if (performance.now() - since > 200) done(); else requestAnimationFrame(look); }; look(); })`);
      // A lesson shows its slider once its question is answered or skipped.
      await evaluate(`(() => { [...document.querySelectorAll('.scene-prediction-show')].find(button => button.checkVisibility())?.click(); for (const fold of document.querySelectorAll('main details')) fold.open = true; })()`);
      await frames(6);
      if (page.endsWith('#lst-loops')) { await evaluate("document.getElementById('lst-view-hold').click()"); await frames(6); }
      const ids = await evaluate(`[...document.querySelectorAll('input[type=range]')].filter(slider => slider.checkVisibility()).map((slider, index) => slider.id ||= 'slider-' + index)`);
      for (const id of ids) {
        const slider = `document.getElementById(${JSON.stringify(id)})`;
        // A finger comes down on the track, well away from the thumb. What a screen reader is told comes a moment after a change, so it is left out.
        const place = async () => {
          await evaluate(`${slider}.scrollIntoView({ block: 'center', behavior: 'instant' })`); await frames(4);
          await call('Page.captureScreenshot', { format: 'jpeg', quality: 10, captureBeyondViewport: false });
          return evaluate(`(() => { const slider = ${slider}, { left, top, width, height } = slider.getBoundingClientRect(), at = (slider.value - slider.min) / (slider.max - slider.min), to = at > .5 ? .2 : .8;
            window.heard = []; window.hear ??= event => heard.push(event.type); for (const type of ['input', 'change']) slider.addEventListener(type, hear);
            const text = [...document.querySelectorAll('main :is(h2, h3, p, strong, output, dd)')].filter(part => part.checkVisibility() && !part.closest('[role=status], [aria-live]')).map(part => part.textContent).join('|');
            return { x: left + 12 + (width - 24) * to, y: top + height / 2, width, at, to, value: slider.value, told: slider.getAttribute('aria-valuetext'), scroll: scrollY, below: document.documentElement.scrollHeight - innerHeight - scrollY, text, kept: JSON.stringify({ ...localStorage }) + location.hash }; })()`);
        };
        const now = () => evaluate(`(() => { const slider = ${slider}; return { at: (slider.value - slider.min) / (slider.max - slider.min), value: slider.value, told: slider.getAttribute('aria-valuetext'), scroll: scrollY, y: slider.getBoundingClientRect().top + slider.offsetHeight / 2, heard: heard.join(' '),
          text: [...document.querySelectorAll('main :is(h2, h3, p, strong, output, dd)')].filter(part => part.checkVisibility() && !part.closest('[role=status], [aria-live]')).map(part => part.textContent).join('|'), kept: JSON.stringify({ ...localStorage }) + location.hash }; })()`);
        for (const [name, across, down] of [['straight', 1, 18], ['slanted', 7, 16]]) {
          const start = await place(), way = start.below > 200 ? -1 : 1;
          await touch('touchStart', { x: start.x, y: start.y }); await frames();
          assert.equal((await now()).value, start.value, `${id} waits while a finger only rests on it`);
          for (let step = 1; step < 9; step++) { await touch('touchMove', { x: start.x + across * step, y: start.y + way * down * step }); await frames(1); }
          await touch('touchEnd'); await frames(12);
          const end = await now(), said = `${id} on ${page || 'Home'}, page scrolled (${name}) from its track: ${JSON.stringify({ was: start.value, value: end.value, heard: end.heard, scrolled: end.scroll - start.scroll, moved: end.y - start.y })}`;
          assert.ok((end.y - start.y) * way > 40, said);
          assert.deepEqual([end.value, end.told, end.heard, end.text, end.kept], [start.value, start.told, '', start.text, start.kept], said);
        }
        // A tap and a drag work as before.
        const start = await place(); await touch('touchStart', { x: start.x, y: start.y }); await frames(); await touch('touchEnd'); await frames(4);
        const tapped = await now(); assert.ok(Math.abs(tapped.at - start.to) < .07 && tapped.heard === 'input change', `${id} goes to a tap: ${JSON.stringify({ to: start.to, at: tapped.at, heard: tapped.heard })}`);
        const from = await place(), step = (from.to > .5 ? -1 : 1) * from.width * .03;
        await touch('touchStart', { x: from.x, y: from.y }); await frames();
        for (let move = 1; move < 11; move++) { await touch('touchMove', { x: from.x + step * move, y: from.y + 1 }); await frames(1); }
        const held = await now(); await touch('touchEnd'); await frames(4);
        const dragged = await now(), goal = from.to + Math.sign(step) * .3 * from.width / (from.width - 24);
        assert.ok(Math.abs(held.at - goal) < .08 && Math.abs(dragged.at - goal) < .08 && /^input .*change$/.test(dragged.heard) && Math.abs(held.y - from.y) < 2, `${id} follows a drag and stays under the finger: ${JSON.stringify({ goal, held: held.at, at: dragged.at, moved: held.y - from.y, scrolled: dragged.scroll - from.scroll, heard: dragged.heard })}`);
        seen.add(id);
      }
    }
    assert.deepEqual(SLIDERS.filter(id => !seen.has(id)), [], 'Every kind of slider was touched.');
  } finally {
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await call('Emulation.clearDeviceMetricsOverride');
    await evaluate('localStorage.clear(); sessionStorage.clear()');
  }
  console.log('PASS: a page scrolled by a finger that starts on a slider leaves its number, the results and the kept setup alone, and every slider still goes to a tap and follows a drag');
}
