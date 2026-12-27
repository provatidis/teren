import assert from 'node:assert/strict';
import { fontWidth } from './font-width.js';

// Both liquidity labs mark, on the price slider, the prices at which the position beats holding, and name them under it.
export async function checkHoldingBand({ evaluate, navigate, click, fill, text, call, base }) {
  const size = (width, height) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
  const settle = () => evaluate('new Promise(resolve => { let left = 8; const step = () => --left ? requestAnimationFrame(step) : resolve(); requestAnimationFrame(step); })');
  const labs = { full: ['scenario', 'scenario-price-slider', 'scenario-explorer-gap'], range: ['cl', 'cl-explorer', 'cl-gap'] };
  const line = lab => text(labs[lab][0] + '-band-key');
  const marked = lab => evaluate(`document.getElementById('${labs[lab][0]}-band').checkVisibility()`);
  // With the thumb at each price the line names, its middle stands at that end of the green.
  const apart = lab => evaluate(`(() => { const [prefix, id] = ${JSON.stringify(labs[lab])}, slider = document.getElementById(id), box = slider.getBoundingClientRect(), mark = document.getElementById(prefix + '-band').getBoundingClientRect();
    const start = Number(document.getElementById(prefix + '-start').value.replaceAll(',', '')), along = price => ${lab === 'full' ? '(Math.log(price / start) / Math.log(4) + 1) / 2' : '(price - slider.min) / (slider.max - slider.min)'};
    const line = document.getElementById(prefix + '-band-key').textContent, prices = [...line.matchAll(/\\$([\\d,.]+)/g)].map(match => Number(match[1].replaceAll(',', '')));
    const ends = line.includes(' from ') ? [mark.left, mark.right] : line.includes(' above ') ? [mark.left] : [mark.right];
    return ends.map((x, i) => Math.abs(x - (box.left + 26 + (box.width - 52) * along(prices[i])))); })()`);
  const near = async lab => { for (const gap of await apart(lab)) assert.ok(gap < 1, lab + ': an end of the green is ' + gap + 'px from the price it stands for.'); };
  // Drag from end to end, over both edges of the range as well. The result agrees with the line at every price,
  // the line stays as it is, and the slider stays under the finger.
  const drag = lab => evaluate(`(() => { const [prefix, id, gap] = ${JSON.stringify(labs[lab])}, slider = document.getElementById(id), key = document.getElementById(prefix + '-band-key'), said = key.textContent;
    const [low, high] = [...said.matchAll(/\\$([\\d,.]+)/g)].map(match => Number(match[1].replaceAll(',', ''))), top = () => slider.getBoundingClientRect().top, from = top(), kept = slider.value, wrong = [];
    const stops = Array.from({ length: 81 }, (_, i) => Number(slider.min) + (slider.max - slider.min) * i / 80);
    if (prefix === 'cl') stops.push(...['cl-lower', 'cl-upper'].map(edge => Number(document.getElementById(edge).value.replaceAll(',', ''))));
    for (const stop of stops) { slider.value = stop; slider.dispatchEvent(new Event('input', { bubbles: true }));
      const price = Number(document.getElementById(prefix === 'cl' ? 'cl-future' : 'scenario-future').value.replaceAll(',', '')), ahead = document.getElementById(gap).textContent.includes('ahead of');
      if (ahead !== (price > low && price < high)) wrong.push('at ' + price + ' the result disagrees');
      if (key.textContent !== said) wrong.push('the line changed');
      if (Math.abs(top() - from) > .5) wrong.push('the slider moved at ' + price); }
    slider.value = kept; slider.dispatchEvent(new Event('input', { bubbles: true })); return [...new Set(wrong)]; })()`);

  await navigate(base + 'about.html');
  const saved = await evaluate('Object.entries(localStorage)');
  await evaluate('localStorage.clear()');
  const usualFont = await fontWidth(evaluate) < 1.02;
  try {
    for (const [width, height] of [[1280, 800], [390, 844], [360, 740]]) {
      await size(width, height);
      await navigate(base + 'about.html'); await navigate(base + 'liquidity.html#lp-lab'); await settle();
      assert.deepEqual([await line('full'), await marked('full')], ['Matches holding only at $2,000.00', false], 'Without fees no price beats holding.');
      await fill('scenario-fees', '100');
      assert.deepEqual([await line('full'), await marked('full')], ['Beats holding from $1,280.00 to $2,880.00', true]);
      await near('full');
      await navigate(base + 'liquidity.html#range-lab'); await settle();
      assert.deepEqual([await line('range'), await marked('range')], ['Matches holding only at $2,000.00', false]);
      await fill('cl-fees', '60');
      assert.deepEqual([await line('range'), await marked('range')], ['Beats holding from $1,865.28 to $2,139.42', true]);
      await near('range');
      // A wider font than the site's own takes other lines, so only the usual one is held still on a phone.
      if (width > 750 || usualFont) {
        assert.deepEqual(await drag('range'), [], width + 'px, price range');
        await evaluate('localStorage.clear()'); await navigate(base + 'about.html'); await navigate(base + 'liquidity.html#lp-lab'); await settle(); await fill('scenario-fees', '100');
        assert.deepEqual(await drag('full'), [], width + 'px, full range');
      }
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true, width + 'px slides sideways.');
      await evaluate('localStorage.clear()');
    }
    // The other cases, in the full-range lab: no lower end, only the start, never.
    await size(1280, 800); await navigate(base + 'about.html'); await navigate(base + 'liquidity.html#lp-lab'); await settle();
    for (const [fees, cost, said, green] of [['2600', '0', 'Beats holding below $8,159.22', true], ['100', '40', 'Beats holding from $1,428.32 to $2,667.68', true], ['100', '100', 'Matches holding only at $2,000.00', false], ['100', '150', 'Behind holding at every ETH price', false]]) {
      await fill('scenario-fees', fees); await fill('scenario-opening-cost', cost);
      assert.deepEqual([await line('full'), await marked('full')], [said, green]);
    }
    // The slider's own description names the prices too, and Match holding makes the chosen price one end.
    await click('scenario-reset'); await click('scenario-match-fees');
    assert.equal(await line('full'), 'Beats holding from $1,555.73 to $2,500.00');
    assert.match(await evaluate("document.getElementById('scenario-price-slider').getAttribute('aria-describedby').split(' ').map(id => document.getElementById(id).textContent).join(' ')"), /^Beats holding from \$1,555\.73 to \$2,500\.00 Each price shows/);
  } finally {
    await navigate(base + 'about.html');
    await evaluate(`localStorage.clear(); for (const [key, value] of ${JSON.stringify(saved)}) localStorage.setItem(key, value)`);
    await size(1440, 1100);
  }
  console.log('PASS: both liquidity labs mark and name the prices at which the position beats holding, and the slider stays still while it is dragged');
}
