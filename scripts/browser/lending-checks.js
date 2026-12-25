import { follow } from './follow.js';
import { lessonAddress } from '../../public/lib/lesson-pages.js';
import assert from 'node:assert/strict';

const settle = evaluate => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');

export async function checkLending({ evaluate, click, fill, text, navigate, base, call, nextEvent }) {
  const checkPriceShortcuts = async () => {
    assert.ok(await evaluate(`(() => {
      const price = document.getElementById('loan-future').closest('.scenario-field');
      const slider = document.getElementById('loan-slider').getBoundingClientRect();
      const presets = document.querySelector('.loan-presets');
      const box = presets.getBoundingClientRect();
      const time = document.getElementById('loan-accrual').getBoundingClientRect();
      return price.contains(presets) && box.top >= slider.bottom
        && box.bottom <= time.top
        && [...presets.querySelectorAll('button')].every(button => {
          const rect = button.getBoundingClientRect();
          return rect.height >= 44 && rect.left >= box.left && rect.right <= box.right
            && button.scrollWidth <= button.clientWidth;
        });
    })()`), 'Price shortcuts sit below their slider, separate from time, with readable touch targets.');
  };
  const checkPresetValidation = async () => {
    const selected = () => evaluate("Array.from(document.querySelectorAll('[data-loan-price][aria-pressed=true]')).map(button=>button.dataset.loanPrice)");
    await fill('loan-future', '2000');
    const saved = await evaluate("localStorage.getItem('teren-lending-draft-v1')");
    assert.deepEqual(await selected(), ['1']);
    for (const id of ['loan-future', 'loan-start']) {
      await fill(id, '');
      assert.deepEqual(await selected(), [], 'Incomplete prices cannot retain a selected price shortcut.');
      assert.equal(await evaluate("document.getElementById('loan-outcomes').hidden && document.getElementById('loan-share').disabled"), true);
      assert.equal(await evaluate("localStorage.getItem('teren-lending-draft-v1')"), saved, 'Invalid price edits preserve the last valid draft.');
      await fill(id, '2000');
      assert.deepEqual(await selected(), ['1']);
      assert.equal(await evaluate("document.getElementById('loan-outcomes').hidden"), false);
    }
    await fill('loan-days', '');
    await fill('loan-future', '1500');
    assert.deepEqual(await selected(), ['0.75'], 'A valid price shortcut still updates while an unrelated field is incomplete.');
    assert.equal(await evaluate("localStorage.getItem('teren-lending-draft-v1')"), saved);
    await fill('loan-future', '2000'); await fill('loan-days', '0');
  };
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await navigate(base + 'lending.html#experiment');
  assert.equal(await text('loan-health'), '1.60');
  assert.equal(await text('loan-net-assets'), '$10,000.00');
  await checkPriceShortcuts();
  await checkPresetValidation();
  await evaluate("document.querySelector('[data-loan-price=\"0.75\"]').click()");
  assert.equal(await evaluate("document.getElementById('loan-future').value"), '1500');
  assert.equal(await evaluate("document.getElementById('loan-days').value"), '0');
  await fill('loan-future', '1250');
  assert.equal(await text('loan-state'), 'At the liquidation boundary');
  await fill('loan-future', '1249.999');
  assert.equal(await text('loan-health'), '< 1.00');
  assert.equal(await text('loan-state'), 'Eligible for liquidation');
  await fill('loan-future', '1500'); await fill('loan-budget', '1000');
  assert.equal(await text('loan-response-repay'), '1.50');
  assert.equal(await text('loan-response-add'), '1.36');
  await fill('loan-borrow', '9000');
  assert.match(await text('loan-borrow-error'), /starting borrowing limit/);
  assert.equal(await evaluate("document.getElementById('loan-outcomes').hidden"), true);
  assert.equal(await text('loan-quick-health'), 'Check loan inputs');
  await click('loan-fix-input'); await settle(evaluate);
  assert.equal(await evaluate('document.activeElement.id'), 'loan-borrow');
  await fill('loan-borrow', '5000');
  await fill('loan-budget', '');
  assert.equal(await evaluate("document.getElementById('loan-budget').getBoundingClientRect().height>0"), true, 'An invalid response budget stays editable.');
  assert.equal(await evaluate("document.getElementById('loan-response-results').hidden"), true);
  assert.equal(await evaluate("document.getElementById('loan-outcomes').hidden"), false, 'An incomplete response must not hide the current loan.');
  assert.equal(await text('loan-health'), '1.20');
  assert.equal(await text('loan-net-assets'), '$7,500.00');
  assert.equal(await evaluate("document.getElementById('loan-share').disabled"), true);
  await fill('loan-budget', '6000');
  assert.equal(await text('loan-response-repay'), 'No debt');
  assert.equal(await text('loan-response-repay-holds'), '5 ETH · $0.00 debt');
  await fill('loan-start', '1000');
  assert.match(await text('loan-start-limit'), /^\$3,750.00/);
  await fill('loan-start', '2000');
  await fill('loan-interestMode', 'simple');
  await fill('loan-days', '365');
  assert.equal(await text('loan-debt-value'), '$5,250.00');
  await click('loan-collateralEnabled');
  assert.match(await text('loan-borrow-error'), /Enable collateral/);
  await fill('loan-borrow', '0');
  assert.equal(await text('loan-health'), 'No debt');
  assert.match(await text('loan-start-limit'), /^\$0.00/);
  await click('loan-reset');
  await fill('loan-future', '1500'); await fill('loan-days', '30');
  await evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new Error('Clipboard unavailable')}}})");
  await click('loan-share');
  const shared = await evaluate("document.getElementById('loan-share-url').value");
  assert.match(shared, /loan=collateral-loan-v2/);
  assert.equal(await evaluate('document.activeElement.id'), 'loan-share-url');
  await evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>new Promise((resolve,reject)=>{window.rejectLoanCopy=reject})}})");
  await click('loan-share');
  await fill('loan-days', '31');
  await evaluate("window.rejectLoanCopy(new Error('Delayed clipboard failure'))");
  await settle(evaluate);
  assert.equal(await evaluate("document.getElementById('loan-share-url').hidden"), true, 'A stale clipboard result must not restore an old link or steal focus.');
  await navigate(shared);
  assert.equal(await evaluate("document.getElementById('loan-days').value"), '30');
  await navigate(base + 'lending.html#loan=unsupported');
  assert.equal(await evaluate("document.getElementById('loan-route-note').hidden"), false);
  assert.equal(await evaluate("document.getElementById('loan-days').value"), '31', 'An unsupported link falls back to the last edit.');
  assert.equal(await evaluate("document.getElementById('loan-future').value"), '1500');
  // The price slider reaches past the start. At a very high or low start it must not ask the model for a price it refuses:
  // that left the last results under the new inputs, and a link with such a start did not open.
  const draft = await evaluate("localStorage.getItem('teren-lending-draft-v1')");
  for (const [start, borrow, debt, health, reach] of [['6000000', '4000', '$4,000.00', '2.00', ['2000', '10000000']], ['0.03', '0.01', '$0.01', '≥ 1,000', ['0.01', '2000']]]) {
    await click('loan-reset');
    await fill('loan-start', start); await fill('loan-borrow', borrow);
    const shows = async () => [await text('loan-debt-value'), await text('loan-health'), await evaluate("['min', 'max'].map(end => document.getElementById('loan-slider')[end])")];
    assert.deepEqual(await shows(), [debt, health, reach], 'ETH at $' + start);
    await click('loan-share');
    const link = await evaluate("document.getElementById('loan-share-url').value");
    assert.ok(link.includes('start=' + start), link);
    await navigate(base); await navigate(link);
    assert.deepEqual(await shows(), [debt, health, reach], 'A link with ETH at $' + start + ' opens');
  }
  await evaluate(`localStorage.setItem('teren-lending-draft-v1', ${JSON.stringify(draft)})`);
  await navigate(base + 'lending.html#loan=unsupported');
  assert.equal(await evaluate("document.getElementById('loan-future').value"), '1500');
  console.log('PASS: lending balances, exact boundaries, interest, response budgets, validation, share links and draft restoration');

  const choose = (name, value) => evaluate(`document.querySelector('input[name="lend-${name}"][value="${value}"]').click()`);
  const cases = [
    ['supply', 'same', 'sold', 'keep', '5.1 ETH after a year'],
    ['borrow', 'more', 'solvent', 'liquidatable', 'assets minus debt stays at $10,000'],
    ['conditions', 'same', 'debt-exists', 'backing-faster', 'from 5,000 to 5,500 USDC'],
    ['respond', 'same', 'repaid', 'added-eth', 'takes it to 1.36'],
  ];
  const oldLiquidity = await evaluate("localStorage.getItem('degenerator-learning-liquidity-v1')");
  for (const [index, [id, prediction, wrong, application, outcome]] of cases.entries()) {
    await navigate(base + lessonAddress('lending.html#lesson=' + id));
    assert.equal(await evaluate("document.querySelectorAll('input[data-number]').length"), 0, 'The lab and its fields are on their own page.');
    await choose('prediction', prediction); await click('lend-reveal');
    assert.match(await text('lend-prediction-feedback'), /^The result differs from your prediction\./);
    // The outcome is told once, in words, above the question. No hidden figures repeat it.
    assert.ok((await text('lend-prediction-feedback')).includes(outcome), id + ': ' + await text('lend-prediction-feedback'));
    assert.equal(await evaluate("document.getElementById('lend-metrics')"), null);
    // One question follows the figure. Its own feedback says what to review;
    // the box under it appears only to mark the lesson done.
    assert.deepEqual(await evaluate("[document.querySelectorAll('#lend-form fieldset').length, document.querySelectorAll('input[name=lend-application]').length, document.getElementById('lend-check').textContent]"), [1, 3, 'Check answer →']);
    await click('lend-check');
    assert.equal(await evaluate("document.getElementById('lend-application-choices-feedback').dataset.state"), 'unanswered');
    assert.equal(await evaluate("document.getElementById('lend-feedback').hidden"), true);
    await choose('application', wrong); await click('lend-check');
    assert.equal(await evaluate("document.getElementById('lend-application-choices-feedback').dataset.state"), 'different');
    assert.deepEqual(await evaluate("[document.getElementById('lend-feedback').hidden, document.getElementById('lend-continue').hidden]"), [true, true]);
    assert.equal(await text('lend-progress'), index + ' of 4 done');
    await choose('application', application); await click('lend-check');
    assert.equal(await text('lend-feedback-title'), 'Lesson ' + (index + 1) + ' done.');
    assert.equal(await text('lend-progress'), (index + 1) + ' of 4 done');
    assert.equal(await evaluate('document.activeElement.id'), 'lend-application-choices-feedback');
    assert.match(await text('lend-application-choices-feedback'), /^That’s right\./);
    assert.deepEqual(await evaluate("['lend-hint', 'lend-check'].map(id => document.getElementById(id).checkVisibility())"), [false, false], 'A finished lesson offers no hint and no second check.');
    assert.match(await evaluate("document.getElementById('lend-explore').href"), /loan=collateral-loan-v1/);
    assert.equal(await evaluate("document.getElementById('lend-explore').target"), '_blank');
  }
  await navigate(base + 'repay-or-add-collateral');
  assert.equal(await text('lend-progress'), '4 of 4 done');
  assert.equal(await evaluate("document.getElementById('lend-continue').hidden"), false);
  await follow(evaluate, "document.getElementById('lending-nav-experiment').click()");
  assert.equal(await evaluate("document.getElementById('loan-future').value"), '1500');
  assert.equal(await evaluate("document.getElementById('loan-days').value"), '31', 'Returning from Learn keeps the edited loan even after viewing the 30-day link.');
  assert.equal(await evaluate("localStorage.getItem('degenerator-learning-liquidity-v1')"), oldLiquidity);
  await follow(evaluate, "document.getElementById('lending-nav-learn').click()");
  assert.equal(await text('lend-number'), 'LESSON 4 OF 4', 'Learn resumes the lesson that was open.');
  await navigate(base + 'lending-learn.html');
  assert.equal(await text('lend-number'), 'LESSON 4 OF 4', 'The current lesson also survives a reload.');
  assert.equal(await evaluate("document.querySelector('.topic-current').tagName"), 'SPAN', 'The selected topic cannot silently change mode.');
  await navigate(base + 'health-factor');
  await follow(evaluate, "document.querySelector('.topic-nav a[href=\"learn.html\"]').click()");
  const lastLiquidity = await evaluate("JSON.parse(localStorage.getItem('degenerator-learning-liquidity-v1'))?.lastLesson ?? 'swap-impact'");
  assert.equal(await evaluate('location.pathname'), '/' + lessonAddress('learn.html#lesson=' + lastLiquidity), 'Learn opens the last liquidity lesson.');
  await follow(evaluate, "document.querySelector('.topic-nav a[href=\"lending-learn.html\"]').click()");
  assert.equal(await text('lend-number'), 'LESSON 3 OF 4', 'Switching learning topics preserves the lending lesson.');
  await navigate(base + 'liquidity.html#range-lab'); await fill('cl-future', '2350');
  let loaded = nextEvent('Page.loadEventFired');
  await evaluate("document.querySelector('.topic-nav a[href^=\"lending.html\"]').click()");
  await loaded;
  loaded = nextEvent('Page.loadEventFired');
  await click('topic-liquidity');
  await loaded;
  assert.equal(await evaluate("document.getElementById('cl-future').value"), '2350');
  console.log('PASS: four conceptual lending lessons, ungraded predictions, completion, exact handoffs and topic draft isolation');

  for (const [width, height] of [[390, 844], [320, 740]]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
    await navigate(base + 'lending.html#experiment');
    assert.equal(await evaluate("document.getElementById('loan-setup').open"), false);
    await click('loan-reset');
    await checkPriceShortcuts();
    await checkPresetValidation();
    assert.ok(await evaluate("document.getElementById('loan-future').getBoundingClientRect().bottom < innerHeight"), 'The first editable condition fits on the initial mobile screen.');
    await fill('loan-future', '1200');
    assert.equal(await text('loan-state'), 'Eligible for liquidation');
    await fill('loan-budget', ''); await fill('loan-budget', '1000');
    await click('loan-edit-rates'); await settle(evaluate);
    assert.equal(await evaluate('document.activeElement.id'), 'loan-supplyAPR');
    assert.equal(await evaluate("document.getElementById('loan-setup').open && document.getElementById('loan-assumptions').open"), true);
    await fill('loan-borrowAPR', '10');
    assert.match(await text('loan-rates'), /10% borrow/);
    await fill('loan-threshold', '70');
    await evaluate("document.getElementById('loan-assumptions').open=false;document.getElementById('loan-setup').open=false");
    await click('loan-show-result'); await settle(evaluate);
    assert.equal(await evaluate('document.activeElement.id'), 'loan-threshold');
    assert.equal(await evaluate("document.getElementById('loan-setup').open && document.getElementById('loan-assumptions').open"), true);
    assert.ok(await evaluate("document.activeElement.getBoundingClientRect().top >= document.getElementById('loan-quick-result').getBoundingClientRect().bottom"), 'Error recovery keeps the field below sticky feedback.');
    await fill('loan-threshold', '80');
    await fill('loan-collateral', '6');
    await click('loan-show-result'); await settle(evaluate);
    assert.equal(await evaluate('document.activeElement.id'), 'loan-risk');
    assert.ok(await evaluate("document.getElementById('loan-risk').getBoundingClientRect().top >= document.querySelector('.topbar').getBoundingClientRect().bottom && !document.getElementById('loan-quick-result').checkVisibility({ visibilityProperty: true })"), 'The full result opens below the header, and the short one leaves with it in view.');
    assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth'), false);
    await navigate(base + 'repay-or-add-collateral');
    assert.equal(await evaluate("document.getElementById('lend-course').open"), false);
    await click('lend-retry'); await choose('prediction', 'same'); await click('lend-reveal');
    await choose('application', 'added-eth'); await click('lend-check'); await settle(evaluate);
    assert.equal(await evaluate('document.activeElement.id'), 'lend-application-choices-feedback');
    // A right answer stays with its explanation: the reader sees why before the done box below it.
    assert.ok(await evaluate("(() => { const verdict = document.getElementById('lend-application-choices-feedback-title').getBoundingClientRect(), header = document.querySelector('.topbar').getBoundingClientRect().bottom; return verdict.top >= header && verdict.bottom <= innerHeight; })()"), 'The verdict on a right answer is on screen on mobile.');
    assert.equal(await evaluate("document.getElementById('lend-feedback').compareDocumentPosition(document.getElementById('lend-answer-evidence')) & Node.DOCUMENT_POSITION_PRECEDING") > 0, true, 'The done box follows the answer and its lab link.');
    assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth'), false);
    await evaluate("document.querySelector('#lend-course > summary').click()");
    assert.equal(await evaluate("document.getElementById('lend-course').open"), true);
    await follow(evaluate, "document.getElementById('lending-nav-experiment').click()");
    assert.equal(await evaluate("document.getElementById('loan-collateral').value"), '6');
  }
  console.log('PASS: lending editing feedback, rate and error shortcuts, lesson resumption, current-topic identity and preserved inputs at 390px/320px');
}
