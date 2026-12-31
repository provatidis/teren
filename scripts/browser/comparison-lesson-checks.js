import { lessonAddress } from '../../public/lib/lesson-pages.js';
import assert from 'node:assert/strict';

export async function checkComparisonLessons({ evaluate, click, fill, text, navigate, reload, base, call }) {
  const choose = (group, value) => evaluate(`document.querySelector('input[name="${group}"][value="${value}"]').click()`);
  const reset = async () => {
    await click('learn-variation');
    for (let i = 0; i < 3 && !(await text('learn-variation-label')).includes('1 of 3'); i++) await click('learn-variation');
  };
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  // The challenge itself uses the figure of lessons 4 and 5: see learning-application-checks.js.
  const id = 'final-challenge', application = 'ahead';
  const reveal = () => click('learn-reveal');
  await navigate(base + lessonAddress('learn.html#lesson=' + id)); await reset();
  assert.equal(await evaluate("document.querySelector('.scene-prediction-question').checkVisibility()"), true);
  // The first step has one true answer: holding falls below the start only when ETH falls.
  assert.deepEqual(await evaluate("[document.querySelector('.scene-prediction-question').textContent, ...Array.from(document.querySelectorAll('#learn-predictions label'), label => label.textContent.trim())]"),
    ['Which price move can leave holding worth less than your start?', 'A rise in ETH', 'A fall in ETH', 'Either one']);
  assert.equal(await evaluate("document.querySelectorAll('#learn-controls input[type=range]').length"), 0, 'The question has no sliders of its own.');
  await reveal();
  // Its example is the one the reader builds. No second one, at another price, stands under it as the explanation.
  await evaluate("document.querySelector('#learn-deeper > summary').click()");
  assert.equal(await evaluate("document.getElementById('learn-deeper-body').checkVisibility()"), true);
  assert.equal(await evaluate("document.getElementById('learn-worked').checkVisibility()"), false);
  assert.equal(await evaluate("document.querySelectorAll('#learn-worked-steps li').length"), 0);
  // Everything but the hidden copies that only keep a line's room.
  assert.doesNotMatch(await evaluate("(() => { const page = document.getElementById('learn-essential').cloneNode(true); for (const copy of page.querySelectorAll('.steady-line > [aria-hidden]')) copy.remove(); return page.textContent; })()"), /See a worked example|\$4,000\.00|Holding finishes ahead/);
  assert.equal(await text('learn-results-title'), 'Look closer');
  // The question waits for both goals: before that, "Ahead, by the fees" would not fit the example on the sliders.
  assert.equal(await evaluate("document.getElementById('learn-assessment').checkVisibility()"), false, 'Asking for a first step does not open the question.');
  await click('liquidity-task-example');
  assert.equal(await evaluate("document.getElementById('learn-assessment').checkVisibility()"), true);
  // One question follows the challenge, with three answers. Its case is the reader's own example, already on screen.
  assert.deepEqual(await evaluate("(context => [context.textContent, context.parentElement.checkVisibility()])(document.getElementById('learn-application-context'))"), ['', false]);
  const asked = ['', 'ETH climbs back to its starting price. Your fees stay as they are. Where does your claim finish against holding?'];
  assert.deepEqual([await text('learn-application-context'), await text('learn-application-question')], asked);
  assert.equal(await text('learn-hint-text'), 'Without any fees, how far behind holding is your claim when ETH is at its starting price?');
  assert.deepEqual(await evaluate("[document.querySelectorAll('#learn-assessment-form fieldset').length, Array.from(document.querySelectorAll('input[name=learn-application]'), input => input.value).sort().join(), document.getElementById('learn-check').textContent]"),
    [1, 'ahead,behind,level', 'Check this setup and answer →']);
  assert.deepEqual((await evaluate("Array.from(document.querySelectorAll('#learn-applications label'), label => label.textContent.trim())")).sort(), ['Ahead, by the fees.', 'Behind it. The gap to holding stays.', 'Level with it.']);
  assert.equal(await evaluate("document.getElementById('learn-reason-context')"), null);
  await choose('learn-application', 'behind');
  await click('liquidity-task-example');
  await click('learn-check');
  assert.deepEqual([await text('learn-feedback-title'), await text('learn-feedback-copy')], ['Review your answer.', 'Read the feedback beside the task or question, then try again.']);
  assert.match(await text('learn-applications-feedback'), /The gap doesn’t stay\. It comes from the price, and it closes when ETH is back at its start\. Your fees are still there, so your claim is worth \$5,044\.87 and holding \$5,000\.00\.$/);
  // Once the goals are no longer met the answer is not judged: the question's answer would not fit the example.
  await fill('liquidity-task-price', '3000'); await click('liquidity-task-match');
  assert.equal(await evaluate("document.getElementById('learn-applications-feedback')"), null, 'Moving the example withdraws the feedback about the earlier one.');
  await click('learn-check');
  assert.deepEqual([await evaluate("document.getElementById('learn-applications-feedback')"), await text('learn-feedback-title')], [null, 'Review your setup.']);
  await fill('liquidity-task-price', '1500');
  await click('learn-check');
  assert.deepEqual([await evaluate("document.getElementById('learn-applications-feedback')"), await text('learn-feedback-title')], [null, 'Review your setup.']);
  await click('liquidity-task-example');
  await choose('learn-application', application); await click('learn-check');
  assert.equal(await text('learn-feedback-title'), 'Challenge done.');
  const task = await evaluate("JSON.stringify(JSON.parse(localStorage.getItem('degenerator-learning-liquidity-v1')).drafts['final-challenge']?.task)");
  const taskFeedback = await text('liquidity-task-feedback');
  await choose('learn-prediction', 'lower-price');
  assert.equal(await evaluate("document.querySelector('input[name=learn-application]:checked').value"), application);
  assert.equal(await evaluate("document.getElementById('learn-feedback').hidden"), false);
  assert.equal(await text('learn-feedback-title'), 'Challenge done.');
  assert.equal(await evaluate("JSON.stringify(JSON.parse(localStorage.getItem('degenerator-learning-liquidity-v1')).drafts['final-challenge'].task)"), task);
  assert.equal(await evaluate("JSON.parse(localStorage.getItem('degenerator-learning-liquidity-v1')).drafts['final-challenge'].taskChecked"), true);
  assert.equal(await evaluate("document.getElementById('liquidity-task-feedback').hidden"), false);
  assert.equal(await text('liquidity-task-feedback'), taskFeedback);
  await reveal();
  assert.equal(await text('liquidity-task-feedback'), taskFeedback);
  assert.equal(await evaluate("document.getElementById('liquidity-task-feedback').hidden"), false, 'Showing the answer again keeps checked task feedback.');
  // The lab link opens the reader's own example.
  const link = await evaluate("document.getElementById('learn-explore').href");
  assert.match(link, /future=1500/);
  assert.equal(await text('learn-explore'), 'Open your example in the full-range lab ↗');
  assert.equal(await text('learn-explore-question'), 'What do costs do to your example?');
  assert.match(await text('learn-explore-note'), /^Opens ETH at \$1,500\.00 with \$44\.87 in fees, in a new tab\. Add a cost there\.$/);
  await reload();
  assert.equal(await text('learn-feedback-title'), 'Challenge done.');
  assert.equal(await evaluate("document.querySelector('input[name=learn-prediction]:checked').value"), 'lower-price');
  console.log('PASS: lesson 7 keeps to the reader’s own example, asks once both goals are met, and restores its completion');

  await reset(); await reveal();
  await evaluate("{const progress=JSON.parse(localStorage.getItem('degenerator-learning-liquidity-v1'));Object.assign(progress.drafts['final-challenge'].inputs,{futurePrice:2033.25,fees:123.45});localStorage.setItem('degenerator-learning-liquidity-v1',JSON.stringify(progress));}");
  await reload();
  assert.equal(await evaluate("(inputs => [inputs.futurePrice, inputs.fees].join())(JSON.parse(localStorage.getItem('degenerator-learning-liquidity-v1')).drafts['final-challenge'].inputs)"), '2033.25,123.45');
  // The share card is for the example the reader builds: it holds no link until the challenge is done.
  assert.equal(await evaluate("document.getElementById('learn-share').hidden"), true);
  assert.equal(await evaluate("document.getElementById('learn-share-url').value"), '');
  assert.equal(await evaluate("document.querySelectorAll('#learn-controls input[type=range]').length"), 0);
  console.log('PASS: fractional legacy question prices and fees survive a reload as they were saved');
}
