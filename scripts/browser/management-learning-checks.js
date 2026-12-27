import { follow } from './follow.js';
import { lessonAddress } from '../../public/lib/lesson-pages.js';
import assert from 'node:assert/strict';

// The three range-choice lessons: one case each, one prediction and one question.
const LESSONS = [
  { id: 'range-width', number: 1, title: 'Does a tighter range always win?', otherPrediction: 'same', prediction: 'narrow', wrong: 'same', right: 'narrow',
    outcome: /The narrow claim earns more: \$4\.85 for every \$1 the wider claim earns\./, note: /“Both earn the same” would be true in a pool without ranges/,
    wrongFeedback: /ends \$50\.10 behind holding, against \$10\.34\.$/, rightFeedback: /The narrow claim: \$50\.10 behind holding, against \$10\.34 for the wider one\. Inside both ranges that is the same 4\.85 to 1 as the fees\./,
    done: 'You saw that, inside both ranges, the narrower one multiplies the fee and the gap to holding alike.', next: 'Next: Fee tiers and APR →' },
  { id: 'fee-tiers', number: 2, title: 'Does a higher fee pay you more?', otherPrediction: 'pool-b', prediction: 'pool-a', wrong: 'same', right: 'less',
    outcome: /In pool A: \$12, against \$6 in pool B\. Twelve times the trading at a sixth of the fee/, note: /“In pool B” would be true if pool B saw more than a sixth of pool A’s trading\. On this day it saw a twelfth\.$/,
    wrongFeedback: /your share falls from 0\.1% to 0\.05% and the same swaps pay you \$6\.$/, rightFeedback: /Less: \$6\. The pool collects the same \$12,000, now split over twice the liquidity/,
    done: 'You traced what a claim earns to the trading, the fee and its share, and saw two of them change.', next: 'Next: When ETH leaves your range →' },
  { id: 'range-management', number: 3, title: 'ETH fell out of my range. Do I keep losing?', otherPrediction: 'stays', prediction: 'with-eth', wrong: 'cost-only', right: 'far-ahead',
    outcome: /It falls as fast as ETH: from \$4,113\.47 to \$3,599\.29, the same 12\.5%\. Below your range the claim is 2\.5709 ETH and nothing else\./, note: /“It stays where it was” would be true above your range, where the claim holds only USDC\.$/,
    wrongFeedback: /They end at \$3,667\.48 and \$5,000\.00\.$/, rightFeedback: /By far more: \$5,000\.00 against \$3,667\.48\..*At \$1,200 it would have ended about \$74 ahead\.$/,
    done: 'You saw a claim outside its range keep moving with what it holds, and what moving the range gave up on this path.', next: 'Next: Two real liquidity positions →' },
];
const KEY = 'passiko-range-learning-v1';

export async function checkManagementLearning({ evaluate, click, text, navigate, reload, base }) {
  const keys = ['degenerator-learning-liquidity-v1', 'passiko-applied-liquidity-v1', 'defi-sandbox-v1', 'degenerator-pool-snapshot-v1', 'degenerator-v3-position-snapshot-v1', 'degenerator-experiments-v1'];
  const before = await evaluate('JSON.stringify(' + JSON.stringify(keys) + '.map(key=>localStorage.getItem(key)))');
  const choose = (name, value) => evaluate(`document.querySelector('input[name="${name}"][value="${value}"]').click()`);
  const hidden = id => evaluate(`document.getElementById('${id}').hidden`);
  const shown = selector => evaluate(`document.querySelector('${selector}')?.checkVisibility() === true`);
  const slide = (id, value) => evaluate(`{const price=document.getElementById('${id}');price.value='${value}';price.dispatchEvent(new Event('input',{bubbles:true}));}`);
  const belowTopbar = id => evaluate(`document.getElementById('${id}').getBoundingClientRect().top>=document.querySelector('.topbar').getBoundingClientRect().bottom`);
  await evaluate(`localStorage.removeItem('${KEY}')`);
  for (const lesson of LESSONS) {
    const { id } = lesson, ranges = id !== 'fee-tiers';
    await navigate(base + lessonAddress('learn.html#manage=' + id));
    assert.equal(await evaluate("document.getElementById('learn-essential').hidden&&document.getElementById('learn-applied').hidden&&!document.getElementById('learn-management').hidden"), true);
    assert.equal(await evaluate("document.querySelectorAll('[data-lesson-id][aria-current=step],[data-applied-id][aria-current=step]').length"), 0);
    assert.equal(await evaluate("document.querySelector('[data-management-id=" + id + "]').getAttribute('aria-current')"), 'step');
    assert.equal(await text('manage-number'), 'LESSON ' + lesson.number + ' OF 3');
    assert.equal(await text('manage-title'), lesson.title);
    assert.equal(await text('learn-page-subtitle'), 'Three choices a range asks of you: how wide, which pool, and what to do when ETH leaves it.');
    assert.equal(await evaluate("document.querySelector('#learn-management .learn-level').textContent"), 'Uniswap v3-style');
    assert.equal(await evaluate("document.querySelector('#learn-management .small-badge').textContent"), 'Hypothetical situation');
    // One case per lesson: no situations to step through, no tiles, no number to type, one question after the figure.
    for (const gone of ['manage-variation', 'manage-variation-label', 'manage-metrics', 'manage-reasons', 'manage-pitfall', 'manage-handoffs', 'manage-adds'])
      assert.equal(await evaluate(`document.getElementById('${gone}')`), null, gone);
    assert.equal(await evaluate("document.querySelectorAll('#learn-management input[data-number]').length"), 0);
    assert.equal(await evaluate("document.querySelectorAll('#manage-assessment-form fieldset').length"), 1);
    assert.doesNotMatch(await evaluate("document.getElementById('learn-management').textContent"), /01 · PREDICT|02 · OBSERVE|03 · CHECK|Situation \d|exercise/);

    // Before the outcome the figure cannot answer the prediction.
    assert.equal(await hidden('manage-observe') && await hidden('manage-assessment'), true);
    assert.equal(await text('manage-prediction-feedback'), '');
    if (ranges) {
      assert.equal(await shown('#range-scene-price'), false, 'The price slider comes with the outcome.');
      assert.equal(await evaluate("[...document.querySelectorAll('#manage-scene .scene-range-bound-label')].every(button=>button.disabled)"), true);
      assert.equal(await evaluate("document.querySelector('#manage-scene .scene-key').textContent"), 'Marker = selected price.');
    } else assert.equal(await hidden('manage-outcome-evidence'), true, 'The fee panel holds the outcome.');
    if (id === 'range-width') {
      assert.equal(await shown('#range-scene-line'), false);
      assert.deepEqual([await text('range-scene-holds-narrow'), await text('range-scene-holds-wide')], ['Holds: ETH + USDC', 'Holds: ETH + USDC']);
      assert.equal(await evaluate("document.getElementById('range-scene-gap-narrow')"), null, 'The gap to holding is the next question, not a line in the figure.');
    }
    if (id === 'range-management') assert.deepEqual([await text('range-scene-claim'), await text('range-scene-holds-claim'), await text('range-scene-worth-claim')], ['Outside range', 'Holds: 2.5709 ETH', 'Worth: $4,113.47']);

    // A different prediction gets the outcome and a note on what it would need to be true.
    await choose('manage-prediction', lesson.otherPrediction);
    await evaluate("document.querySelector('#manage-scene .scene-prediction-show').click()");
    assert.equal(await evaluate("document.getElementById('manage-prediction-feedback').dataset.state"), 'different');
    const outcome = await text('manage-prediction-feedback');
    assert.match(outcome, /^The result differs from your prediction\./); assert.match(outcome, lesson.outcome); assert.match(outcome, lesson.note);
    assert.equal(await hidden('manage-observe') || await hidden('manage-assessment'), false);
    assert.equal(await belowTopbar('manage-prediction-feedback'), true);
    assert.equal(await evaluate('document.activeElement.id'), 'manage-prediction-feedback');
    if (ranges) {
      assert.equal(await shown('#range-scene-price'), true);
      assert.equal(await evaluate("[...document.querySelectorAll('#manage-scene .scene-range-bound-label')].some(button=>button.disabled)"), false);
      assert.equal(await evaluate("document.querySelectorAll('#manage-scene .scene-shortcut').length"), 5);
    }
    if (id === 'range-width') {
      assert.equal(await text('range-scene-line'), 'Who earns fees on a swap here? Both claims. The narrow one earns $4.85 for each $1 the wider one earns.');
      for (const [price, narrow, wide, line] of [[2090, 'Inside range', 'Inside range', /Both claims\./], [2300, 'Outside range', 'Inside range', /Only the wider claim\.$/],
        [1700, 'Outside range', 'Inside range', /Only the wider claim\.$/], [2800, 'Outside range', 'Outside range', /Neither claim\.$/], [1200, 'Outside range', 'Outside range', /Neither claim\.$/]]) {
        await slide('range-scene-price', price);
        assert.deepEqual([await text('range-scene-narrow'), await text('range-scene-wide')], [narrow, wide], String(price));
        assert.match(await text('range-scene-line'), line, String(price));
      }
      // A boundary is a price shortcut once the outcome is out.
      await evaluate("document.querySelector('#manage-scene .scene-range-upper .scene-range-bound-label').click()");
      assert.equal(await evaluate("document.getElementById('range-scene-price').value"), '2100');
      assert.match(await text('range-scene-line'), /At the end of a range, the claim there holds one token only\./);
      assert.equal(await text('range-scene-holds-narrow'), 'Holds: USDC only');
      assert.match(await evaluate("document.querySelector('#manage-scene .scene-essential-note').textContent"), /^The split is between these two claims\./);
    }
    if (id === 'fee-tiers') {
      assert.match(await text('manage-outcome-evidence'), /Pool A · 0\.05% fee\s+\$24 million traded → \$12,000 in fees.*Pool B · 0\.30% fee\s+\$2 million traded → \$6,000 in fees.*In pool A\s+\$12\.00.*In pool B\s+\$6\.00.*These volumes are made up for the example\. They are not records of real pools\./s);
      assert.equal(await evaluate("document.querySelectorAll('#manage-outcome-evidence .learn-evidence-track').length"), 2);
    }
    if (id === 'range-management') {
      assert.equal(await evaluate("document.getElementById('range-scene-price').value"), '1400', 'The outcome shows the question’s price.');
      assert.deepEqual([await text('range-scene-holds-claim'), await text('range-scene-worth-claim')], ['Holds: 2.5709 ETH', 'Worth: $3,599.29']);
      assert.equal(await text('manage-takeaway'), 'Above your range it is the other way round: the claim is 5,116.06 USDC at $2,400 and at $2,800 alike. Below your range you carry all of ETH’s fall. Above it you get none of its rise.');
      for (const [price, holds, worth] of [[2400, '5,116.06 USDC', '$5,116.06'], [2800, '5,116.06 USDC', '$5,116.06'], [2000, '1.1889 ETH + 2,622.10 USDC', '$5,000.00'], [1600, '2.5709 ETH', '$4,113.47']]) {
        await slide('range-scene-price', price);
        assert.deepEqual([await text('range-scene-holds-claim'), await text('range-scene-worth-claim')], ['Holds: ' + holds, 'Worth: ' + worth], String(price));
      }
    } else assert.equal(await hidden('manage-takeaway'), true);

    // Changing the prediction keeps the outcome and what was explored.
    const explored = ranges ? await evaluate("document.getElementById('range-scene-price').value") : null;
    await choose('manage-prediction', lesson.prediction);
    assert.equal(await evaluate("document.getElementById('manage-prediction-feedback').dataset.state"), 'match');
    assert.match(await text('manage-prediction-feedback'), /^Your prediction matches\./);
    assert.doesNotMatch(await text('manage-prediction-feedback'), /would be true/);
    if (ranges) assert.equal(await evaluate("document.getElementById('range-scene-price').value"), explored);

    // One question follows. Its own feedback says whether the answer is right; the box below only marks the lesson done.
    assert.equal(await text('manage-check-title'), 'Apply the idea'); assert.equal(await text('manage-check'), 'Check answer →');
    await click('manage-check');
    assert.equal(await evaluate("document.getElementById('manage-applications-feedback').dataset.state"), 'unanswered');
    assert.equal(await hidden('manage-feedback'), true); assert.equal(await hidden('manage-answer-evidence'), true);
    await choose('manage-application', lesson.wrong); await click('manage-check');
    assert.equal(await evaluate("document.getElementById('manage-applications-feedback').dataset.state"), 'different');
    assert.match(await text('manage-applications-feedback'), lesson.wrongFeedback);
    assert.equal(await hidden('manage-feedback'), true); assert.equal(await hidden('manage-continue'), true);
    assert.equal(await evaluate('document.activeElement.dataset.check'), 'manage', 'The reader stays with the answer’s feedback.');
    assert.equal(await hidden('manage-answer-evidence'), false, 'Figures and links that hold the answer follow the feedback on any checked answer.');
    // A new choice clears the feedback and the figures that came with it.
    await choose('manage-application', lesson.right);
    assert.equal(await hidden('manage-answer-evidence'), true);
    await click('manage-check');
    assert.equal(await evaluate("document.getElementById('manage-applications-feedback').dataset.state"), 'match');
    assert.match(await text('manage-applications-feedback'), lesson.rightFeedback);
    assert.equal(await hidden('manage-feedback') || await hidden('manage-continue'), false);
    assert.equal(await text('manage-feedback-title'), 'Lesson ' + lesson.number + ' done.');
    assert.equal(await text('manage-feedback-copy'), lesson.done);
    assert.equal(await text('manage-next'), lesson.next);
    assert.equal(await evaluate('document.activeElement.dataset.check'), 'manage');

    if (id === 'range-width') {
      assert.match(await text('manage-answer-evidence'), /^Behind holding at \$2,090.*Narrow claim\s+\$50\.10.*Wider claim\s+\$10\.34/s);
      const links = await evaluate("JSON.stringify([...document.querySelectorAll('#manage-answer-evidence a')].map(a=>[a.textContent,a.href,a.target,a.rel]))");
      const [narrow, wide] = JSON.parse(links);
      assert.deepEqual([narrow[0], wide[0]], ['Open the narrow claim at $2,090 in the lab ↗', 'Open the wider claim at $2,090 in the lab ↗']);
      for (const [[, href, target, rel], lower, upper] of [[narrow, '1900', '2100'], [wide, '1500', '2500']]) {
        const params = new URLSearchParams(new URL(href).hash.slice(1));
        assert.deepEqual(['scenario', 'start', 'future', 'lower', 'upper', 'fees', 'fullfees', 'investment'].map(key => params.get(key)), ['cl-range-v1', '2000', '2090', lower, upper, '0', '0', '5000']);
        assert.equal(target, '_blank'); assert.match(rel, /noopener/);
      }
      // Two separate lines, not one run of text.
      assert.equal(await evaluate("(([a,b])=>b.getBoundingClientRect().top>=a.getBoundingClientRect().bottom)([...document.querySelectorAll('#manage-answer-evidence a')])"), true);
    }
    if (id === 'fee-tiers') {
      // The question goes to Follow the fees. The link names the lesson and opens the fee view at the starting price, where both ranges earn.
      assert.equal(await evaluate("document.querySelector('#manage-answer-evidence h4').textContent"), 'Look closer');
      const [[label, href, target, rel]] = JSON.parse(await evaluate("JSON.stringify([...document.querySelectorAll('#manage-answer-evidence a')].map(a=>[a.textContent,a.href,a.target,a.rel]))"));
      const url = new URL(href), params = new URLSearchParams(url.hash.slice(1));
      assert.deepEqual([label, url.search, target], ['Double the other liquidity in the lab ↗', '?from=fee-tiers', '_blank']); assert.match(rel, /noopener/);
      assert.deepEqual(['width', 'capital', 'start', 'price', 'a', 'b'].map(key => params.get(key)), ['cl-width-fees-v2', '5000', '2000', '2000', '20', '100']);
    }
    if (id === 'range-management') {
      // The way back up, price by price: when each claim sells its ETH.
      assert.match(await text('manage-answer-evidence'), /^The way back up/);
      assert.equal(await evaluate("document.getElementById('path-scene-price').value"), '1400');
      const row = async () => [await text('path-scene-holds-left'), await text('path-scene-worth-left'), await text('path-scene-holds-moved'), await text('path-scene-worth-moved')];
      assert.deepEqual(await row(), ['Holds: 2.5709 ETH', 'Worth: $3,599.29', 'Holds: 1.2176 ETH + 1,879.67 USDC', 'Worth: $3,584.28']);
      const steps = [['Moved: last ETH sold · $1,540', ['Holds: 2.5709 ETH', 'Worth: $3,959.21', 'Holds: 3,667.48 USDC', 'Worth: $3,667.48']],
        ['Left alone: trades again · $1,800', ['Holds: 2.5709 ETH', 'Worth: $4,627.65', 'Holds: 3,667.48 USDC', 'Worth: $3,667.48']],
        ['Back · $2,000', ['Holds: 1.1889 ETH + 2,622.10 USDC', 'Worth: $5,000.00', 'Holds: 3,667.48 USDC', 'Worth: $3,667.48']],
        ['The move · $1,400', ['Holds: 2.5709 ETH', 'Worth: $3,599.29', 'Holds: 1.2176 ETH + 1,879.67 USDC', 'Worth: $3,584.28']]];
      for (const [label, expected] of steps) {
        await evaluate(`[...document.querySelectorAll('#manage-answer-evidence .scene-shortcut')].find(button=>button.textContent===${JSON.stringify(label)}).click()`);
        assert.deepEqual(await row(), expected, label);
      }
      assert.deepEqual([await text('path-scene-left'), await text('path-scene-moved')], ['Outside range', 'Inside range']);
      const [label, href] = JSON.parse(await evaluate("JSON.stringify([...document.querySelectorAll('#manage-answer-evidence a')].map(a=>[a.textContent,a.href])[0])"));
      assert.equal(label, 'Try the moved range in the lab ↗');
      const linked = new URLSearchParams(new URL(href).hash.slice(1));
      assert.deepEqual(['start', 'future', 'lower', 'upper', 'investment'].map(key => linked.get(key)), ['1400', '1400', '1260', '1540', '3584.28']);
      assert.match(await text('manage-answer-evidence'), /The lab compares it with holding its own tokens from \$1,400, not with the claim left alone\.$/);
      // The figure for the prediction is still the one above; the two do not share a slider.
      assert.equal(await evaluate("document.querySelectorAll('#range-scene-price, #path-scene-price').length"), 2);
    }

    // Reading on changes nothing saved.
    const saved = await evaluate(`localStorage.getItem('${KEY}')`);
    const order = await evaluate("Array.from(document.querySelectorAll('input[name=manage-application]')).map(input=>input.value).join(',')");
    await evaluate("document.querySelector('#manage-deeper summary').click()");
    assert.equal(await evaluate(`localStorage.getItem('${KEY}')`), saved, 'Reading cannot change answers or completion.');
    assert.ok(await evaluate("document.querySelectorAll('#manage-deeper-copy p').length") >= 3);
    assert.equal(await evaluate("Array.from(document.querySelectorAll('#manage-sources a')).every(a=>(a.href.startsWith('https:')||a.origin===location.origin)&&a.target==='_blank'&&a.rel.includes('noopener'))"), true);
    assert.deepEqual(Object.keys(JSON.parse(saved).drafts[id]).sort(), ['application', 'choiceSeed', 'prediction', 'questionRevisions', 'revealed']);

    // A reload restores the finished lesson as it was.
    await reload();
    assert.equal(await text('manage-feedback-title'), 'Lesson ' + lesson.number + ' done.');
    assert.equal(await evaluate("Array.from(document.querySelectorAll('input[name=manage-application]')).map(input=>input.value).join(',')"), order);
    assert.equal(await evaluate("document.querySelector('input[name=manage-application]:checked').value"), lesson.right);
    assert.equal(await evaluate("document.getElementById('manage-prediction-feedback').dataset.state"), 'match');
    assert.equal(await hidden('manage-answer-evidence'), false);
    await evaluate("document.querySelector('[data-management-id=" + id + "]').click()");
    assert.equal(await belowTopbar('manage-title'), true);
  }
  assert.equal(await text('manage-progress-count'), '3 of 3 done'); assert.equal(await evaluate("document.getElementById('manage-next').getAttribute('href')"), 'where-fees-go');
  assert.equal(await evaluate("[...document.querySelectorAll('[data-management-id] .learn-step-state')].map(state=>state.textContent).join('|')"), 'Done|Done|Done');
  assert.equal(await evaluate('JSON.stringify(' + JSON.stringify(keys) + '.map(key=>localStorage.getItem(key)))'), before, 'Range lessons preserve all older progress and saved work.');

  // Trying a lesson again clears its answers and keeps it finished.
  await click('manage-fresh');
  assert.equal(await hidden('manage-observe') && await hidden('manage-assessment'), true);
  assert.equal(await evaluate("document.querySelectorAll('#learn-management input:checked').length"), 0);
  assert.equal(await text('manage-progress-count'), '3 of 3 done');
  assert.equal(await evaluate('document.activeElement.id'), 'manage-title');

  // Answers saved under the old questions are cleared; finished lessons stay finished.
  await evaluate(`(() => {const progress=JSON.parse(localStorage.getItem('${KEY}'));
    progress.drafts['range-width']={variant:1,prediction:'wide',reason:'bounds',application:'wide-mix',revealed:true,choiceSeed:41,questionRevisions:{prediction:1,reason:1,application:3}};
    progress.drafts['fee-tiers']={variant:1,prediction:'active-volume',reason:'active-swaps',application:'smaller-share',revealed:true,choiceSeed:7,questionRevisions:{prediction:2,reason:2,application:4}};
    localStorage.setItem('${KEY}',JSON.stringify(progress));})()`);
  for (const id of ['range-width', 'fee-tiers']) {
    await navigate(base + lessonAddress('learn.html#manage=' + id));
    assert.equal(await evaluate("document.querySelectorAll('#learn-management input:checked').length"), 0, id);
    assert.equal(await hidden('manage-observe') && await hidden('manage-assessment'), true, id);
    assert.equal(await text('manage-prediction-feedback'), '', id);
  }
  assert.equal(await text('manage-progress-count'), '3 of 3 done');
  await choose('manage-prediction', 'pool-a');
  await evaluate("document.querySelector('#manage-scene .scene-prediction-show').click()");
  await choose('manage-application', 'less'); await click('manage-check');
  assert.equal(await text('manage-feedback-title'), 'Lesson 2 done.');

  // A full or blocked store leaves the lesson usable and the saved copy alone.
  await navigate(base + 'out-of-range');
  const stored = await evaluate(`localStorage.getItem('${KEY}')`);
  await evaluate("Storage.prototype.setItem=function(){throw new DOMException('Full','QuotaExceededError')}");
  await choose('manage-prediction', 'with-eth'); await evaluate("document.querySelector('#manage-scene .scene-prediction-show').click()");
  assert.match(await text('learn-storage'), /Saving is unavailable/);
  assert.equal(await evaluate(`localStorage.getItem('${KEY}')`), stored);
  await navigate(base + 'learn.html#manage=fee-tiers&applied=fees-over-time');
  assert.equal(await evaluate("!document.getElementById('learn-management').hidden&&document.getElementById('learn-applied').hidden&&document.getElementById('learn-essential').hidden"), true, 'A link that names no lesson leads to the last one.');
  assert.equal(await evaluate("document.getElementById('learn-route-note').checkVisibility()"), true);
  await navigate(base + 'liquidity.html');
  console.log('PASS: range-choice chapter, one case per lesson, a prediction with its outcome and note, one question with feedback beside the answer, figures and lab links with the answer, the way back up price by price, restoration, retired answers and independent/full storage');
}

export async function checkMobileManagementLearning({ evaluate, click, text, navigate, base, call }) {
  const fits = selector => evaluate(`(()=>{const n=document.querySelector('${selector}'),r=n.getBoundingClientRect();return n.checkVisibility()&&r.left>=0&&r.right<=innerWidth})()`);
  const noOverflow = async label => assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'), true, label);
  const reveal = () => evaluate("document.querySelector('#manage-scene .scene-prediction-show').click()");
  const answer = async value => { await evaluate(`document.querySelector('input[name=manage-application][value=${value}]').click()`); await click('manage-check'); };
  for (const width of [390, 320]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true });
    await evaluate(`localStorage.removeItem('${KEY}')`);
    await navigate(base + 'range-width');
    assert.equal(await evaluate("document.getElementById('learn-course').open"), false);
    await noOverflow('lesson 1 before the outcome at ' + width);
    await evaluate("document.querySelector('input[name=manage-prediction][value=narrow]').click()"); await reveal();
    assert.equal(await fits('#manage-scene .scene-range-figure') && await fits('#manage-scene .scene-price-control') && await fits('#range-scene-line'), true);
    // Every shortcut stays inside the card, however its label wraps.
    assert.equal(await evaluate("[...document.querySelectorAll('#manage-scene .scene-shortcut')].every(button=>{const r=button.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})"), true);
    await noOverflow('lesson 1 outcome at ' + width);
    await answer('narrow');
    assert.equal(await text('manage-feedback-title'), 'Lesson 1 done.');
    assert.equal(await text('learn-current-chapter'), 'Range choices');
    assert.equal(await text('learn-current-progress'), await text('manage-progress-count'));
    assert.equal(await evaluate('document.activeElement.dataset.check'), 'manage', 'The reader stays with the answer’s feedback.');
    assert.equal(await fits('#manage-answer-evidence'), true);
    await noOverflow('lesson 1 answer at ' + width);

    await evaluate("document.querySelector('#learn-course > summary').click()"); await follow(evaluate, "document.querySelector('[data-management-id=fee-tiers]').click()");
    assert.equal(await evaluate("document.getElementById('learn-course').open"), false); assert.equal(await text('manage-title'), 'Does a higher fee pay you more?');
    assert.equal(await evaluate("document.getElementById('manage-title').getBoundingClientRect().top>=document.querySelector('.topbar').getBoundingClientRect().bottom"), true);
    await reveal();
    assert.equal(await fits('#manage-outcome-evidence'), true);
    assert.equal(await evaluate(`Array.from(document.querySelectorAll('#manage-outcome-evidence dd')).every(element => {
      return Array.from(element.textContent.matchAll(/\\$[\\d,.]+/g)).every(match => {
        const range = document.createRange();
        range.setStart(element.firstChild, match.index);
        range.setEnd(element.firstChild, match.index + match[0].length);
        return range.getClientRects().length === 1;
      });
    })`), true, 'Each currency amount stays on one line.');
    await answer('less');
    assert.equal(await text('manage-feedback-title'), 'Lesson 2 done.');
    await noOverflow('lesson 2 at ' + width);

    await navigate(base + 'out-of-range');
    await reveal();
    assert.equal(await fits('#manage-scene .scene-range-figure') && await fits('#manage-takeaway'), true);
    await answer('cost-only');
    assert.equal(await fits('#manage-answer-evidence') && await fits('#manage-answer-evidence .scene-range-figure') && await fits('#manage-answer-evidence .scene-price-control'), true);
    assert.equal(await evaluate("[...document.querySelectorAll('#manage-answer-evidence .scene-shortcut, #manage-answer-evidence .scene-range-bound-label')].every(node=>{const r=node.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})"), true);
    await noOverflow('lesson 3 wrong answer at ' + width);
    await answer('far-ahead');
    assert.equal(await text('manage-feedback-title'), 'Lesson 3 done.');
    await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
    await noOverflow('lesson 3 at ' + width);

    await evaluate("document.querySelector('#learn-course > summary').click()");
    await follow(evaluate, "document.querySelector('[data-applied-id=fees-over-time]').click()");
    assert.equal(await evaluate("document.getElementById('learn-management').hidden&&!document.getElementById('learn-applied').hidden"), true);
    await follow(evaluate, "document.querySelector('.learn-entry-links a[href=\"price-impact\"]').click()");
    assert.equal(await evaluate("document.getElementById('learn-management').hidden&&!document.getElementById('learn-essential').hidden"), true);
  }
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await navigate(base + 'liquidity.html');
  console.log('PASS: range-choice lessons on phones: each figure, outcome panel and answer figure inside the screen, focus on the answer’s feedback, chapter switching and no overflow at 390px/320px');
}
