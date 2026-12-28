import { follow as leave } from './follow.js';
import assert from 'node:assert/strict';

// What the reader types is what the lab uses, and what they set up is still there when
// they come back. Fields are typed key by key: setting a value from a script skips the
// browser's own reading of the text, which is where "3,000" used to become 3.
const LOCAL_KEYS = ['teren-split-yield-v1', 'teren-split-yield-exit-v1', 'teren-width-comparison-v1', 'teren-lending-draft-v1', 'teren-liquidation-draft-v1', 'teren-loop-draft-v1', 'teren-lst-loop-draft-v1', 'teren-liquidity-draft-v1', 'teren-experiment-location-v1', 'degenerator-experiments-v1', 'defi-sandbox-v1'];

export async function checkOwnSetups({ evaluate, click, fill, text, navigate: open, reload, base, call, nextEvent }) {
  const navigate = url => open(url, { revisit: true });
  await navigate(base);
  const before = await evaluate(`${JSON.stringify(LOCAL_KEYS)}.map(key => [key, localStorage.getItem(key)])`);
  const clear = async page => {
    await navigate(base + page);
    await evaluate(`${JSON.stringify(LOCAL_KEYS)}.forEach(key => localStorage.removeItem(key)); sessionStorage.clear()`);
    await navigate(base + page);
  };
  const value = id => evaluate(`document.getElementById('${id}').value`);
  const key = async (name, props = {}) => { for (const type of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: name, ...(type === 'keyDown' ? props : {}) }); };
  const openField = id => evaluate(`(() => { const field = document.getElementById('${id}'); for (let node = field; node; node = node.parentElement) if (node.tagName === 'DETAILS') node.open = true; field.focus(); field.select(); return document.activeElement === field; })()`);
  // Type as a reader does, then leave the field.
  const type = async (id, characters, { leave = true } = {}) => {
    assert.equal(await openField(id), true, id + ' takes the focus');
    await key('Backspace', { windowsVirtualKeyCode: 8 });
    for (const character of characters) await key(character, { text: character });
    if (leave) await key('Tab', { windowsVirtualKeyCode: 9 });
  };
  const follow = async selector => { const loaded = nextEvent('Page.loadEventFired'); await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`); await loaded; };
  const homeLink = async () => { await navigate(base); return evaluate("document.getElementById('home-experiment').hidden ? null : document.getElementById('home-experiment').getAttribute('href')"); };

  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  try {
    // 1. Both ways of writing a number, in a field of every lab.
    await clear('liquidity.html#experiment');
    for (const [typed, shown, holding] of [['3,000', '3000', '$6,250.00'], ['3000.5', '3000.5', '$6,250.63'], ['3000,5', '3000.5', '$6,250.63'], ['1.234,5', '1234.5', '$4,043.13'], ['1,234.5', '1234.5', '$4,043.13']]) {
      await type('scenario-future', typed);
      assert.deepEqual([await value('scenario-future'), await text('scenario-hold-value')], [shown, holding], 'A price typed as ' + typed);
    }
    // While the reader is still typing, the text stays as typed and the result already uses it.
    await type('scenario-future', '3,000', { leave: false });
    assert.deepEqual([await value('scenario-future'), await text('scenario-hold-value')], ['3,000', '$6,250.00']);
    await type('scenario-future', 'abc');
    assert.deepEqual([await value('scenario-future'), await text('scenario-future-error')], ['abc', 'Enter a valid number.'], 'Text that is no number stays, with its message.');
    await type('scenario-future', '3,000,50');
    assert.deepEqual([await value('scenario-future'), await text('scenario-future-error')], ['3,000,50', 'Enter a valid number.']);
    await clear('liquidity.html#range-lab');
    await type('cl-future', '2,150'); assert.deepEqual([await value('cl-future'), await text('cl-explorer-value')], ['2150', '$2,150.00']);
    await clear('liquidity.html#compare-widths');
    await type('width-price', '2,150'); assert.equal(await value('width-price'), '2150'); assert.equal(await value('width-a'), '20');
    await clear('liquidity.html#swap-sandbox');
    await type('swap-amount', '1,5'); assert.deepEqual([await value('swap-amount'), await text('average-price')], ['1.5', '$1,964.62 per ETH']);
    await clear('lending.html#experiment');
    await type('loan-borrow', '4,000'); assert.deepEqual([await value('loan-borrow'), await text('loan-setup-caption')], ['4000', '5 ETH supplied · 4,000 USDC borrowed']);
    await type('loan-supplyAPR', '2,5'); assert.equal(await value('loan-supplyAPR'), '2.5');
    await clear('lending.html#loops');
    await type('loop-future', '1,800'); assert.equal(await value('loop-future'), '1800'); assert.match(await text('loop-outcome'), /\$1,800\.00\/ETH/);
    await clear('lending.html#lst-loops');
    await type('lst-swapCost', '0,2'); assert.equal(await value('lst-swapCost'), '0.2'); assert.match(await evaluate('location.hash'), /swapCost=0\.2(&|$)/);
    await clear('yield.html');
    await type('split-budget', '2,500'); assert.equal(await value('split-budget'), '2500'); assert.match(await evaluate("localStorage.getItem('teren-experiment-location-v1')"), /budget=2500\b/);
    await type('split-first', '4,5'); assert.equal(await value('split-first'), '4.5');
    // No lab goes back to a field the browser reads by its own region.
    for (const page of ['liquidity.html', 'lending.html', 'yield.html', 'learn.html', 'yield-learn.html', 'yield-inspect.html']) {
      await navigate(base + page);
      assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('input[type=number]'), input => input.id)"), [], page);
    }
    console.log('PASS: amounts typed with a comma or a point are read as the pages print them in every lab, and the field shows what was understood');

    await clear('lending.html#experiment');
    await type('loan-future', '1000');
    await type('loan-collateral', '5.125');
    assert.equal(await text('loan-health'), '0.82');
    const savedLoan = () => evaluate("localStorage.getItem('teren-lending-draft-v1')");
    const saved = await savedLoan();
    assert.ok(saved);
    await fill('loan-collateral', '5..125');
    assert.equal(await evaluate("document.getElementById('loan-outcomes').hidden && document.getElementById('loan-share').disabled"), true);
    assert.equal(await savedLoan(), saved, 'A pasted typo never replaces the working loan.');
    await reload();
    assert.deepEqual([await value('loan-collateral'), await text('loan-health')], ['5.125', '0.82']);
    for (const lab of ['loan', 'loop']) {
      await clear('lending.html#' + (lab === 'loan' ? 'experiment' : 'loops'));
      const shortcut = `document.querySelector('[data-${lab}-price="0.75"]')`;
      await fill(lab + '-future', '1750');
      for (const start of ['', '5..125', '0', '0.01']) {
        await fill(lab + '-start', start);
        assert.equal(await evaluate(shortcut + '.disabled'), true, 'An unusable price shortcut is disabled.');
        await evaluate(shortcut + '.click()');
        assert.equal(await value(lab + '-future'), '1750');
      }
      await fill(lab + '-start', '2000');
      assert.equal(await evaluate(shortcut + '.disabled'), false);
      await evaluate(shortcut + '.click()');
      assert.equal(await value(lab + '-future'), '1500');
    }
    console.log('PASS: malformed amounts cannot inflate a loan, and invalid price shortcuts preserve the later price');

    // 2. Edits outlive the link the setup was opened by.
    await clear('lending.html#experiment');
    await fill('loan-borrow', '3000');
    await navigate(base); await follow('#home-experiment');
    assert.equal(await value('loan-borrow'), '3000');
    await fill('loan-borrow', '4000');
    await leave(evaluate, "document.getElementById('lending-nav-learn').click()"); assert.equal(await evaluate('location.pathname'), '/supply-and-collateral'); await leave(evaluate, 'history.back()');
    assert.equal(await value('loan-borrow'), '4000', 'Back from Learn keeps the edited loan.');
    await reload(); assert.equal(await value('loan-borrow'), '4000', 'A reload keeps the edited loan.');
    await click('loan-reset'); await reload(); assert.equal(await value('loan-borrow'), '5000', 'A reset holds after a reload.');
    // Opening a link without editing leaves the address as it was sent.
    const link = 'lending.html#loan=collateral-loan-v1&collateral=5&start=2000&borrow=3300&future=2000&days=0&supplyAPR=2&borrowAPR=5&maxLTV=75&threshold=80&budget=500&collateralEnabled=true';
    await navigate(base + link);
    assert.deepEqual([await value('loan-borrow'), await evaluate('location.hash')], ['3300', link.slice(link.indexOf('#'))]);
    await clear('lending.html#loops');
    await fill('loop-days', '21'); await navigate(base); await follow('#home-experiment');
    assert.equal(await value('loop-days'), '21');
    await fill('loop-days', '40'); await reload(); assert.equal(await value('loop-days'), '40', 'A reload keeps the edited loop.');
    await click('loop-reset'); await reload(); assert.equal(await value('loop-days'), '0');
    const full = 'liquidity.html#scenario=cp50-v1&investment=5000&start=2000&future=4000&fees=100';
    await clear('liquidity.html#experiment'); await navigate(base + full);
    assert.equal(await evaluate('location.hash'), full.slice(full.indexOf('#')));
    await fill('scenario-future', '3100'); await reload(); assert.equal(await value('scenario-future'), '3100', 'A reload keeps the edited full-range setup.');
    await navigate(base + 'liquidity.html#scenario=cl-range-v1&investment=5000&start=2000&future=2100&fees=0&lower=1800&upper=2200&fullfees=0');
    await fill('cl-future', '1950'); await reload(); assert.equal(await value('cl-future'), '1950', 'A reload keeps the edited range.');
    console.log('PASS: an edited setup opened from Home, a saved link or a shared link survives a reload, Back and a reset');

    // 3. The liquidity labs keep the reader's setup, and only an edit replaces it.
    await clear('liquidity.html#experiment');
    await fill('scenario-investment', '12345'); await fill('scenario-future', '2600');
    await navigate(base + 'liquidity.html');
    assert.deepEqual([await value('scenario-investment'), await value('scenario-future')], ['12345', '2600'], 'A later visit opens with the last setup.');
    const kept = await homeLink();
    assert.match(kept, /investment=12345&start=2000&future=2600/);
    await navigate(base + 'liquidity.html'); await evaluate("document.querySelector('#scenario-cost-details > summary').click()");
    assert.equal(await homeLink(), kept, 'Looking around the lab leaves Home’s link alone.');
    await navigate(base + full); await evaluate("document.querySelector('#scenario-cost-details > summary').click()");
    await navigate(base + 'liquidity.html');
    assert.equal(await value('scenario-investment'), '12345', 'Looking at someone’s link does not replace the reader’s setup.');
    // Both labs are kept, and Home’s link brings back both.
    await click('lab-range-tab'); await fill('cl-investment', '7777');
    await click('lab-full-tab'); await fill('scenario-investment', '8888');
    await navigate(base); await follow('#home-experiment');
    assert.deepEqual([await value('scenario-investment'), await value('cl-investment')], ['8888', '7777']);
    // A lesson’s example is the lesson’s: moving it leaves the reader’s setup and Home’s link.
    const own = await homeLink();
    await navigate(base + 'liquidity.html?from=lesson-5' + full.slice(full.indexOf('#')));
    await fill('scenario-future', '3500');
    assert.equal(await text('scenario-storage'), 'Lesson setup. Copy a link or save a named experiment to keep your changes.');
    assert.equal(await homeLink(), own);
    await navigate(base + 'liquidity.html'); assert.equal(await value('scenario-investment'), '8888');
    assert.equal(await text('scenario-storage'), 'Working setup kept in this browser. Copy a link to keep or share it.');
    await click('scenario-reset'); await click('lab-range-tab'); await click('cl-reset');
    await navigate(base + 'liquidity.html'); assert.deepEqual([await value('scenario-investment'), await value('cl-investment')], ['5000', '5000'], 'A reset is kept too.');
    console.log('PASS: both liquidity labs reopen with the reader’s last setup; opening sections, shared links and lesson examples leave it and Home’s link alone');

    // 4. The balance on screen can be spent.
    await clear('liquidity.html#swap-sandbox');
    await click('swap-button'); await click('reverse');
    assert.equal(await text('input-balance'), 'Balance: 21,974.32');
    await type('swap-amount', '21974.32');
    assert.deepEqual([await text('swap-error').then(message => /Not enough/.test(message)), await evaluate("document.getElementById('swap-button').disabled")], [false, false]);
    await click('swap-button');
    assert.match(await text('swap-done'), /^Swap complete: 21,974\.32 USDC → /);
    assert.equal(await text('input-balance'), 'Balance: 0.00');
    await clear('liquidity.html#swap-sandbox'); await fill('swap-amount', '10.0001');
    assert.equal(await text('swap-error').then(message => /Not enough/.test(message)), true, 'An amount above the balance shown is still refused.');
    await evaluate("localStorage.removeItem('defi-sandbox-v1')");
    console.log('PASS: the sandbox accepts the balance it shows as the whole balance, and nothing above it');

    // 5. Grab the slider directly after typing, without tabbing out first.
    await clear('lending.html#experiment');
    await fill('loan-future', '2300');
    await navigate(base); await follow('#home-experiment');
    await type('loan-future', '10000', { leave: false });
    const grip = await evaluate("(async () => { const slider = document.getElementById('loan-slider'); slider.scrollIntoView({ block: 'center', behavior: 'instant' }); await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); const box = slider.getBoundingClientRect(); const inset = parseFloat(getComputedStyle(slider).paddingRight) + parseFloat(getComputedStyle(slider).borderRightWidth) + 8; return { x: box.right - inset, y: box.top + box.height / 2, track: box.width - 2 * inset, max: slider.max }; })()");
    await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: grip.x, y: grip.y, button: 'left', clickCount: 1 });
    assert.equal(await evaluate('document.documentElement.dataset.scrubbing'), 'true', 'Leaving the text field does not end a new drag.');
    const seen = [];
    for (let step = 1; step <= 10; step++) {
      await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: grip.x - grip.track * .025 * step, y: grip.y, button: 'left', buttons: 1 });
      seen.push(await evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve([Number(document.getElementById('loan-slider').max), Number(document.getElementById('loan-future').value)]))))"));
    }
    await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: grip.x - grip.track * .25, y: grip.y, button: 'left' });
    assert.deepEqual([...new Set(seen.map(([max]) => max))], [Number(grip.max)], 'The scale does not move during a drag.');
    const last = seen.at(-1)[1];
    assert.ok(Math.abs(last - 7625) < 120, 'A quarter of the track from $10,000 on a $500 to $10,000 scale is about $7,625, not $' + last + '.');
    assert.equal(last, Math.round(last), 'A drag picks a whole-dollar price.');
    assert.equal(await evaluate("new URLSearchParams(location.hash.slice(1)).get('future')"), String(last));
    await reload();
    assert.equal(await value('loan-future'), String(last), 'Reload reopens the price at release.');
    console.log('PASS: a loan drag after typing keeps its scale and reloads at the final price');
    // 6. The yield lab keeps the early sale while the reader looks at maturity.
    const sale = () => evaluate("['split-exit-day', 'split-exit-apy'].map(id => document.getElementById(id).value)");
    await clear('yield.html');
    await click('split-mode-exit'); await fill('split-exit-day', '20'); await fill('split-exit-apy', '25'); await click('split-mode-maturity');
    await reload(); await click('split-mode-exit');
    assert.deepEqual(await sale(), ['20', '25'], 'A reload keeps the early sale.');
    await click('split-mode-maturity'); await fill('split-budget', '2500');
    await navigate(base); await follow('#home-experiment');
    assert.equal(await evaluate("document.getElementById('split-exit-controls').hidden"), true, 'Home’s link opens the view that was left.');
    await click('split-mode-exit'); assert.deepEqual([...await sale(), await value('split-budget')], ['20', '25', '2500'], 'Home’s link keeps the early sale.');
    // A shared setup that says nothing about a sale starts from its own halfway day.
    await navigate(base + 'yield.html#yield=pendle-split-v1&ytPrice=0.03&days=60&firstApy=5&secondApy=15&switchDay=30&budget=1000');
    await click('split-mode-exit'); assert.deepEqual(await sale(), ['30', '10']);
    await clear('yield.html'); await click('split-mode-exit'); await fill('split-exit-apy', '25'); await click('split-reset'); await reload();
    await click('split-mode-exit'); assert.deepEqual(await sale(), ['45', '10'], 'A reset forgets it.');
    console.log('PASS: the yield lab keeps the early-sale day and rate through the maturity view, a reload and Home’s link');

    // 7. An unfinished entry never costs the reader the batches they added.
    await clear('liquidity.html#follow-fees');
    await fill('width-a', '12'); await click('fee-flow-example');
    assert.equal(await text('fee-flow-ledger-count'), '(2)');
    await type('fee-flow-volume', '');
    await evaluate("location.hash = '#range-lab'"); await evaluate("new Promise(resolve => setTimeout(resolve, 60))");
    await evaluate("location.hash = '#follow-fees'"); await evaluate("new Promise(resolve => setTimeout(resolve, 60))");
    assert.deepEqual([await text('fee-flow-ledger-count'), await value('width-a'), await value('fee-flow-volume')], ['(2)', '12', '1000000'], 'Coming back keeps the batches and widths, with the last amount that worked.');
    assert.equal(await text('width-notice'), '');
    await reload(); assert.deepEqual([await text('fee-flow-ledger-count'), await value('width-a')], ['(2)', '12']);
    console.log('PASS: leaving Follow the fees with an unfinished entry keeps its batches and widths');

    // 8. Beside its save and share buttons, a lab says whose setup is on screen. Nothing above the results has
    // to go away with the first change, so the slider under the reader's finger stays where it is.
    const LINKED = 'Setup opened from a link. Editing it updates your working setup.';
    const KEPT = 'Working setup kept in this browser. Copy a link to keep or share it.', KEPT_WIDTHS = 'Comparison kept in this browser. Share the link to reopen it elsewhere.';
    const LESSON = 'Lesson setup. Copy a link or save a named experiment to keep your changes.';
    const labs = [
      { page: '#range-lab', link: '#scenario=cl-range-v2&investment=5000&start=2000&future=2090&fees=0&lower=1900&upper=2100&fullfees=0&feeMode=cash&feeAPR=0&days=30&openCost=0&collectCost=0&closeCost=0',
        from: 'range-width', top: 'cl-link-status', foot: 'cl-storage', slider: 'cl-explorer', field: 'cl-future', kept: KEPT, lesson: LESSON },
      { page: '#lp-lab', link: '#scenario=cp50-v2&investment=5000&start=2000&future=2090&fees=0&feeMode=cash&feeAPR=0&days=30&openCost=0&collectCost=0&closeCost=0',
        from: 'lesson-3', top: 'scenario-link-status', foot: 'scenario-storage', slider: 'scenario-price-slider', field: 'scenario-future', kept: KEPT, lesson: LESSON },
      { page: '#compare-widths', link: '#width=cl-width-v1&capital=5000&start=2000&price=2090&a=8&b=24',
        from: 'fee-tiers', top: 'width-notice', foot: 'width-save-status', slider: 'width-price-slider', field: 'width-price', kept: KEPT_WIDTHS, lesson: 'Lesson setup. Copy a link to keep your changes.' },
    ];
    // How far the slider moves on the page at the first change. Scrolling to make up for a move does not count: not every browser does it.
    const firstChange = slider => evaluate(`(async () => { const slider = document.getElementById('${slider}'), frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      slider.scrollIntoView({ block: 'center', behavior: 'instant' }); await frame(); const at = () => slider.getBoundingClientRect().top + scrollY, top = at();
      slider.value = Number(slider.value) + (slider.max - slider.min) / 50; slider.dispatchEvent(new Event('input', { bubbles: true })); await frame(); return Math.round(at() - top); })()`);
    const shows = id => evaluate(`(e => e.textContent !== '' && e.checkVisibility({ visibilityProperty: true }))(document.getElementById('${id}'))`);
    for (const lab of labs) {
      const says = async () => [await text(lab.top), await text(lab.foot)];
      await clear('liquidity.html' + lab.page);
      assert.deepEqual(await says(), ['', ''], lab.page + ' has no setup to speak of on a first visit');
      await fill(lab.field, '2150');
      await navigate(base + 'liquidity.html?from=' + lab.from + lab.link);
      assert.deepEqual(await says(), ['', lab.lesson], lab.page + ' opened from a lesson');
      await navigate(base + 'liquidity.html' + lab.link);
      assert.deepEqual(await says(), ['', LINKED], lab.page + ' opened from someone’s link');
      await navigate(base); await follow('#home-experiment');
      assert.equal(await value(lab.field), '2150');
      assert.deepEqual(await says(), ['', lab.kept], lab.page + ' opened from Home');
      await reload(); assert.deepEqual(await says(), ['', lab.kept], lab.page + ' after a reload');
      const broken = lab.link.replace('start=2000', 'start=');
      await navigate(base + 'liquidity.html' + broken);
      assert.match(await text(lab.top), /missing.*Showing the default/); assert.equal(await text(lab.foot), '', lab.page + ' says nothing was opened by a link it cannot read');
      for (const width of [390, 1280]) {
        await call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: width < 700 });
        for (const link of [lab.link, broken]) {
          await navigate(base + 'liquidity.html' + link);
          assert.equal(await firstChange(lab.slider), 0, lab.page + ' keeps its slider in place at the first change, at ' + width + 'px: ' + link);
          assert.equal(await text(lab.foot), lab.kept, 'The changed setup is the reader’s.');
          assert.equal(await shows(lab.top), false, 'A message about the link goes with the first change.');
        }
      }
      await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    }
    console.log('PASS: both liquidity labs and the width comparison say whose setup a link opened, and the first change moves nothing under the slider');

    // 9. The yield lab says it too, in the same place.
    const yieldLink = '#yield=pendle-split-v1&ytPrice=0.03&days=60&firstApy=5&secondApy=15&switchDay=30&budget=1000';
    const saysYield = async () => [await shows('yield-notice') ? await text('yield-notice') : '', await text('split-storage')];
    const openYield = async address => { await navigate(base + 'yield.html' + address); return saysYield(); };
    await clear('yield.html');
    assert.deepEqual(await saysYield(), ['', ''], 'A first visit has no setup to speak of.');
    assert.deepEqual(await openYield('?from=home' + yieldLink), ['', ''], 'Home’s example is nobody’s link.');
    await fill('split-days', '200');
    assert.deepEqual(await saysYield(), ['', KEPT]); await reload(); assert.deepEqual(await saysYield(), ['', KEPT], 'Home’s example is the reader’s once it is changed.');
    assert.deepEqual(await openYield(''), ['', KEPT], 'A later visit opens with the last setup.');
    await navigate(base); await follow('#home-experiment');
    assert.equal(await value('split-days'), '200'); assert.deepEqual(await saysYield(), ['', KEPT], 'The yield lab opened from Home');
    const LESSON_YIELD = 'Lesson example. Explore in this tab, or copy a setup link to keep your changes.', MONTH = 'Example from the recorded sDAI month. Explore in this tab, or copy a setup link to keep your changes.';
    for (const [from, line] of [['lesson', LESSON_YIELD], ['case', MONTH]]) {
      assert.deepEqual(await openYield('?from=' + from + yieldLink), ['', line]);
      assert.equal(await firstChange('split-switch'), 0); assert.deepEqual(await saysYield(), ['', line], 'An example stays one.');
    }
    assert.deepEqual(await openYield(yieldLink), ['', LINKED]);
    assert.deepEqual(await openYield('#yield=bad'), ['This yield setup link could not be read. Showing your last saved setup.', KEPT]);
    for (const width of [390, 1280]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: width < 700 });
      for (const [address, slider] of [[yieldLink, 'split-switch'], [yieldLink + '&exitDay=30&exitApy=12', 'split-exit-day'], ['#yield=bad', 'split-switch']]) {
        await openYield(address);
        assert.equal(await firstChange(slider), 0, 'The yield lab keeps ' + slider + ' in place at the first change, at ' + width + 'px: ' + address);
        assert.deepEqual(await saysYield(), ['', KEPT]);
      }
      // A browser that refuses to save is told of beside the link that keeps the setup.
      await openYield(yieldLink);
      await evaluate("Storage.prototype.setItem = () => { throw new Error('Full'); }");
      assert.equal(await firstChange('split-switch'), 0);
      assert.deepEqual(await saysYield(), ['', 'This browser could not save your changes. Copy the setup link to keep them.']);
    }
    console.log('PASS: the yield lab says whose setup is on screen beside its share button, and the first change moves nothing under its sliders');

    // 10. The three lending labs. None of them speaks of a kept setup before there is one.
    const HOME = ' Home can resume these inputs. Save a named experiment to keep alternatives.', KEPT_LST = 'Working setup kept in this browser. Save a named experiment or copy its link to keep a variation.';
    for (const lab of [
      { page: '#experiment', foot: 'loan-storage', field: 'loan-future', edited: 'Working setup kept in this browser.' + HOME, kept: KEPT },
      { page: '#loops', foot: 'loop-storage', field: 'loop-future', edited: 'Working loop kept in this browser.' + HOME, kept: 'Working loop kept in this browser, separately from your single loan. Copy a link to keep or share it.' },
      { page: '#lst-loops', foot: 'lst-storage', field: 'lst-days', edited: KEPT_LST, kept: KEPT_LST },
    ]) {
      const says = async () => (await text(lab.foot)).trim();
      await clear('lending.html' + lab.page);
      assert.equal(await says(), '', lab.page + ' has no setup to speak of on a first visit');
      await fill(lab.field, '700'); assert.equal(await says(), lab.edited);
      const theirs = await evaluate("JSON.parse(localStorage.getItem('teren-experiment-location-v1')).hash");
      await fill(lab.field, '900');
      await navigate(base + 'lending.html' + lab.page); assert.deepEqual([await value(lab.field), await says()], ['900', lab.kept], lab.page + ' on a later visit');
      await navigate(base); await follow('#home-experiment');
      assert.deepEqual([await value(lab.field), await says()], ['900', lab.kept], lab.page + ' opened from Home');
      await reload(); assert.equal(await says(), lab.kept, lab.page + ' after a reload');
      await navigate(base + 'lending.html' + theirs); assert.deepEqual([await value(lab.field), await says()], ['700', LINKED], lab.page + ' opened from someone’s link');
      await navigate(base + 'lending.html?from=lesson' + theirs); assert.equal(await says(), LESSON, lab.page + ' opened from a lesson');
    }
    console.log('PASS: the lending labs say whose setup is on screen, and nothing before the reader has one');
  } finally {
    // A new page saves again: the last check blocks that on its own.
    await navigate(base);
    await evaluate(`${JSON.stringify(before)}.forEach(([key, item]) => item === null ? localStorage.removeItem(key) : localStorage.setItem(key, item)); sessionStorage.clear()`);
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  }
}
