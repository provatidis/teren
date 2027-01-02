import assert from 'node:assert/strict';
import { fontWidth } from './font-width.js';
import { dragRangeToMax } from './touch-range.js';
import { keepsTopLines } from './turned-lab-checks.js';
import { staysStillInWiderText } from './wider-text.js';

const part = name => 'ten-' + name;

// The extra $10: a slider for what the loan costs, two sizes, the sums that follow them, and the lab that opens with the same loop.
export async function checkExtraTen({ evaluate, navigate, text, call, fill, nextEvent, base }) {
  const size = (width, height) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
  const settle = () => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
  const until = (condition, what) => evaluate(`new Promise((resolve, reject) => { const deadline = Date.now() + 10000; const check = () => { let ok = false; try { ok = ${condition}; } catch {} if (ok) resolve(); else if (Date.now() > deadline) reject(new Error(${JSON.stringify(what)})); else setTimeout(check, 20); }; check(); })`);
  const open = async () => { await navigate(base + 'extra-10'); await until("!document.getElementById('ten-slider').disabled", 'The slider did not start'); await settle(); };
  const say = async (...parts) => (await Promise.all(parts.map(name => text(part(name))))).map(words => words.trim());
  const press = async selector => { await evaluate(`document.querySelector('${selector}').click()`); await settle(); };
  const jump = () => press('#ten-jump'), borrow = amount => press(`#ten-sizes [value="${amount}"]`);
  const stored = () => evaluate("JSON.stringify([localStorage, sessionStorage].map(store => Object.entries(store).filter(([key]) => key !== 'teren-reading-position-v1').sort()))");
  const tops = "[...document.querySelectorAll('main :is(h1, h2, h3, p, label, input, li, a, .ten-row, .ten-row strong, .ten-bar, .ten-size button, .fall-ends, .site-footer)')].filter(e => e.checkVisibility() && !e.closest('.sr-only')).map(e => Math.round(e.getBoundingClientRect().top + scrollY))";
  // Where each bar ends, in percent of the card's.
  const bars = () => evaluate("['cost', 'gap', 'over'].map(name => { const bar = document.getElementById('ten-' + name), all = bar.parentElement.getBoundingClientRect(), box = bar.getBoundingClientRect(); return box.width ? Math.round(100 * (box.right - all.left) / all.width) : 0; })");
  await navigate(base);
  const saved = await evaluate('[Object.entries(localStorage), Object.entries(sessionStorage)]');
  try {
    await evaluate('localStorage.clear(); sessionStorage.clear()');
    // From Home, the last of the two pages under the topics.
    await size(390, 844); await navigate(base);
    const arrived = nextEvent('Page.loadEventFired');
    await evaluate("[...document.querySelectorAll('.home-across')].at(-1).click()"); await arrived;
    assert.equal(await evaluate('location.pathname'), new URL(base).pathname + 'extra-10');

    await size(402, 730); await open();
    const before = await stored();
    assert.deepEqual(await say('headline', 'earned', 'interest', 'more', 'shown', 'jump'), ['Borrow $2,000 for a year. Earn $10 more.', '+$80.00', '−$70.00', '+$10.00', '3.44% a year', 'Try 4%']);
    assert.equal(await text(part('after')), 'After a year, with the loan paid back, you have $1,050. Just holding your wstETH gives you $1,040.');
    // In a wider font the sentences take more lines, and the slider starts a little lower.
    const usual = await fontWidth(evaluate) < 1.02, slider = await evaluate("document.getElementById('ten-jump').getBoundingClientRect().bottom - innerHeight");
    assert.ok(slider < (usual ? 0 : 100), `The sums and the slider share the first phone screen, but end ${slider}px under it.`);
    assert.deepEqual(await bars(), [57, 65, 0]);
    assert.deepEqual(await evaluate("(() => { const line = document.querySelector('.ten-line').getBoundingClientRect(), [first, last] = [...document.querySelectorAll('.ten-bar')].map(bar => bar.getBoundingClientRect()), staking = document.querySelector('.ten-staking').getBoundingClientRect(); return [line.top <= first.top, line.bottom >= last.bottom, line.bottom - line.top < 80, Math.abs(line.left - staking.right) < 1]; })()"), [true, true, true, true], 'A line joins the two bars where staking’s earnings end.');

    // There and back: the button goes to 4%, returns to the reader's own rate, and tells assistive technology.
    await jump();
    assert.deepEqual(await say('headline', 'interest', 'more', 'jump', 'status'), ['Borrow $2,000 for a year. Earn $1.62 less.', '−$81.62', '−$1.62', 'Back to 3.44%', '4% a year. Borrow $2,000 for a year. Earn $1.62 less.']);
    assert.deepEqual(await bars(), [65, 0, 66]);
    await jump(); assert.deepEqual(await say('more', 'jump'), ['+$10.00', 'Try 4%']);
    await fill(part('slider'), '450'); await jump(); assert.equal(await text(part('jump')), 'Back to 4.5%', 'The way back is to the reader’s own rate.');
    await jump(); assert.deepEqual(await say('headline', 'note'), ['Borrow $2,000 for a year. Earn $12 less.', 'Interest on the interest makes 4.5% cost 4.6% over the year, more than the 4% staking earns. They meet at 3.92%.']);
    await fill(part('slider'), '392'); assert.deepEqual(await say('headline', 'more'), ['At 3.92%, the loan costs what staking earns.', '+$0.04']);

    // The bigger loan changes every sum and not the break-even rate, and nothing above it moves.
    await fill(part('slider'), '344'); const control = "document.getElementById('ten-sizes').getBoundingClientRect().top", place = await evaluate(control);
    await borrow(7000);
    assert.deepEqual(await say('headline', 'borrowed', 'on', 'earned', 'interest', 'more', 'loop', 'holding', 'status'), ['Borrow $7,000 for a year. Earn $35 more.', '$7,000', '$7,000', '+$280.00', '−$244.99', '+$35.01', '$1,075.01', '$1,040', 'Borrow $7,000 for a year. Earn $35 more.']);
    assert.deepEqual([await evaluate(control), await bars(), await evaluate("document.getElementById('ten-bigger').checkVisibility()")], [place, [57, 65, 0], true]);
    assert.deepEqual(await evaluate("[...document.querySelectorAll('#ten-sizes button')].map(button => button.getAttribute('aria-pressed'))"), ['false', 'true']);
    await borrow(2000); assert.equal(await evaluate("document.getElementById('ten-bigger').checkVisibility()"), false);

    // A finger drags the slider, and an arrow key moves it by two hundredths of a percent.
    await dragRangeToMax({ evaluate, call, fill }, part('slider'), { inset: 14 });
    assert.deepEqual(await say('headline', 'shown', 'interest'), ['Borrow $2,000 for a year. Earn $44 less.', '6% a year', '−$123.67']);
    await evaluate("document.getElementById('ten-slider').focus()"); for (const type of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 });
    await settle();
    assert.equal(await text(part('shown')), '5.98% a year');
    assert.equal(await stored(), before, 'Trying it saves nothing.');

    // Nothing moves while the slider is dragged, at either size, and the page does not shift as its script starts.
    for (const width of [201, 230, 268, 320, 330, 344, 360, 375, 390, 402, 430, 440, 500, 620, 768, 899, 900, 1024, 1180, 1440]) {
      await size(width, 800);
      await call('Network.enable'); await call('Network.setBlockedURLs', { urls: ['*/extra-10-entry*.js'] });
      await navigate(base + 'extra-10'); const still = await evaluate(tops);
      await call('Network.setBlockedURLs', { urls: [] });
      await open();
      const first = await evaluate(tops), shift = Math.max(...first.map((top, i) => Math.abs(top - still[i])));
      // Where sentences wrap depends on the font, so the room kept before the script runs is for the usual one.
      if (width >= 320 && usual) assert.ok(shift <= 1, `At ${width}px the page shifts by ${shift}px as its script starts`);
      for (const amount of [2000, 7000]) {
        await borrow(amount);
        const seen = await evaluate(`(() => { const slider = document.getElementById('ten-slider'), tops = () => ${tops}, first = tops(); let moved = 0, wide = 0; const past = new Set();
          for (let rate = 200; rate <= 600; rate += 2) { slider.value = rate; slider.dispatchEvent(new Event('input', { bubbles: true })); tops().forEach((top, i) => { moved = Math.max(moved, Math.abs(top - first[i])); });
            wide = Math.max(wide, document.documentElement.scrollWidth - innerWidth); for (const e of document.querySelectorAll('.ten-row > *, .fall-price > *, .ten-size button, #ten-headline span')) if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) past.add(e.textContent); }
          return { moved, wide, past: [...past] }; })()`);
        assert.deepEqual([seen.moved, seen.wide, seen.past], [0, 0, []], `${width}px, $${amount}`);
      }
      assert.ok(await evaluate("[...document.querySelectorAll('.fall-ends button, .ten-size button, .ten-notes a, .fall-notice a')].every(e => e.getBoundingClientRect().height >= 43.5)"), 'Targets at ' + width + 'px');
    }

    for (const [width, height] of [[402, 730], [1280, 800]]) { await size(width, height); await open(); await staysStillInWiderText({ evaluate }, part('slider'), `The extra $10 at ${width}px`); }

    // The lab opens with the loop of this page, or with one of its three changes, and leaves the reader's own setups alone.
    await size(390, 844);
    const field = id => `document.getElementById('lst-${id}').value`;
    for (const [link, shows] of [
      ['#ten-lab', `${field('borrowAPR')} === '4.5' && ${field('targetExposure')} === '8' && ${field('discount')} === '0'`],
      ['.ten-takes li:nth-child(1) a', `${field('borrowAPR')} === '3.44' && ${field('targetExposure')} === '3' && ${field('discount')} === '0.48'`],
      ['.ten-takes li:nth-child(2) a', `${field('swapCost')} === '0.48' && ${field('discount')} === '0'`],
      ['.ten-takes li:nth-child(3) a', `document.getElementById('lst-rateChange').checked && ${field('laterAPR')} === '8' && ${field('changeDay')} === '326'`],
    ]) {
      await open(); await fill(part('slider'), '450'); await borrow(7000);
      const loaded = nextEvent('Page.loadEventFired');
      await evaluate(`document.querySelector('${link}').click()`); await loaded;
      await until(`${shows} && document.getElementById('lst-break-even-value').textContent.endsWith('%')`, link + ' does not open this page’s loop');
    }
    // The labs note for their lessons where they should lead back to. That is not a setup of the reader's.
    await evaluate("sessionStorage.removeItem('teren-lending-return-v1')");
    assert.equal(await stored(), before, 'Opening a loop in the lab leaves the reader’s own setups alone.');

    // Without its script the page still carries its example, with its controls off.
    await call('Network.setBlockedURLs', { urls: ['*/ui/extra-ten*.js'] });
    await navigate(base + 'extra-10'); await until("document.getElementById('ten-move').classList.contains('is-still')", 'The still controls are not marked');
    assert.deepEqual([await evaluate("[...document.querySelectorAll('#ten-move :is(input, button)')].every(control => control.disabled)"), ...await say('headline')], [true, 'Borrow $2,000 for a year. Earn $10 more.']);
    await call('Network.setBlockedURLs', { urls: [] });

    await keepsTopLines({ evaluate, navigate, call, base }, 'extra-10', 'ten-slider');
    console.log('PASS: the extra $10: the slider, its button, both sizes, a steady page from 201px to 1440px, the four links to the lab and a turned phone or tablet');
  } finally {
    await call('Network.setBlockedURLs', { urls: [] });
    await size(1440, 1100);
    await navigate(base);
    await evaluate(`localStorage.clear(); sessionStorage.clear();
      for (const [key, value] of ${JSON.stringify(saved)}[0]) localStorage.setItem(key, value);
      for (const [key, value] of ${JSON.stringify(saved)}[1]) sessionStorage.setItem(key, value);`);
  }
}
