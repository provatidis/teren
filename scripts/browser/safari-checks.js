import assert from 'node:assert/strict';

// Two rules in the styles are there for Safari, which this suite does not run in. Chrome shows that each is still in
// place and does no harm, and the second also mends where a link to the comparison lands in Chrome.
export async function checkSafariHelp({ evaluate, navigate, click, call, base }) {
  const size = (width, height) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
  const settle = () => evaluate('new Promise(resolve => { let left = 8; const step = () => --left ? requestAnimationFrame(step) : resolve(); requestAnimationFrame(step); })');
  const open = async route => { await navigate(base + 'about.html'); await navigate(base + route); await settle(); };
  const titleTop = () => evaluate("Math.round(document.getElementById('comparison-title').getBoundingClientRect().top)");
  await navigate(base + 'about.html');
  const saved = await evaluate('[Object.entries(localStorage), Object.entries(sessionStorage)]');
  try {
    // A phone turned upright: the answers' rows are measured again, so each answer is inside its box.
    for (const lesson of ['where-fees-go', 'what-a-position-holds', 'pt-and-yt', 'unwind-a-loop']) {
      await size(750, 402); await open(lesson); await size(402, 844); await settle();
      const [rows, boxes, over] = await evaluate(`(() => { const shown = [...document.querySelectorAll('.learn-choice')].filter(node => node.checkVisibility());
        return [getComputedStyle(shown[0].closest('.learn-choices')).gridAutoRows, shown.length, shown.filter(node => node.querySelector('span').getBoundingClientRect().bottom > node.getBoundingClientRect().bottom).map(node => node.textContent.trim())]; })()`);
      assert.equal(rows, 'max-content', `${lesson}: with automatic rows Safari can keep the height a box had sideways`);
      assert.ok(boxes > 1, lesson); assert.deepEqual(over, [], `${lesson}: an answer runs out of its box`);
    }
    // The yield lab: its jump link, then the first changes, and a link that opens on the comparison.
    for (const [width, height] of [[402, 714], [820, 1048]]) {
      await size(width, height); await open('yield.html');
      assert.equal(await evaluate('getComputedStyle(document.documentElement).overflowAnchor'), 'none', 'Safari would move the page with the next change');
      await click('yield-compare-link'); await settle(); const top = await titleTop();
      for (const button of ['split-mode-exit', 'split-mode-maturity', 'split-mode-exit']) { await evaluate(`document.getElementById('${button}').click()`); await settle(); assert.equal(await titleTop(), top, `${button} at ${width}px`); }
      for (const day of [40, 5, 0, 60, 90]) { await evaluate(`{ const slider = document.getElementById('split-exit-day'); slider.value = ${day}; slider.dispatchEvent(new Event('input', { bubbles: true })); }`); await settle(); assert.equal(await titleTop(), top, `Exit day ${day} at ${width}px`); }
      await open('yield.html#comparison');
      const [title, header] = await evaluate("[document.getElementById('comparison-title').getBoundingClientRect().top, document.querySelector('.topbar').getBoundingClientRect().bottom]");
      assert.ok(title > header - 1 && title < height / 3, `A link to the comparison leaves its title at ${title} of ${height}px, under a header of ${header}px`);
    }
    console.log('PASS: lesson answers stay in their boxes when a phone is turned, and the yield lab stays still after its jump link and opens on the comparison');
  } finally {
    await evaluate(`localStorage.clear(); sessionStorage.clear(); for (const [key, value] of ${JSON.stringify(saved[0])}) localStorage.setItem(key, value); for (const [key, value] of ${JSON.stringify(saved[1])}) sessionStorage.setItem(key, value)`);
    await size(1440, 1100);
  }
}
