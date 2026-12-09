import assert from 'node:assert/strict';

// The card after each lending figure, and the button under the figure that leads to it.
// title: the card's first line. lines: whether the takeaway and the explanation show.
const LESSONS = [
  { route: 'lesson=supply', title: /one year with collateral off/, lines: [true, false], caution: /^Even without debt/ },
  { route: 'lesson=borrow', title: /borrowing 5,000 USDC/, lines: [false, true], caution: /^Keeping the borrowed USDC/ },
  { route: 'lesson=conditions', title: /one year at \$2,000\.00 per ETH/, lines: [false, false], caution: /^This example uses simple interest\. On a protocol like Aave, debt compounds/ },
  { route: 'lesson=respond', title: /\$1,000\.00 per choice/, lines: [false, true], caution: /^If the loan is already eligible for liquidation/ },
  { route: 'loop-lesson=build', title: /borrowing, buying and supplying/, lines: [true, false], caution: /^The USDC was spent on ETH/ },
  { route: 'loop-lesson=stress', title: /ETH at \$1,500\.00/, lines: [false, false], caution: /^Borrow interest can push the loan/ },
  { route: 'loop-lesson=unwind', title: /the first repayment/, lines: [false, false], caution: /^Going in and coming out both cost swaps/ },
  { route: 'lst-lesson=discount', title: /the 10% market discount/, lines: [true, false], caution: /^Unwrapping wstETH gives you stETH/ },
];
const KEYS = ['teren-lending-learning-v1', 'teren-loop-learning-v1', 'teren-lst-learning-v1'];

export async function checkLendingCards({ evaluate, click, text, navigate, reload, base, call }) {
  const settle = () => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
  const onScreen = id => evaluate(`(r => r.top >= 0 && r.bottom <= innerHeight)(document.getElementById('${id}').getBoundingClientRect())`);
  const figure = () => evaluate("document.getElementById('lend-money-flow').textContent.replace(/\\s+/g, ' ')");
  await navigate(base + 'lending.html#learn');
  // Everything this check writes is put back, so the checks after it start from what they always did.
  const before = JSON.parse(await evaluate('JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)])'));
  for (const [width, height] of [[390, 844], [1440, 1000]]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 700 });
    for (const lesson of LESSONS) {
      await evaluate(`${JSON.stringify(KEYS)}.forEach(key => localStorage.removeItem(key))`);
      await navigate(base + 'lending.html'); await navigate(base + 'lending.html#' + lesson.route); await settle();
      const label = lesson.route + ' at ' + width;
      // Fresh: nothing has shown, and the button under the figure offers to show it.
      assert.deepEqual(await evaluate("[document.getElementById('lend-observe').hidden, document.getElementById('lend-assessment').hidden]"), [true, true], label);
      assert.equal(await text('lend-reveal'), 'See what happens ↑', label);
      const start = await figure();
      await click('lend-reveal'); await settle();
      // It took the prediction's own path: the outcome is on the screen and the figure has moved to the question's result.
      assert.equal(await evaluate('document.activeElement.id'), 'lend-prediction-feedback', label);
      assert.equal(await onScreen('lend-prediction-feedback'), true, 'The outcome is on the screen: ' + label);
      assert.match(await text('lend-prediction-feedback'), /^What happens /, label);
      assert.notEqual(await figure(), start, 'The figure shows the question’s result: ' + label);
      assert.equal(await evaluate("document.querySelector('#lend-money-flow .scene-prediction-show').textContent"), 'Show the outcome again ↓', label);
      assert.deepEqual(await evaluate("[document.getElementById('lend-observe').hidden, document.getElementById('lend-assessment').hidden]"), [false, false], label);
      assert.equal(await text('lend-reveal'), 'Continue ↓', label);
      // The card starts at its title and keeps a line only where the page had not said it yet.
      assert.deepEqual(await evaluate("[document.getElementById('lend-observe').firstElementChild.id, document.querySelector('#lend-observe .eyebrow')]"), ['lend-observe-title', null], label);
      assert.match(await text('lend-observe-title'), lesson.title, label);
      assert.deepEqual(await evaluate("['lend-takeaway', 'lend-explanation'].map(id => document.getElementById(id).checkVisibility() && document.getElementById(id).textContent.length > 20)"), lesson.lines, label);
      assert.match(await text('lend-pitfall'), lesson.caution, label);
      assert.equal(await evaluate("['lend-explore', 'lend-explore-note', 'lend-deeper'].every(id => document.getElementById(id).checkVisibility())"), true, label);
      // The card's height is left unpinned: it follows the fonts a machine has. The unit tests pin its lines.
      // Now it leads on to the card and leaves the figure as it is.
      const shown = await figure();
      await click('lend-reveal'); await settle();
      assert.equal(await evaluate('document.activeElement.id'), 'lend-observe-title', label);
      assert.equal(await evaluate("(r => r.top >= 0 && r.top < innerHeight / 2)(document.getElementById('lend-observe-title').getBoundingClientRect())"), true, label);
      assert.equal(await figure(), shown, label);
      // A lesson reopened after its outcome has shown is past the first state. Starting again goes back to it.
      await reload(); await settle();
      assert.equal(await text('lend-reveal'), 'Continue ↓', label);
      await click('lend-retry'); await settle();
      assert.equal(await text('lend-reveal'), 'See what happens ↑', label);
      assert.equal(await evaluate("document.getElementById('lend-observe').hidden"), true, label);
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true, label);
    }
  }
  await evaluate(`(([local, session]) => { for (const [store, entries] of [[localStorage, local], [sessionStorage, session]]) { store.clear(); for (const [key, value] of entries) store.setItem(key, value); } })(${JSON.stringify(before)})`);
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  console.log('PASS: in all eight lending lessons at 390 and 1440px the button under a fresh figure shows the outcome and the question’s result, then leads on to a card that starts at its title and repeats nothing');
}
