import assert from 'node:assert/strict';
import { fontWidth } from './font-width.js';
import { dragRangeToMax } from './touch-range.js';
import { keepsTopLines } from './turned-lab-checks.js';
import { staysStillInWiderText } from './wider-text.js';

const part = name => 'fall-' + name;

// One fall, four positions: one slider, the four rows that follow it, and the labs that open with the same setups.
export async function checkOneFall({ evaluate, navigate, text, call, fill, nextEvent, base }) {
  const size = (width, height) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
  const settle = () => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
  const until = (condition, what) => evaluate(`new Promise((resolve, reject) => { const deadline = Date.now() + 10000; const check = () => { let ok = false; try { ok = ${condition}; } catch {} if (ok) resolve(); else if (Date.now() > deadline) reject(new Error(${JSON.stringify(what)})); else setTimeout(check, 20); }; check(); })`);
  const open = async () => { await navigate(base + 'one-fall'); await until("!document.getElementById('fall-slider').disabled", 'The slider did not start'); await settle(); };
  const say = (...parts) => Promise.all(parts.map(name => text(part(name))));
  const row = name => evaluate(`(row => [...row.querySelectorAll('.fall-money strong, .fall-money small, .fall-note')].map(e => e.textContent))(document.getElementById('fall-${name}'))`);
  const jump = async () => { await evaluate("document.getElementById('fall-jump').click()"); await settle(); };
  const stored = () => evaluate("JSON.stringify([localStorage, sessionStorage].map(store => Object.entries(store).filter(([key]) => key !== 'teren-reading-position-v1').sort()))");
  const tops = "[...document.querySelectorAll('main :is(h1, h2, h3, p, small, label, input, li, a, .fall-row, .fall-bar, .fall-plot, .fall-ends, .site-footer)')].filter(e => !e.closest('.fall-plot *, .fall-money, .sr-only')).map(e => Math.round(e.getBoundingClientRect().top + scrollY))";
  await navigate(base);
  const saved = await evaluate('[Object.entries(localStorage), Object.entries(sessionStorage)]');
  try {
    await evaluate('localStorage.clear(); sessionStorage.clear()');
    // From Home, under the three topics.
    await size(390, 844); await navigate(base);
    assert.ok(await evaluate("document.querySelector('.home-across').getBoundingClientRect().top > Math.max(...[...document.querySelectorAll('.home-topic')].map(topic => topic.getBoundingClientRect().bottom))"));
    const arrived = nextEvent('Page.loadEventFired');
    await evaluate("document.querySelector('.home-across').click()"); await arrived;
    assert.equal(await evaluate('location.pathname'), new URL(base).pathname + 'one-fall');

    await size(402, 730); await open();
    const before = await stored();
    assert.deepEqual(await say('headline', 'setup', 'shown', 'jump'), ['ETH came back. The loan could stay $188 short.',
      'Each position starts with $1,000 of your own money. ETH falls from $2,000 to $1,200, then returns to $2,000.', '$1,200, down 40%', 'Try $1,300']);
    assert.ok(await evaluate("document.querySelector('.fall-ends').getBoundingClientRect().bottom < innerHeight && document.getElementById('fall-pool').getBoundingClientRect().top < innerHeight"), 'The slider and the start of the four positions share the first phone screen.');
    assert.deepEqual(await row('loan'), ['$600', '−40%', '$812.50', 'if liquidated', 'Health factor 0.96. $262.50 of your ETH can be taken to repay $250. That ETH does not come back, and at $2,000 it is worth $437.50.']);

    // There and back: the button goes above the loan's line, then returns, and tells assistive technology.
    await jump();
    assert.deepEqual(await say('headline', 'jump', 'status', 'lowest'), ['ETH came back. So did all four.', 'Back to $1,200', '$1,300, down 35%. ETH came back. So did all four.', 'At $1,300']);
    assert.deepEqual(await row('loan'), ['$650', '−35%', '$1,000', '', 'Health factor 1.04. Above 1, so nothing can be taken.']);
    await jump(); assert.deepEqual(await say('headline', 'jump'), ['ETH came back. The loan could stay $188 short.', 'Try $1,300']);
    await fill(part('slider'), '1100'); await jump(); assert.equal(await text(part('jump')), 'Back to $1,100', 'The way back is to the reader’s own price.');
    await jump(); assert.deepEqual(await row('loan'), ['$550', '−45%', '$772.73', 'if liquidated once', 'Health factor 0.88. $262.50 of your ETH can be taken to repay $250, then more. That ETH does not come back, and at $2,000 it is worth $477.27.']);
    assert.equal(await text(part('headline')), 'ETH came back. The loan could stay $227 short, or more.');
    await fill(part('slider'), '1250'); assert.equal(await text(part('headline')), 'ETH came back. So did all four, but only just.');

    // The button stands under its price, a finger drags the slider, and an arrow key moves it by $10.
    const under = await evaluate(`(() => { const box = document.getElementById('fall-slider').getBoundingClientRect(), button = document.getElementById('fall-jump').getBoundingClientRect(); return Math.abs(button.left + button.width / 2 - (box.left + 14 + (box.width - 28) * .3)); })()`);
    assert.ok(under < 1, 'The button stands ' + under + 'px from $1,300');
    await dragRangeToMax({ evaluate, call, fill }, part('slider'), { inset: 14 });
    assert.deepEqual(await say('headline', 'setup', 'shown'), ['No fall, and $1,000 in all four.', 'Each position starts with $1,000 of your own money. ETH stays at $2,000.', '$2,000, no fall']);
    await evaluate("document.getElementById('fall-slider').focus()"); for (const type of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 });
    await settle();
    assert.equal(await text(part('shown')), '$1,990, down 0.5%');
    assert.equal(await stored(), before, 'Trying it saves nothing.');

    const usual = await fontWidth(evaluate) < 1.02;
    // Nothing moves while the slider is dragged, and the page does not shift as its script starts.
    for (const width of [201, 268, 320, 330, 331, 344, 360, 375, 390, 402, 430, 540, 620, 750, 768, 899, 900, 950, 1024, 1180, 1366, 1440]) {
      await size(width, 800);
      await call('Network.enable'); await call('Network.setBlockedURLs', { urls: ['*/one-fall-entry*.js'] });
      await navigate(base + 'one-fall'); const still = await evaluate(tops);
      await call('Network.setBlockedURLs', { urls: [] });
      await open();
      const seen = await evaluate(`(() => { const slider = document.getElementById('fall-slider'), tops = () => ${tops}, first = tops(); let moved = 0, wide = 0; const past = new Set();
        for (let price = 1000; price <= 2000; price += 10) { slider.value = price; slider.dispatchEvent(new Event('input', { bubbles: true })); tops().forEach((top, i) => { moved = Math.max(moved, Math.abs(top - first[i])); });
          wide = Math.max(wide, document.documentElement.scrollWidth - innerWidth); for (const e of document.querySelectorAll('.fall-money strong, .fall-money small, .fall-row h3, .fall-row h3 + p, .fall-price > *')) if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) past.add(e.textContent); }
        return { first, moved, wide, past: [...past] }; })()`);
      assert.deepEqual([seen.moved, seen.wide, seen.past], [0, 0, []], width + 'px');
      const shift = Math.max(...seen.first.map((top, i) => Math.abs(top - still[i])));
      // Where sentences wrap depends on the font, so the room kept before the script runs is for the usual one.
      if (width >= 320 && usual) assert.ok(shift <= 1, `At ${width}px the page shifts by ${shift}px as its script starts`);
      assert.ok(await evaluate("[...document.querySelectorAll('.fall-ends button, .fall-notice a')].every(e => e.getBoundingClientRect().height >= 43.5)"), 'Targets at ' + width + 'px');
    }

    for (const [width, height] of [[402, 730], [1280, 800]]) { await size(width, height); await open(); await staysStillInWiderText({ evaluate }, part('slider'), `One fall at ${width}px`); }

    // Each lab opens with the setup of this page, shows the same result, and leaves the reader's own setups alone.
    await size(390, 844);
    const lab = "document.querySelector('main').textContent";
    for (const [name, shows] of [
      ['pool', "document.getElementById('scenario-future').value === '1100' && document.getElementById('scenario-lp-value').textContent === '$741.62'"],
      ['loan', `document.getElementById('loan-future').value === '1100' && document.getElementById('loan-health').textContent === '0.88' && ${lab}.includes('262.50')`],
      ['loop', `document.getElementById('lst-view-hold').getAttribute('aria-pressed') !== 'false' && ${lab}.includes('1.41')`],
      ['split', `/900\\.00/.test(${lab}) && /100\\.00/.test(${lab}) && document.getElementById('split-storage').textContent === ''`],
    ]) {
      await open(); await fill(part('slider'), '1100');
      const loaded = nextEvent('Page.loadEventFired');
      await evaluate(`document.getElementById('fall-${name}-lab').click()`); await loaded;
      await until(shows, 'The ' + name + ' lab does not show this page’s setup');
    }
    // The labs note for their lessons where they should lead back to. That is not a setup of the reader's.
    await evaluate("sessionStorage.removeItem('teren-lending-return-v1')");
    assert.equal(await stored(), before, 'Opening a setup in its lab leaves the reader’s own setups alone.');

    // Without its script the page still carries its example, with the slider off.
    await call('Network.setBlockedURLs', { urls: ['*/ui/one-fall*.js'] });
    await navigate(base + 'one-fall'); await until("document.getElementById('fall-move').classList.contains('is-still')", 'The still slider is not marked');
    assert.deepEqual([await evaluate("document.getElementById('fall-slider').disabled"), await text(part('headline'))], [true, 'ETH came back. The loan could stay $188 short.']);
    await call('Network.setBlockedURLs', { urls: [] });

    await keepsTopLines({ evaluate, navigate, call, base }, 'one-fall', 'fall-slider');
    console.log('PASS: one fall and four positions: the slider, its button, a steady page from 201px to 1440px, the four labs and a turned phone or tablet');
  } finally {
    await call('Network.setBlockedURLs', { urls: [] });
    await size(1440, 1100);
    await navigate(base);
    await evaluate(`localStorage.clear(); sessionStorage.clear();
      for (const [key, value] of ${JSON.stringify(saved)}[0]) localStorage.setItem(key, value);
      for (const [key, value] of ${JSON.stringify(saved)}[1]) sessionStorage.setItem(key, value);`);
  }
}
