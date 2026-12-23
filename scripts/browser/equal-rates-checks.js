import assert from 'node:assert/strict';

const settle = evaluate => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');

// With one rate for the whole term the day slider changes nothing. The lab says so, and offers a second rate in one tap.
export async function checkEqualRates({ evaluate, navigate, fill, click, text, call, base }) {
  const size = (width, height) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
  const lab = (first, second, day = 0, from = 'from=home&show=path') => navigate(base + 'yield.html?' + from + '#yield=pendle-split-v1&ytPrice=0.1&days=365&firstApy=' + first + '&secondApy=' + second + '&switchDay=' + day + '&budget=100');
  const now = () => evaluate(`(() => { const $ = id => document.getElementById(id), button = $('split-try-rate'), box = button.getBoundingClientRect();
    return { says: $('split-rates').textContent, offer: button.checkVisibility() ? button.textContent : null, height: box.height, right: box.right, second: $('split-second').value,
      earned: $('split-reading').textContent.match(/earned ([\\d,.]+) USDC/)?.[1], focus: document.activeElement.id, wide: document.documentElement.scrollWidth > innerWidth }; })()`);
  await navigate(base + 'yield.html');
  const saved = await evaluate('[Object.entries(localStorage), Object.entries(sessionStorage)]');
  try {
    for (const width of [320, 390, 1280]) {
      await size(width, 844); await lab(6, 6); await settle(evaluate);
      const open = await now();
      assert.deepEqual([open.says, open.offer, open.earned], ['Both rates are 6%, so the day makes no difference.', 'Try 15% from that day →', '57.00'], width + 'px');
      assert.ok(open.height >= 44 && open.right <= width && !open.wide, 'The offer is a full touch target inside the page at ' + width + 'px: ' + JSON.stringify(open));
      for (const day of ['180', '365', '0']) { await fill('split-switch', day); assert.equal((await now()).earned, '57.00', 'The day makes no difference, as the line says.'); }
      // One tap makes the slider matter: early enough, the interest covers the 100 USDC cost.
      await click('split-try-rate'); await settle(evaluate);
      const tried = await now();
      assert.deepEqual([tried.says, tried.offer, tried.second, tried.earned, tried.focus, tried.wide], ['6% APY for 0 days, then 15% for 365 days.', null, '15', '142.50', 'split-switch', false], width + 'px');
      const earned = []; for (const day of ['90', '180', '365']) { await fill('split-switch', day); earned.push((await now()).earned); }
      assert.deepEqual(earned, ['120.77', '99.46', '57.00']);
    }
    // The other rate is offered when 15% is already used, or the first rate is higher still.
    for (const [rate, offer] of [['0', '15%'], ['14.99', '15%'], ['15', '5%'], ['24', '5%']]) {
      await lab(rate, rate, 100); await settle(evaluate);
      assert.deepEqual([(await now()).says, (await now()).offer], ['Both rates are ' + rate + '%, so the day makes no difference.', 'Try ' + offer + ' from that day →']);
      await click('split-try-rate'); assert.equal((await now()).second, parseFloat(offer) + ''); assert.equal((await now()).offer, null);
    }
    // It is the reader's own edit: a reload keeps it. In a lesson's example nothing is kept.
    await lab(6, 6); await click('split-try-rate');
    assert.match(await evaluate("localStorage.getItem('teren-split-yield-v1')"), /secondApy=15|"secondApy":15/);
    await evaluate('localStorage.clear(); sessionStorage.clear()');
    await lab(6, 6, 0, 'from=lesson'); await click('split-try-rate');
    assert.equal((await now()).second, '15'); assert.equal(await evaluate("localStorage.getItem('teren-split-yield-v1')"), null);
    // Different rates, and a rate that cannot be read, offer nothing.
    await lab(5, 15, 80); assert.deepEqual([(await now()).says, (await now()).offer], ['5% APY for 80 days, then 15% for 285 days.', null]);
    await evaluate("document.getElementById('split-settings').open = true"); await fill('split-second', '5'); assert.equal((await now()).offer, 'Try 15% from that day →');
    await fill('split-second', ''); assert.deepEqual([(await now()).says, (await now()).offer], ['—', null]);
    // A result and its gain add up on the page: 100.04 is 0.04 above 100.
    await lab(10.53, 10.53); await settle(evaluate);
    assert.match(await text('split-reading'), /^At maturity, YT has earned 100\.04 USDC after fees, 0\.04 USDC above the purchase price\./);
    assert.deepEqual([await text('strategy-yt-value'), await text('strategy-yt-change')], ['100.04 USDC', 'Gain of 0.04 USDC']);
  } finally {
    await navigate(base + 'yield.html');
    await evaluate(`(([local, session]) => { localStorage.clear(); sessionStorage.clear(); for (const [k, v] of local) localStorage.setItem(k, v); for (const [k, v] of session) sessionStorage.setItem(k, v); })(${JSON.stringify(saved)})`);
    await size(1280, 900);
  }
  console.log('PASS: one rate for the whole term says the day makes no difference and offers a second rate in one tap, and results and gains add up');
}
