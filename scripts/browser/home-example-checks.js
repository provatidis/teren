import assert from 'node:assert/strict';
import { dragRangeToMax } from './touch-range.js';
import { staysStillInWiderText } from './wider-text.js';

const settle = evaluate => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
const part = name => 'home-example-' + name;

// Home's three questions, their one live example, and the plain links under them.
export async function checkHomeExamples({ evaluate, navigate, text, call, fill, nextEvent, reload, base }) {
  const size = (width, height) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
  const ready = () => evaluate(`new Promise((resolve, reject) => { const deadline = Date.now() + 10000; const check = () => {
    if (!document.getElementById('home-example-slider').disabled) resolve(); else if (Date.now() > deadline) reject(new Error('The home example did not start')); else setTimeout(check, 20); }; check(); })`);
  const open = async () => { await navigate(base); await ready(); await settle(evaluate); };
  const choose = async name => { await evaluate(`document.querySelector('.home-choose [data-example="${name}"]').click()`); await settle(evaluate); };
  const jump = async () => { await evaluate("document.getElementById('home-example-jump').click()"); await settle(evaluate); };
  const say = async (...parts) => Promise.all(parts.map(name => text(part(name))));
  const stored = () => evaluate("JSON.stringify([localStorage, sessionStorage].map(store => Object.entries(store).filter(([key]) => key !== 'teren-reading-position-v1').sort()))");
  await navigate(base);
  const saved = await evaluate('[Object.entries(localStorage), Object.entries(sessionStorage)]');
  try {
    // A first visit: no shortcuts of the reader’s own above the questions.
    await evaluate('localStorage.clear(); sessionStorage.clear()');
    await size(390, 844); await open();
    const before = await stored();
    assert.deepEqual(await say('headline', 'setup', 'shown', 'jump'), ['Up $414, yet $86 behind holding.',
      'You put $500 of ETH and $500 of USDC in a pool. Then ETH rose from $2,000 to $4,000.', '$4,000', 'Try $2,000']);
    assert.ok(await evaluate("document.querySelector('.home-example-ends').getBoundingClientRect().bottom < innerHeight"), 'The questions, the result, the slider and its button share the first phone screen.');

    // There and back: the button goes to the point where the surprise ends, then returns.
    await jump(); assert.deepEqual(await say('headline', 'jump'), ['Same price. Same $1,000.', 'Back to $4,000']);
    await jump(); assert.deepEqual(await say('headline', 'jump'), ['Up $414, yet $86 behind holding.', 'Try $2,000']);
    await fill(part('slider'), '100'); assert.equal(await text(part('headline')), 'Down $293, and $43 behind holding.');
    await jump(); assert.equal(await text(part('jump')), 'Back to $1,000', 'The way back is to the reader’s own price.');
    await jump(); assert.equal(await text(part('shown')), '$1,000');

    // Each topic keeps its own place, and says its choice and result to assistive technology.
    await choose('lending');
    assert.deepEqual(await say('headline', 'setup', 'label-1', 'value-1', 'status'), ['$200 above the debt, yet the loan can be liquidated.',
      'You borrowed $1,000 against 1 ETH at $2,000. Then ETH fell to $1,200.', '80% of your $1,200', '$960', '$1,200. $200 above the debt, yet the loan can be liquidated.']);
    await jump(); assert.equal(await text(part('headline')), 'Exactly on the liquidation line.');
    await choose('yield');
    assert.deepEqual(await say('jump', 'lesson'), ['Try about 10.53%', 'Learn how yield is split →']);
    await jump();
    assert.deepEqual(await say('headline', 'shown', 'why'), ['You got your $100 back.', '10.53%', 'You broke even. The same $100 left in the deposit would have made $10.53.']);
    await choose('liquidity'); assert.equal(await text(part('shown')), '$1,000');
    assert.deepEqual(await say('lesson', 'why'), ['See the lesson →', 'As ETH fell, traders sold it to the pool. Earning $42.90 in fees would close the gap.']);
    assert.deepEqual(await evaluate("[...document.querySelectorAll('.home-choose button')].map(b=>b.getAttribute('aria-pressed'))"), ['true', 'false', 'false']);
    assert.equal(await evaluate("document.getElementById('home-example-slider').getAttribute('aria-valuetext')"), '$1,000. Down $293, and $43 behind holding.');

    // The dot stands over the thumb and the button under its point; a finger drag moves only the example.
    for (const name of ['liquidity', 'lending', 'yield']) {
      await choose(name);
      const off = await evaluate(`(() => { const s = document.getElementById('home-example-slider'), box = s.getBoundingClientRect();
        const middle = id => { const r = document.getElementById('home-example-' + id).getBoundingClientRect(); return r.left + r.width / 2; };
        return [Math.abs(middle('dot') - (box.left + 14 + (box.width - 28) * s.value / s.max)), Math.abs(middle('mark') - middle('jump'))]; })()`);
      assert.ok(off.every(distance => distance < 1), name + ' ' + off);
    }
    await choose('liquidity'); await dragRangeToMax({ evaluate, call, fill }, part('slider'), { inset: 14 });
    assert.equal(await text(part('headline')), 'Up $1,000, yet $500 behind holding.');
    await evaluate("document.getElementById('home-example-slider').focus()"); for (const type of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 });
    await settle(evaluate);
    assert.equal(await text(part('shown')), '$7,940');
    assert.equal(await stored(), before, 'Trying the examples saves nothing and leaves every shortcut alone.');

    // Nothing around the slider moves while it is dragged, whatever the sentences say, and the two amounts stand on one line or one under
    // the other for the whole drag. The button stays clear of the slider’s two ends with either text, and the dot on the chart of the names over it.
    // The first widths are zoomed phones.
    for (const width of [205, 225, 240, 245, 260, 268, 275, 287, 320, 360, 375, 390, 402, 412, 430, 480, 620, 700, 820, 900, 950, 1024, 1180, 1280, 1366, 1440]) {
      await size(width, 844); await open();
      const seen = await evaluate(`[...document.querySelectorAll('.home-choose button')].map(button => { button.click();
        const slider = document.getElementById('home-example-slider'), setup = document.getElementById('home-example-setup'), example = document.getElementById('home-example'), heights = new Set(), tops = new Set(), sentences = new Set(), amounts = new Set();
        const box = id => document.getElementById('home-example-' + id).getBoundingClientRect(), pair = [...example.querySelectorAll('dd')], jump = document.getElementById('home-example-jump');
        const clear = () => ['low', 'high'].every(end => { const a = box('jump'), b = box(end); return a.left >= b.right || a.right <= b.left || a.top >= b.bottom; });
        const names = ['level', 'kind'].filter(name => document.getElementById('home-example-' + name).textContent).map(name => { const words = document.createRange(); words.selectNodeContents(document.getElementById('home-example-' + name)); return words.getBoundingClientRect(); });
        // The dot has a ring of 2px round it.
        const dotClear = () => { const dot = box('dot'); return names.every(name => dot.left - 2 >= name.right - 1 || dot.right + 2 <= name.left + 1 || dot.top - 2 >= name.bottom - 1 || dot.bottom + 2 <= name.top + 1); };
        let apart = true, inside = true, named = true;
        for (let n = 0; n <= Number(slider.max); n++) { slider.value = n; slider.dispatchEvent(new Event('input', { bubbles: true })); heights.add(example.offsetHeight); tops.add(slider.offsetTop); sentences.add(setup.offsetTop);
          amounts.add(pair.map(amount => amount.offsetTop).join()); inside &&= pair.every(amount => { const words = document.createRange(); words.selectNodeContents(amount); return words.getBoundingClientRect().right <= box('price').right + 1; }); apart &&= clear(); named &&= dotClear(); }
        jump.click(); apart &&= clear(); jump.click();
        return { name: button.dataset.example, heights: [...heights], tops: [...tops], sentences: [...sentences], amounts: [...amounts], apart, inside, named }; })`);
      for (const { name, apart, inside, named, ...still } of seen) assert.ok(Object.values(still).every(places => places.length === 1) && apart && inside && named, width + 'px ' + name + ' ' + JSON.stringify({ ...still, apart, inside, named }));
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true, 'Home fits at ' + width + 'px.');
      assert.ok(await evaluate("[...document.querySelectorAll('.home-choose button, .home-example-ends button, .home-example-links a, .home-tool')].every(e => e.getBoundingClientRect().height >= 43.5)"), 'Targets at ' + width + 'px');
      // A link of two lines has as much room around its words as one of a single line.
      const room = await evaluate(`[...document.querySelectorAll('.home-topic > a')].map(link => { const words = document.createRange(); words.selectNodeContents(link.querySelector('.home-learn-label') ?? link.firstChild);
        const { top, bottom } = words.getBoundingClientRect(), box = link.getBoundingClientRect(); return Math.min(top - box.top, box.bottom - bottom); })`);
      assert.ok(Math.max(...room) - Math.min(...room) < 1.5, 'Room around the links at ' + width + 'px: ' + room);
    }

    // Turning the phone measures the room again.
    await size(390, 844); await open(); await choose('lending'); await size(844, 390); await settle(evaluate);
    assert.equal(await evaluate("(() => { const s = document.getElementById('home-example-slider'), tops = new Set(); for (let n = 0; n <= 140; n++) { s.value = n; s.dispatchEvent(new Event('input', { bubbles: true })); tops.add(s.offsetTop); } return tops.size; })()"), 1);
    assert.equal(await text(part('shown')), '$2,000', 'A resize keeps the example and its place.');
    await size(402, 730);
    for (const name of ['liquidity', 'lending', 'yield']) { await open(); await choose(name); await staysStillInWiderText({ evaluate }, part('slider'), `Home, ${name}`); }

    // “Open in the lab” carries the reader’s own number to a lab that shows the same result.
    await size(390, 844);
    for (const [name, value, shows] of [
      ['liquidity', 100, "document.getElementById('scenario-future').value === '1000' && document.getElementById('scenario-lp-value').textContent === '$707.11'"],
      ['lending', 60, "document.getElementById('loan-future').value === '1200' && document.getElementById('loan-health').textContent === '0.96'"],
      ['yield', 60, "document.getElementById('split-first').value === '6' && /57\\.00/.test(document.querySelector('main').textContent) && /43\\.00/.test(document.querySelector('main').textContent)"],
    ]) {
      await open(); await choose(name); await fill(part('slider'), String(value));
      const loaded = nextEvent('Page.loadEventFired');
      await evaluate("document.getElementById('home-example-lab').click()"); await loaded;
      await evaluate(`new Promise((resolve, reject) => { const deadline = Date.now() + 10000; const check = () => { let ok = false; try { ok = ${shows}; } catch {} if (ok) resolve(); else if (Date.now() > deadline) reject(new Error('The ${name} lab does not show Home’s result')); else setTimeout(check, 40); }; check(); })`);
    }
    // The lab notes for its lessons where they should lead back to. That is not a setup of the reader's.
    await evaluate("sessionStorage.removeItem('teren-lending-return-v1')");
    assert.equal(await stored(), before, 'Opening an example in its lab leaves the reader’s own setups alone.');

    // The yield lab opens at its chart, where the reader finds the result Home just showed, and does not call it shared.
    for (const [width, height] of [[390, 844], [768, 1024], [1366, 768]]) {
      await size(width, height); await open(); await choose('yield');
      const loaded = nextEvent('Page.loadEventFired');
      await evaluate("document.getElementById('home-example-lab').click()"); await loaded; await settle(evaluate); await settle(evaluate);
      const seen = () => evaluate(`(() => { const box = id => document.getElementById(id).getBoundingClientRect(), reading = box('split-reading');
        return { top: Math.round(document.querySelector('.yield-path').getBoundingClientRect().top - document.querySelector('.topbar').getBoundingClientRect().bottom), shown: reading.top > 0 && reading.bottom <= innerHeight,
          reading: document.getElementById('split-reading').textContent, notice: document.getElementById('yield-notice').hidden && document.getElementById('split-storage').textContent === '', search: location.search, focus: document.activeElement.id }; })()`);
      const at = await seen();
      assert.ok(at.top >= 0 && at.top <= 16, width + 'px: the chart’s panel starts ' + at.top + 'px under the header');
      assert.deepEqual([at.shown, at.reading, at.notice, at.search, at.focus], [true, 'At maturity, YT has earned 57.00 USDC after fees, 43.00 USDC short of the purchase price. PT can now redeem the 1,000 USDC principal.', true, '?from=home', 'path-title'], width + 'px');
      await reload();
      await settle(evaluate);
      assert.deepEqual([(await seen()).notice, (await seen()).reading], [true, at.reading], 'A reload does not call it shared either.');
    }
    assert.equal(await stored(), before, 'Looking at it in the lab saves nothing.');
    await size(390, 844);

    // The top link and both Uniswap rows land where they say.
    await open(); await evaluate("document.querySelector('.home-tools-link').click()"); await settle(evaluate);
    assert.ok(await evaluate("(r => r.top >= 0 && r.top < 120)(document.getElementById('home-tools-title').getBoundingClientRect())"));
    for (const [row, heading] of [['liquidity.html#range-lab', 'range-lab'], ['liquidity.html#position-lab', 'position-lab']]) {
      await open(); const loaded = nextEvent('Page.loadEventFired');
      await evaluate(`document.querySelector('.home-tool[href="${row}"]').click()`); await loaded;
      await evaluate(`new Promise((resolve, reject) => { const deadline = Date.now() + 10000; const check = () => { if (document.getElementById('${heading}')?.checkVisibility()) resolve(); else if (Date.now() > deadline) reject(new Error('${row}')); else setTimeout(check, 40); }; check(); })`);
    }
    // Both of a returning reader’s shortcuts: above the questions, with the labs and lessons still on the first laptop screen.
    await evaluate("localStorage.setItem('teren-learning-location-v1','lending.html#lesson=borrow')");
    await navigate(base + 'lending.html#experiment'); await fill('loan-future', '1700');
    await size(1366, 768); await open();
    assert.deepEqual(await evaluate("['home-experiment','home-continue'].map(id => document.getElementById(id).checkVisibility() && document.getElementById(id).getBoundingClientRect().bottom <= document.querySelector('.home-choose').getBoundingClientRect().top)"), [true, true]);
    assert.ok(await evaluate("[...document.querySelectorAll('.home-lab-link, .home-learn-link')].every(a => a.getBoundingClientRect().bottom < innerHeight)"), 'Two shortcuts leave every lab and its lessons on the first laptop screen.');
    console.log('PASS: Home’s three live examples, their jump buttons, steady layout from 205px to 1440px, lab handoffs and untouched saved work');
  } finally {
    await size(1440, 1100);
    await evaluate(`localStorage.clear(); sessionStorage.clear();
      for (const [key, value] of ${JSON.stringify(saved)}[0]) localStorage.setItem(key, value);
      for (const [key, value] of ${JSON.stringify(saved)}[1]) sessionStorage.setItem(key, value);`);
  }
}
