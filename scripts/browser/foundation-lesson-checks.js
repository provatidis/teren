import { dragRangeToMax } from './touch-range.js';
import assert from 'node:assert/strict';

const progressKey = 'degenerator-learning-liquidity-v1';
const settle = evaluate => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');

export async function checkFoundationLessons({ evaluate, click, fill, text, navigate, reload, base, call }) {
  const choose = (group, value) => evaluate(`document.querySelector('input[name="${group}"][value="${value}"]').click()`);
  const saved = () => evaluate(`localStorage.getItem('${progressKey}')`);
  const stage = () => evaluate("document.querySelector('.scene-player').dataset.stage");
  const key = async (id, key) => {
    await evaluate(`document.getElementById('${id}').focus()`);
    const input = key === 'Enter' ? { key, code: key, windowsVirtualKeyCode: 13, text: '\r', unmodifiedText: '\r' } : { key, code: key };
    await call('Input.dispatchKeyEvent', { type: 'keyDown', ...input });
    await call('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key });
  };
  const reset = async () => {
    await click('learn-variation');
    for (let i = 0; i < 3 && !(await text('learn-variation-label')).includes('1 of 3'); i++) await click('learn-variation');
  };
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  const sandbox = await evaluate("localStorage.getItem('defi-sandbox-v1')");
  const shown = selector => evaluate(`document.querySelector(${JSON.stringify(selector)})?.checkVisibility() ?? false`);

  // Lesson 1: the pool comes first, and its question reveals the swap in place.
  await navigate(base + 'learn.html#lesson=swap-impact');
  await reset();
  assert.equal(await stage(), '0');
  assert.equal(await evaluate("document.getElementById('learn-essential').hasAttribute('data-pool-first')"), true);
  assert.equal(await evaluate("Boolean(document.querySelector('.foundation-pool').compareDocumentPosition(document.querySelector('.scene-prediction')) & Node.DOCUMENT_POSITION_FOLLOWING)"), true, 'The pool comes before its question.');
  assert.equal(await evaluate("document.querySelector('.scene-prediction-question').textContent"), await text('learn-prediction-question'));
  assert.equal(await shown('.scene-prediction input'), true);
  assert.deepEqual(await evaluate("['#learn-run', '#learn-setup', '#foundation-amount', '#foundation-invite', '#foundation-replay', '#foundation-average', '#foundation-comparison'].filter(id => document.querySelector(id)?.checkVisibility())"), [],
    'Before the swap is shown there is one thing to do: answer or skip the question.');
  assert.equal(await evaluate("document.querySelectorAll('#learn-controls input[type=range]').length"), 0, 'The scene is the only amount editor.');
  assert.equal(await text('foundation-pool-price'), 'Starting pool price: $2,000.00 per ETH');
  await key('learn-reveal', 'Enter');
  assert.equal(await stage(), '1');
  assert.equal(await evaluate("document.getElementById('learn-prediction-feedback').dataset.state"), 'skipped');
  assert.equal(await text('foundation-pool-eth'), '110.00 ETH');
  assert.equal(await text('foundation-pool-usdc'), '181,867.78 USDC');
  assert.equal(await text('foundation-average'), 'Average price you receive: $1,813.22 per ETH');
  assert.equal(await text('foundation-pool-price'), 'Pool price after the swap: $1,653.34 per ETH');
  assert.equal(await text('foundation-execution-2'), '1,813.22');
  assert.match(await text('learn-prediction-feedback'), /10 ETH swap: Less\. The pool pays 18,132\.22 USDC, not 20,000: an average price of \$1,813\.22 per ETH\.$/);
  assert.doesNotMatch(await text('learn-prediction-feedback'), /\blos[est]/i, 'The difference is in the quote; it is not called a loss.');
  assert.deepEqual(await evaluate("[document.querySelector('.scene-prediction').dataset.folded, document.querySelector('.scene-prediction-recap span').textContent, document.querySelector('.scene-prediction-recap button').textContent]"),
    ['true', 'Your prediction for the 10 ETH swap', 'Change']);
  assert.equal(await shown('.scene-prediction input'), false, 'The answered question folds into one line.');
  assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('.scene-player button, .scene-player summary, .scene-step-label')).filter(element => element.checkVisibility()).map(element => element.textContent)"), ['Replay the swap ↻'],
    'A two-state scene keeps one replay control.');
  assert.equal(await text('foundation-invite'), 'Now sell more. What happens to the average price you receive?');
  assert.deepEqual(await evaluate("['learn-prediction-feedback', 'foundation-why', 'learn-pitfall'].map(id => document.getElementById(id).closest('#learn-scene') !== null && document.getElementById(id).checkVisibility())"), [true, true, true],
    'The verdict, one explanation and the pitfall sit with the pool and its comparison.');
  assert.deepEqual(await evaluate("['#learn-explanation', '#learn-results > .eyebrow', '#learn-assessment > .eyebrow'].filter(id => document.querySelector(id).checkVisibility())"), []);
  assert.deepEqual([await text('learn-results-title'), await text('learn-check-title')], ['Look closer', 'What does this tell you?']);
  assert.equal(await evaluate("document.querySelector('.scene-prediction-invite').textContent"), 'What do you expect?');
  // One question to take into the lab, and a link that names the lab it opens.
  assert.deepEqual([await text('learn-explore-question'), await text('learn-explore')], ['How big is my trade against the pool?', 'Open the swap sandbox ↗']);
  const initial = await saved();
  await key('foundation-amount', 'End');
  assert.equal(await text('foundation-execution-2'), '1,330.66');
  assert.equal(await text('foundation-average'), 'Average price you receive: $1,330.66 per ETH', 'The average beside the pool follows the selected trade.');
  assert.match(await text('learn-prediction-feedback'), /^What happens\s*10 ETH swap:/, 'The verdict stays with the question’s own swap.');
  await key('foundation-amount', 'Home');
  assert.equal(await text('foundation-execution-2'), await text('foundation-execution-1'));
  const swapFrame = await evaluate("document.querySelector('.foundation-pool').textContent");
  await click('foundation-replay'); await click('foundation-replay');
  assert.equal(await evaluate("document.querySelector('.foundation-pool').textContent"), swapFrame);
  assert.equal(await saved(), initial, 'Playing and exploring must not alter saved answers or the assessed setup.');
  await evaluate("document.querySelector('.scene-prediction-recap button').click()");
  assert.equal(await shown('.scene-prediction input'), true, 'Change opens the choices again.');
  assert.equal(await evaluate("document.activeElement.name"), 'learn-prediction');
  // Arrow keys select each answer as they move. The answers stay open while a
  // keyboard user moves through them, and the verdict follows. Enter folds them.
  const before = await evaluate("document.querySelector('input[name=learn-prediction]:checked')?.value || ''");
  const press = async (key, code, windowsVirtualKeyCode, text) => {
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode, ...(text ? { text, unmodifiedText: text } : {}) });
    await call('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode });
  };
  const visited = new Set();
  for (let i = 0; i < 2; i++) {
    await press('ArrowDown', 'ArrowDown', 40);
    const [folded, name, checked, value, verdict] = await evaluate("[document.querySelector('.scene-prediction').dataset.folded, document.activeElement.name, document.activeElement.checked, document.activeElement.value, document.getElementById('learn-prediction-feedback').textContent]");
    assert.deepEqual([folded, name, checked], ['false', 'learn-prediction', true], 'An arrow key moves to the next answer and leaves the answers open.');
    assert.equal(verdict.startsWith('Your prediction matches'), value === 'less', 'The verdict follows the answer.');
    visited.add(value);
  }
  assert.equal(visited.size, 2, 'Two arrow presses reach two different answers.');
  await press('Enter', 'Enter', 13, '\r');
  assert.deepEqual(await evaluate("[document.querySelector('.scene-prediction').dataset.folded, document.activeElement.id]"), ['true', 'learn-prediction-feedback'], 'Enter confirms the answer and folds the choices.');
  // Put back the answer the rest of this check expects, and open the choices again.
  if (before) await choose('learn-prediction', before);
  await evaluate("document.querySelector('.scene-prediction-recap button').click()");
  await click('learn-reveal');
  assert.equal(await evaluate("document.getElementById('foundation-amount').value"), '10');
  assert.equal(await stage(), '1', 'Showing the question outcome again restores its amount.');
  // One question follows the figure: its case, the question, a hint and one button.
  assert.match(await text('learn-application-context'), /ten times as much of each token\. You sell 10 ETH into each\.$/);
  assert.equal(await text('learn-application-question'), 'Which pool gives you more USDC, and why?');
  assert.deepEqual(await evaluate("[document.querySelectorAll('#learn-assessment-form fieldset').length, document.getElementById('learn-check').textContent, document.getElementById('learn-hint-text').textContent]"),
    [1, 'Check answer →', 'Compare the swap with how much each pool holds.']);
  assert.deepEqual(await evaluate("['learn-reasons', 'learn-reason-question', 'learn-application-label', 'learn-application-evidence'].filter(id => document.getElementById(id))"), [], 'The second question and its labels are gone.');
  await choose('learn-application', 'shallow'); await click('learn-check');
  // The feedback under the answer is the whole reply to a wrong answer, and it takes focus.
  assert.equal(await evaluate("document.getElementById('learn-feedback').hidden"), true, 'A wrong answer is answered under the answer, with no second box.');
  assert.equal(await evaluate('document.activeElement.id'), 'learn-applications-feedback');
  assert.match(await text('learn-applications-feedback'), /works against you[\s\S]*This pool quotes 18,132\.22 USDC; the deeper pool would quote 19,743\.16 USDC\./);
  await choose('learn-application', 'deeper'); await click('learn-check');
  // The answer's own feedback says it is right; the box under it says where the lesson stands.
  assert.equal(await text('learn-feedback-title'), 'Lesson 1 done.');
  assert.match(await text('learn-applications-feedback'), /^That’s right\.[\s\S]*10% of this pool’s ETH and 1% of the deeper pool’s[\s\S]*19,743\.16 USDC/);
  assert.equal(await evaluate('document.activeElement.id'), 'learn-applications-feedback', 'A right answer stays with its explanation; the done box follows.');
  assert.deepEqual(await evaluate("['learn-hint', 'learn-check'].map(id => document.getElementById(id).checkVisibility())"), [false, false], 'A finished lesson offers no hint and no second check.');
  {
    const checked = await saved();
    const link = await evaluate("document.getElementById('learn-explore').href");
    // The sandbox link stays its own address; the lesson is named beside it, not inside it.
    assert.equal(link, base + 'liquidity.html?from=lesson-1#swap-sandbox', 'Foundations retain their independent sandbox handoff.');
    const asked = await text('learn-application-context');
    await fill('foundation-amount', '1');
    assert.equal(await text('learn-application-context'), asked, 'The question keeps its own trade while the scene explores a different one.');
    assert.equal(await saved(), checked);
    await reload();
    assert.equal(await text('learn-feedback-title'), 'Lesson 1 done.');
    assert.equal(await evaluate("document.getElementById('foundation-amount').value"), '10');
    assert.equal(await evaluate("document.querySelector('.scene-prediction').dataset.folded"), 'true', 'A returning learner sees the folded question.');
    await choose('learn-prediction', 'less');
    assert.match(await text('learn-prediction-feedback'), /^Your prediction matches\./);
    assert.equal(await evaluate("document.querySelector('.scene-prediction').dataset.folded"), 'true');
    assert.equal(await evaluate("document.querySelector('.scene-prediction-recap button').textContent"), 'Change');
    assert.equal(await evaluate("document.querySelector('input[name=learn-application]:checked').value"), 'deeper');
    assert.equal(await text('learn-feedback-title'), 'Lesson 1 done.', 'Revising an expectation does not erase the answered question.');
  }
  for (const [variant, amount, worth, quote, deeper] of [[1, 5, '7,500', '6,799.58', '7,403.69'], [2, 20, '60,000', '54,396.65', '59,229.48']]) {
    await click('learn-variation');
    assert.match(await text('learn-variation-label'), new RegExp('Variation ' + (variant + 1)));
    assert.equal(await evaluate("document.getElementById('learn-results').hidden"), true);
    assert.equal(await stage(), '0');
    assert.equal(await shown('#foundation-amount'), false);
    await choose('learn-prediction', 'more'); await click('learn-reveal');
    assert.equal(await evaluate("document.querySelector('input[name=learn-application]:checked')"), null, 'Changing the actual question still starts a fresh answer.');
    assert.match(await text('learn-prediction-feedback'), new RegExp(amount + ' ETH swap: Less\\. The pool pays ' + quote.replace('.', '\\.') + ' USDC, not ' + worth + ': an average price of '));
    // A prediction that differs is answered with what it would need to be true.
    assert.match(await text('learn-prediction-feedback'), new RegExp('“More than ' + worth + ' USDC” would be true at an average above \\$[\\d,]+\\.00 per ETH, fee included\\.$'));
    assert.doesNotMatch(await text('learn-prediction-feedback'), /You expected/);
    assert.match(await text('learn-application-context'), new RegExp('You sell ' + amount + ' ETH into each'));
    await choose('learn-application', 'equal'); await click('learn-check');
    assert.ok((await text('learn-applications-feedback')).includes('it would quote ' + deeper + ' USDC, against ' + quote + ' USDC here'));
  }

  // Lesson 2 follows the same pattern, with one more step: a later trade beside the pool.
  await navigate(base + 'learn.html#lesson=pool-share');
  await reset();
  assert.equal(await stage(), '0');
  assert.equal(await evaluate("document.getElementById('learn-essential').hasAttribute('data-pool-first')"), true);
  assert.equal(await evaluate("Boolean(document.querySelector('.foundation-pool').compareDocumentPosition(document.querySelector('.scene-prediction')) & Node.DOCUMENT_POSITION_FOLLOWING)"), true, 'The pool comes before its question.');
  assert.equal(await evaluate("document.querySelector('.scene-prediction-question').textContent"), 'The pool holds 100 ETH. You add 5 ETH, with USDC to match. What share of the pool will you own?');
  assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('#learn-predictions label'), label => label.textContent.trim())"),
    ['Less than 5%', 'Exactly 5%', 'More than 5%'], 'The prediction is asked in the setup’s own numbers, and no answer shows its working.');
  assert.deepEqual(await evaluate("['#learn-run', '#learn-setup', '#foundation-amount', '#foundation-invite', '#foundation-replay', '#foundation-later', '#foundation-claim', '#foundation-ownership'].filter(id => document.querySelector(id)?.checkVisibility())"), [],
    'Before the deposit is shown there is one thing to do: answer or skip the question.');
  assert.equal(await text('foundation-pool-share'), 'Your share: 0% · before deposit');
  await key('learn-reveal', 'Enter');
  assert.equal(await stage(), '1');
  assert.equal(await evaluate("document.getElementById('learn-prediction-feedback').dataset.state"), 'skipped');
  assert.equal(await text('foundation-pool-eth'), '105.00 ETH');
  assert.equal(await text('foundation-pool-price'), 'Pool price: $2,000.00 per ETH');
  assert.equal(await text('foundation-pool-share'), 'Your share: 4.76% · striped');
  assert.equal(await text('foundation-claim'), 'Your claim: 5 ETH + 10,000 USDC');
  assert.match(await text('learn-prediction-feedback'), /5 ETH deposit: Less than 5%\. The pool holds 105 ETH after your deposit, and 5 of them came from you\. You own 4\.76% of the pool/);
  assert.deepEqual(await evaluate("[document.querySelector('.scene-prediction').dataset.folded, document.querySelector('.scene-prediction-recap span').textContent]"), ['true', 'Your prediction for the 5 ETH deposit']);
  assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('.scene-player button, .scene-player summary, .scene-step-label')).filter(element => element.checkVisibility()).map(element => element.textContent)"), ['Replay the deposit ↻']);
  assert.deepEqual([await text('foundation-later-copy'), await text('foundation-later-show')], ['Next, another trader sells 10 ETH to this pool. Watch your share and your claim.', 'Show the trade →']);
  assert.equal(await text('foundation-invite'), 'Now try a bigger deposit. How much of the pool do you own?');
  assert.deepEqual([await text('foundation-share-before'), await text('foundation-share')], ['5.00%', '4.76%']);
  assert.deepEqual(await evaluate("['learn-prediction-feedback', 'foundation-why', 'learn-pitfall'].map(id => document.getElementById(id).closest('#learn-scene') !== null && document.getElementById(id).checkVisibility())"), [true, true, true]);
  {
    const initial = await saved();
    const share = await text('foundation-pool-share');
    await click('foundation-later-show');
    assert.equal(await stage(), '2');
    assert.equal(await text('foundation-pool-eth'), '115.00 ETH');
    assert.equal(await text('foundation-pool-usdc'), '191,789.16 USDC');
    assert.equal(await text('foundation-pool-share'), share, 'A trade leaves the share unchanged.');
    assert.equal(await text('foundation-claim'), 'Your claim: 5.4762 ETH + 9,132.82 USDC');
    assert.match(await text('foundation-flow'), /Another trader/);
    assert.deepEqual([await text('foundation-later-copy'), await text('foundation-later-show'), await text('foundation-replay')],
      ['The trade changed your claim, not your share.', '← Back to the deposit', 'Replay the trade ↻']);
    assert.deepEqual(await evaluate("['share', 'before', 'after'].map(id => document.getElementById('foundation-later-' + id).textContent)"),
      ['Your share 4.76% before and after', 'Claim before 5 ETH + 10,000 USDC', 'Claim after 5.4762 ETH + 9,132.82 USDC'],
      'the trade\'s result compares the share and the claim in numbers');
    const frame = await evaluate("document.querySelector('.foundation-pool').textContent");
    await click('foundation-replay'); await click('foundation-replay');
    assert.equal(await evaluate("document.querySelector('.foundation-pool').textContent"), frame);
    await key('foundation-amount', 'End');
    assert.deepEqual([await text('foundation-share-before'), await text('foundation-share'), await stage()], ['50.00%', '33.33%', '2']);
    assert.match(await text('foundation-ownership-copy'), /half as much as the pool held, and you own a third of it, not a half/);
    assert.equal(await text('foundation-pool-share'), 'Your share: 33.33% · striped', 'The pool follows the selected deposit.');
    await key('foundation-amount', 'Home');
    assert.equal(await text('foundation-share'), '0.99%');
    assert.equal(await saved(), initial, 'Playing and exploring must not alter saved answers or the assessed setup.');
    await click('foundation-later-show');
    assert.equal(await stage(), '1', 'Back returns to the deposit.');
    await evaluate("document.querySelector('.scene-prediction-recap button').click()");
    await click('learn-reveal');
    assert.equal(await evaluate("document.getElementById('foundation-amount').value"), '5');
    assert.equal(await stage(), '1', 'Showing the question outcome again restores its amount.');
    // The scene showed a trade changing the tokens behind a fixed share. The question is the other case.
    assert.deepEqual([await text('learn-application-context'), await text('learn-application-question')],
      ['Another provider adds both tokens in the pool’s current ratio. Nobody trades. Your share gets smaller.', 'What happens to the tokens you could withdraw right now?']);
    await choose('learn-application', 'follow-pool'); await click('learn-check');
    assert.match(await text('learn-applications-feedback'), /back their own claim, not yours[\s\S]*your share falls exactly as the pool grows/);
    await choose('learn-application', 'same-tokens'); await click('learn-check');
    assert.equal(await text('learn-feedback-title'), 'Lesson 2 done.');
    assert.match(await text('learn-applications-feedback'), /^That’s right\.[\s\S]*You own a smaller share of a larger pool\./);
    const checked = await saved();
    assert.equal(await evaluate("document.getElementById('learn-explore').href"), base + 'liquidity.html?from=lesson-2#swap-sandbox', 'Foundations retain their independent sandbox handoff.');
    assert.deepEqual([await text('learn-explore-question'), await text('learn-explore')], ['What do I own now?', 'Open the swap sandbox ↗']);
    await fill('foundation-amount', '1');
    assert.equal(await saved(), checked);
    await reload();
    assert.equal(await text('learn-feedback-title'), 'Lesson 2 done.');
    assert.equal(await evaluate("document.getElementById('foundation-amount').value"), '5');
    assert.equal(await evaluate("document.querySelector('.scene-prediction').dataset.folded"), 'true');
    await choose('learn-prediction', 'less');
    assert.match(await text('learn-prediction-feedback'), /^Your prediction matches\./);
    assert.equal(await evaluate("document.querySelector('input[name=learn-application]:checked').value"), 'same-tokens');
    assert.equal(await text('learn-feedback-title'), 'Lesson 2 done.', 'Revising an expectation does not erase the answered question.');
  }
  // Every variation asks the same idea: a provider joins or leaves, and the tokens stay.
  for (const [variant, price, choice, asked] of [[1, '$1,500.00', 'Less than 20%', /^Another provider withdraws their share of both tokens\. Nobody trades\. Your share gets larger\.$/],
    [2, '$3,000.00', 'Less than 10%', /^Another provider adds both tokens in the pool’s current ratio\. Nobody trades\. Your share gets smaller\.$/]]) {
    await click('learn-variation');
    assert.match(await text('learn-variation-label'), new RegExp('Variation ' + (variant + 1)));
    assert.equal(await evaluate("document.getElementById('learn-results').hidden"), true);
    assert.equal(await evaluate("document.querySelector('#learn-predictions label').textContent.trim()"), choice);
    await click('learn-reveal');
    assert.equal(await evaluate("document.querySelector('input[name=learn-application]:checked')"), null, 'Changing the actual question still starts a fresh answer.');
    assert.equal(await text('foundation-pool-price'), 'Pool price: ' + price + ' per ETH');
    const share = await text('foundation-pool-share');
    await click('foundation-later-show');
    assert.equal(await text('foundation-pool-share'), share);
    assert.match(await text('learn-application-context'), asked);
    assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('input[name=learn-application]'), input => input.value).sort()"), ['follow-pool', 'follow-share', 'same-tokens']);
  }
  assert.equal(await evaluate("localStorage.getItem('defi-sandbox-v1')"), sandbox);
  await navigate(base + 'learn.html#lesson=range-boundaries');
  // A lesson revealed earlier folds its question, so start from a fresh variation.
  await reset();
  assert.equal(await evaluate("document.getElementById('learn-prediction-field').closest('.scene-prediction')===null"), false);
  assert.ok(await evaluate("document.getElementById('learn-prediction-question').getBoundingClientRect().width") > 100, 'Other lessons retain their visible group legend.');
  for (const [variant, prediction, price, direction] of [[0, 'usdc', 2400, /bought ETH from your claim/], [1, 'eth', 1275, /sold ETH to your claim/], [2, 'both', 3150, /less ETH and more USDC/]]) {
    if (variant) await click('learn-variation');
    await choose('learn-prediction', prediction); await click('learn-reveal');
    assert.match(await text('learn-prediction-feedback'), /^Your prediction matches/);
    assert.match(await text('learn-prediction-feedback'), direction);
    assert.match(await evaluate("document.getElementById('learn-explore').href"), new RegExp('future=' + price));
    await reload();
    assert.equal(await evaluate("document.querySelector('input[name=learn-prediction]:checked').value"), prediction);
  }
  await reset();

  console.log('PASS: swap/deposit actions, exact token transfers, constant ownership through a trade, optional predictions, restoration and isolated exploration');

  for (const width of [390, 320]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 740, deviceScaleFactor: 1, mobile: true });
    for (const id of ['swap-impact', 'pool-share']) {
      const swap = id === 'swap-impact';
      await navigate(base + 'learn.html#lesson=' + id); await reset();
      await click('learn-reveal');
      if (!swap) await click('foundation-later-show');
      assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'), true);
      const sceneHeight = await evaluate("document.getElementById('foundation-replay').getBoundingClientRect().bottom-document.querySelector('.foundation-pool').getBoundingClientRect().top");
      const available = await evaluate("innerHeight-document.querySelector('.topbar').getBoundingClientRect().height");
      assert.ok(sceneHeight > 0 && sceneHeight <= available, `${id} at ${width}px: pool state and its action need ${sceneHeight}px; available ${available}px.`);
      await dragRangeToMax({ evaluate, call, fill }, 'foundation-amount');
      await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      try {
        await click('foundation-replay');
        assert.equal(await evaluate("document.querySelector('.foundation-pool').getAnimations({subtree:true}).length"), 0);
        assert.ok(await evaluate("Array.from(document.querySelectorAll('.scene-actions button')).filter(button=>button.checkVisibility()).every(button=>button.getBoundingClientRect().height>=44)"));
      } finally { await call('Emulation.setEmulatedMedia', { features: [] }); }
    }
  }
  console.log('PASS: foundation scenes at 390px/320px, short-screen controls, stable touch dragging, keyboard actions and reduced motion');
}
