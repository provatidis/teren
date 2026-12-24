import { lessonAddress } from '../../public/lib/lesson-pages.js';
import assert from 'node:assert/strict';

// Lessons 1 and 2 hand a task to the swap sandbox. The link lands beside the
// control the reader came to use, with the lesson's prompt there, and the
// sandbox can show what the task asks about without undoing the experiment.
export async function checkSandboxLessons({ evaluate, click, fill, text, navigate, base, call }) {
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  const settle = () => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))))))');
  const onScreen = ids => evaluate(`(() => { const under = document.querySelector('.topbar').getBoundingClientRect().bottom;
    return ${JSON.stringify(ids)}.filter(id => { const box = document.getElementById(id).getBoundingClientRect(); return !(box.top >= under - 1 && box.bottom <= innerHeight + 1); }); })()`);
  const lessonLink = async lesson => {
    await navigate(base + lessonAddress('learn.html#lesson=' + lesson));
    await evaluate("localStorage.removeItem('degenerator-learning-liquidity-v1')");
    await navigate(base + lessonAddress('learn.html#lesson=' + lesson));
    await click('learn-reveal');
    return evaluate("(link => [link.getAttribute('href'), link.target])(document.getElementById('learn-explore'))");
  };
  await navigate(base + 'liquidity.html#swap-sandbox');
  await evaluate("localStorage.removeItem('defi-sandbox-v1')");

  // A plain visit: the trade-size note sits beside the amount, and no lesson is named.
  await navigate(base + 'liquidity.html#swap-sandbox');
  assert.equal(await text('sandbox-try-size'), '✦Try this: compare swapping 1 ETH with 5 ETH. Watch the price impact grow as your trade uses more of the pool.');
  assert.equal(await evaluate("document.getElementById('sandbox-try-size').nextElementSibling.id"), 'swap-form');
  assert.equal(await evaluate("document.querySelectorAll('.from-lesson:not([hidden])').length"), 0);
  assert.equal(await evaluate("Array.from(document.querySelectorAll('#swap-sandbox ~ * .learn-note, .workspace .learn-note')).filter(note => /1 ETH with 5 ETH/.test(note.textContent)).length"), 1, 'The note moved; it was not copied.');
  // The average price, fee included, makes two trade sizes comparable. It is the lesson's own number.
  assert.equal(await text('average-price'), '$1,974.32 per ETH');
  await fill('swap-amount', '10');
  assert.deepEqual([await text('swap-output'), await text('average-price'), await text('impact')], ['18,132.22', '$1,813.22 per ETH', '9.07%']);
  await evaluate("(() => { const token = document.getElementById('input-token'); token.value = 'usdc'; token.dispatchEvent(new Event('input', { bubbles: true })); })()");
  await fill('swap-amount', '2000');
  assert.equal(await text('average-price'), '$2,026.02 per ETH', 'Buying ETH: USDC paid per ETH received.');
  await fill('swap-amount', '');
  assert.equal(await text('average-price'), '—');

  // Lesson 1: the link names the lesson outside the sandbox's own address.
  const [first, target] = await lessonLink('swap-impact');
  assert.match(first, /\/liquidity\.html\?from=lesson-1#swap-sandbox$/); assert.equal(target, '_blank');
  await navigate(first); await settle();
  assert.equal(await evaluate('location.search + location.hash'), '#swap-sandbox', 'The marker leaves the address once read.');
  assert.equal(await text('sandbox-try-size'), '✦From lesson 1: Try two trade sizes before you execute either. What happens to the average price?');
  assert.equal(await evaluate("document.querySelectorAll('.from-lesson:not([hidden])').length"), 1, 'The prompt appears once.');
  assert.equal(await evaluate('document.activeElement.id'), 'sandbox-try-size');
  // The prompt, the amount and the average price are on one phone screen, clear of the navigation.
  assert.deepEqual(await onScreen(['sandbox-try-size', 'swap-amount', 'swap-output', 'average-price']), []);
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
  // Reloading the address the reader now has does not bring the prompt back.
  await navigate(await evaluate('location.href'));
  assert.match(await text('sandbox-try-size'), /^✦Try this:/);

  // Lesson 2 opens Provide liquidity, with its prompt beside the deposit.
  const [second] = await lessonLink('pool-share');
  assert.match(second, /\/liquidity\.html\?from=lesson-2#swap-sandbox$/);
  await navigate(second); await settle();
  assert.equal(await evaluate('location.search + location.hash'), '#swap-sandbox');
  assert.deepEqual(await evaluate("['lp-tab', 'swap-tab'].map(id => document.getElementById(id).getAttribute('aria-selected'))"), ['true', 'false']);
  assert.equal(await text('sandbox-lesson-liquidity'), '✦From lesson 2: Add liquidity, make a trade, then compare what you could withdraw with what you put in. ');
  assert.equal(await evaluate('document.activeElement.id'), 'sandbox-lesson-liquidity');
  assert.match(await evaluate("document.getElementById('sandbox-try-size').textContent"), /Try this:/, 'Lesson 2 leaves the trade-size note as it is.');
  assert.equal(await text('lp-position'), 'Your LP balance0.000000You could withdraw nowNothing yetYou put in—');
  assert.equal(await evaluate("document.getElementById('lp-deposited-row').checkVisibility()"), false);
  // Add liquidity, make a trade: what could be withdrawn changes while what went in stays.
  await fill('deposit-amount', '5'); await click('deposit-button');
  assert.deepEqual([await text('lp-claim'), await text('lp-deposited'), await text('share')], ['5.0000 ETH 10,000.00 USDC', '5.0000 ETH 10,000.00 USDC', '4.76%']);
  await click('swap-tab'); await fill('swap-amount', '2'); await click('swap-button'); await click('lp-tab');
  assert.deepEqual([await text('lp-claim'), await text('lp-deposited'), await text('lp-balance')], ['5.0952 ETH 9,813.63 USDC', '5.0000 ETH 10,000.00 USDC', '223.606798']);
  assert.equal(await evaluate("document.getElementById('lp-deposited-note').checkVisibility()"), false);
  // Prompt, deposit, both readouts and Withdraw share one phone screen.
  await evaluate("document.getElementById('sandbox-lesson-liquidity').scrollIntoView({ block: 'start', behavior: 'instant' })"); await settle();
  assert.deepEqual(await onScreen(['sandbox-lesson-liquidity', 'deposit-amount', 'lp-claim', 'lp-deposited', 'withdraw']), []);
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
  // The preview is what Withdraw then pays, and the record survives a reload.
  await navigate(base + 'liquidity.html#swap-sandbox'); await click('lp-tab');
  assert.equal(await evaluate("document.getElementById('sandbox-lesson-liquidity').checkVisibility()"), false, 'A plain visit shows no lesson prompt.');
  assert.deepEqual([await text('lp-claim'), await text('lp-deposited')], ['5.0952 ETH 9,813.63 USDC', '5.0000 ETH 10,000.00 USDC']);
  await fill('deposit-amount', '1'); await click('deposit-button');
  assert.equal(await text('lp-deposited'), '6.0000 ETH 11,926.04 USDC', 'A second deposit adds to what went in.');

  // A session saved before deposits were recorded keeps its balances and says what it does not know.
  await evaluate("(() => { const saved = JSON.parse(localStorage.getItem('defi-sandbox-v1')); delete saved.deposited; localStorage.setItem('defi-sandbox-v1', JSON.stringify(saved)); })()");
  await navigate(second); await settle();
  assert.match(await text('storage-status'), /^Your sandbox is saved in this browser/);
  assert.equal(await text('lp-deposited'), 'Not recorded');
  assert.equal(await text('lp-deposited-note'), 'This liquidity was added before the sandbox recorded deposits. Withdraw and add it again to see what you put in.');
  assert.match(await text('lp-claim'), /^6\.\d{4} ETH [\d,]+\.\d\d USDC$/);
  const claim = await text('lp-claim');
  await click('withdraw');
  assert.equal(await evaluate("document.querySelector('#activity li .muted').textContent.replace(/(\\d\\.\\d{4})\\d\\d ETH \\+/, '$1 ETH')"), claim, 'Withdraw pays what the preview showed.');
  assert.deepEqual([await text('lp-claim'), await evaluate("document.getElementById('lp-deposited-row').checkVisibility()"), await evaluate("document.getElementById('lp-deposited-note').checkVisibility()")], ['Nothing yet', false, false]);
  await fill('deposit-amount', '1'); await click('deposit-button');
  assert.match(await text('lp-deposited'), /^1\.0000 ETH [\d,]+\.\d\d USDC$/, 'A fresh deposit is recorded again.');
  await click('withdraw');

  // A wallet that spent all its ETH cannot add liquidity. The prompt says how to go on; nothing is reset for the reader.
  await click('swap-tab');
  await fill('swap-amount', await evaluate("String(JSON.parse(localStorage.getItem('defi-sandbox-v1')).state.wallet.eth)")); await click('swap-button');
  // The form still holds the amount just spent. The reset offered there sits with the message, above the action.
  const place = await evaluate("(() => { const r = id => document.getElementById(id).getBoundingClientRect(); const link = r('swap-reset'), message = r('swap-error'), action = r('swap-button'); return { message: document.getElementById('swap-error').textContent, shown: document.getElementById('swap-reset').checkVisibility(), fromMessage: link.top - message.bottom, toAction: action.top - link.bottom, height: link.height }; })()");
  assert.ok(place.message === 'Not enough left to repeat this swap.' && place.shown && place.fromMessage < 20 && place.toAction >= 0 && place.toAction < 40 && place.height >= 44, 'The sandbox reset sits with its message: ' + JSON.stringify(place));
  const before = await evaluate("localStorage.getItem('defi-sandbox-v1')");
  await navigate(second); await settle();
  assert.equal(await evaluate("document.getElementById('lp-reset').checkVisibility()"), true, 'The prompt names the reset and the form under it offers it.');
  assert.equal(await text('sandbox-lesson-liquidity'), '✦From lesson 2: Add liquidity, make a trade, then compare what you could withdraw with what you put in. Your virtual wallet has no ETH left. Swap some USDC for it, or reset the sandbox, first.');
  assert.equal(await evaluate("localStorage.getItem('defi-sandbox-v1')"), before, 'Arriving from a lesson changes nothing in the saved sandbox.');
  await click('swap-tab');
  await evaluate("document.getElementById('reverse').click()"); await fill('swap-amount', '4000'); await click('swap-button'); await click('lp-tab');
  assert.equal(await text('sandbox-lesson-liquidity-blocked'), '', 'With ETH back in the wallet the extra sentence goes.');

  // A marker for a lesson with no prompt here, or a malformed one, is dropped and nothing shows.
  for (const marker of ['lesson-3', 'lesson-9', 'x', 'lesson-1&from=lesson-2']) {
    await navigate(base + 'liquidity.html?from=' + marker + '#swap-sandbox'); await settle();
    assert.equal(await evaluate('location.search'), '', marker);
    assert.equal(await evaluate("document.querySelectorAll('.from-lesson:not([hidden])').length"), 0, marker);
  }
  // Lesson 1's marker on another lab's link shows nothing there either.
  await navigate(base + 'liquidity.html?from=lesson-1#scenario=cp50-v1&investment=5000&start=2000&future=4000&fees=0'); await settle();
  assert.equal(await evaluate('location.search'), '');
  assert.equal(await evaluate("document.querySelectorAll('.from-lesson:not([hidden])').length"), 0);
  assert.equal(await text('scenario-quick-gap'), '$428.93 behind holding', 'The scenario still opens.');

  // Every tab of this browser shares one sandbox, and lessons 1 and 2 each open it in a new tab.
  // A tab left open must not write its older copy over what another tab saved since.
  await navigate(base + 'liquidity.html#swap-sandbox'); await click('reset');
  await click('lp-tab'); await fill('deposit-amount', '5'); await click('deposit-button');
  assert.deepEqual([await text('share'), await text('activity-count')], ['4.76%', '1 action']);
  const withDeposit = await evaluate("localStorage.getItem('defi-sandbox-v1')");
  // This tab goes back to an empty sandbox, as a tab opened before the deposit would still show...
  await click('reset');
  assert.deepEqual([await text('share'), await text('lp-claim')], ['0.00%', 'Nothing yet']);
  // ...and the deposit is saved again without this tab hearing of it, as when a background tab is frozen.
  await evaluate(`localStorage.setItem('defi-sandbox-v1', ${JSON.stringify(withDeposit)})`);
  await fill('swap-amount', '1'); await click('swap-button');
  assert.equal(await text('swap-error'), 'Your sandbox changed in another tab. The amounts here are now up to date. Check them, then try again.');
  assert.deepEqual([await text('share'), await text('activity-count')], ['4.76%', '1 action'], 'The stale swap is not made, and the deposit is on screen.');
  assert.equal(await evaluate("localStorage.getItem('defi-sandbox-v1')"), withDeposit, 'Nothing was written over the newer sandbox.');
  assert.match(await text('storage-status'), /^Updated to match the sandbox in your other tab\./);
  // The same swap, confirmed against the current amounts, goes through and keeps the deposit.
  await click('swap-button');
  assert.deepEqual([await text('share'), await text('activity-count'), await text('swap-error')], ['4.76%', '2 actions', '']);
  assert.equal(await evaluate("JSON.parse(localStorage.getItem('defi-sandbox-v1')).state.wallet.lp > 0"), true);
  // When the other tab's save does reach this one, the page catches up before the reader does anything.
  await click('reset');
  await evaluate(`(raw => { localStorage.setItem('defi-sandbox-v1', raw); dispatchEvent(new StorageEvent('storage', { key: 'defi-sandbox-v1', newValue: raw })); })(${JSON.stringify(withDeposit)})`);
  assert.deepEqual([await text('share'), await text('activity-count')], ['4.76%', '1 action']);
  assert.match(await text('lp-claim'), /^5\.0000 ETH 10,000\.00 USDC$/);
  // A reset in another tab arrives the same way, and so does a key this page does not own.
  await evaluate("dispatchEvent(new StorageEvent('storage', { key: 'another-app', newValue: 'x' }))");
  assert.equal(await text('share'), '4.76%');
  await evaluate("localStorage.removeItem('defi-sandbox-v1'); dispatchEvent(new StorageEvent('storage', { key: 'defi-sandbox-v1', newValue: null }))");
  assert.deepEqual([await text('share'), await text('lp-claim'), await text('activity-count')], ['0.00%', 'Nothing yet', '0 actions']);

  await navigate(base + 'liquidity.html#swap-sandbox');
  // A deposit of the whole wallet goes through and leaves nothing for another. The form says the
  // deposit was made, in the activity list's words, above the message about the next one.
  await click('lp-tab'); await fill('deposit-amount', '10'); await click('deposit-button');
  assert.deepEqual([await text('lp-done'), await text('lp-error'), await evaluate("document.getElementById('lp-reset').hidden"), await text('lp-balance')],
    ['Liquidity added: 10.000000 ETH + 20,000.00 USDC', 'Not enough left to repeat this deposit.', false, '447.213595']);
  assert.equal(await text('lp-done'), 'Liquidity added: ' + await evaluate("document.querySelector('#activity li .muted').textContent"));
  assert.ok(await evaluate("document.getElementById('lp-done').getBoundingClientRect().bottom <= document.getElementById('lp-error').getBoundingClientRect().top + 1"), 'The deposit is reported above the warning.');
  await click('swap-tab'); await click('lp-tab');
  assert.equal(await text('lp-done'), 'Liquidity added: 10.000000 ETH + 20,000.00 USDC', 'Looking at the other tab does not clear it.');
  await click('withdraw');
  assert.deepEqual([await text('lp-done'), await text('lp-error'), await text('lp-claim')], ['', '', 'Nothing yet'], 'Another action clears it.');
  // Only the deposit just made is spoken of as a repeat. An amount the reader types that was never affordable is not.
  await fill('deposit-amount', '6'); await click('deposit-button');
  assert.deepEqual([await text('lp-done'), await text('lp-error')], ['Liquidity added: 6.000000 ETH + 12,000.00 USDC', 'Not enough left to repeat this deposit.']);
  await fill('deposit-amount', '7');
  assert.deepEqual([await text('lp-done'), await text('lp-error')], ['', 'Not enough virtual funds for both tokens.']);
  await fill('deposit-amount', '4');
  assert.equal(await text('lp-error'), '', 'What is left can still go in.');
  await click('withdraw'); await fill('deposit-amount', '10');
  await click('deposit-button');
  assert.equal(await text('lp-done'), 'Liquidity added: 10.000000 ETH + 20,000.00 USDC');
  await fill('deposit-amount', '11');
  assert.equal(await text('lp-done'), '', 'Editing the amount clears it.');
  // The reset beside an amount the wallet cannot pay keeps the reader on their tab and hands them the action.
  await click('lp-reset');
  assert.deepEqual(await evaluate("[document.getElementById('lp-panel').hidden, document.getElementById('deposit-amount').value, document.activeElement.id]"), [false, '1', 'deposit-button']);
  // The swap form speaks the same way: a repeat only right after a swap, otherwise the amount is simply too large.
  const swapSays = async () => [await text('swap-done'), await text('swap-error'), await evaluate("document.getElementById('swap-reset').hidden"), await evaluate("document.getElementById('swap-button').disabled")];
  await click('swap-tab'); await fill('swap-amount', '6'); await click('swap-button');
  assert.deepEqual(await swapSays(), ['Swap complete: 6.000000 ETH → 11,288.71 USDC', 'Not enough left to repeat this swap.', false, true]);
  await click('lp-tab'); await click('swap-tab');
  assert.equal(await text('swap-error'), 'Not enough left to repeat this swap.', 'Looking at the other tab does not change it.');
  await fill('swap-amount', '7');
  assert.deepEqual(await swapSays(), ['', 'Not enough virtual funds.', false, true]);
  await fill('swap-amount', '6');
  assert.deepEqual(await swapSays(), ['', 'Not enough virtual funds.', false, true], 'Typing the same amount again is a new amount.');
  await fill('swap-amount', '1'); await click('swap-button');
  assert.deepEqual([(await swapSays())[0].startsWith('Swap complete: 1.000000 ETH → '), ...(await swapSays()).slice(1)], [true, '', true, false], 'A swap that can be repeated has no message.');
  await fill('swap-amount', '11'); await click('swap-reset');
  assert.deepEqual(await evaluate("[document.getElementById('swap-panel').hidden, document.getElementById('swap-amount').value, document.activeElement.id]"), [false, '1', 'swap-button']);
  await click('reset');
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  console.log('PASS: lessons 1 and 2 land beside their control in the sandbox, which shows the average price and what could be withdrawn, and an older tab does not erase a newer one');
}
