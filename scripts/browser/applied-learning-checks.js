import { follow } from './follow.js';
import { lessonAddress } from '../../public/lib/lesson-pages.js';
import assert from 'node:assert/strict';

// The three recorded-case lessons: two real claims, one prediction and one question each.
const LESSONS = [
  { id: 'fees-over-time', number: 1, title: 'Where do the fees go?', short: 'Where the fees go', scene: 'The claim over 83 minutes', position: '#1382030', checks: 9,
    otherPrediction: 'added', prediction: 'apart', wrong: 'waiting', right: 'same',
    outcome: /Set apart\. In these 83 minutes the claim earned 0\.1127 USDC and 0\.000897 WETH, worth \$2\.36\./, note: /“Added to the claim” would be true in Uniswap v2\. There fees join the pool/,
    wrongFeedback: /^Not quite — here’s why\.\s*That would be true if waiting fees joined the claim\..*with \$2\.36 of new fees waiting at the last\.$/s,
    rightFeedback: /Both earn the same\. A claim’s share of a swap’s fee comes from its liquidity.*and pay gas to do it\.$/s,
    done: 'You saw a real claim’s fees wait beside it, in tokens, until someone collects them.', next: 'Next: What the claim holds →',
    links: [['See all the fees waiting at the last check ↗', '#example=position-fees'], ['See when the fees were earned ↗', '#historical-case']] },
  { id: 'claim-tokens', number: 2, title: 'What does a real position hold?', short: 'What the claim holds', scene: 'The range and the ETH price', position: '#1375047', checks: 17,
    otherPrediction: 'half', prediction: 'usdc', wrong: 'below', right: 'above',
    outcome: /Almost all USDC: 4,982\.69 USDC and 0\.0149 WETH\. The WETH is \$39\.75 of the claim’s \$5,022\.44\./, note: /“About half and half” would be true near \$1,935, far down inside this range\./,
    wrongFeedback: /its range ends \$11\.73 above the price, and it is 99\.2% USDC\.$/,
    rightFeedback: /Above\. A claim holds WETH for the part of its range above the price and USDC for the part below.*the claim buys the WETH back\.$/s,
    done: 'You saw the price’s place in a range set what a real claim holds.', next: 'Next: Compare with holding →',
    links: [['Try an ETH-only range in the lab ↗', 'lab'], ['Inspect the tokens at the first check ↗', '#historical-case=range-return&check=1']] },
  { id: 'period-vs-holding', number: 3, title: 'Did a real position beat holding?', short: 'Compare with holding', scene: 'The claim against holding', position: '#1375047', checks: 17,
    otherPrediction: 'same', prediction: 'less', wrong: 'stays', right: 'catches',
    outcome: /Less, by \$0\.75\..*Its fees so far are \$0\.23, all earned in the 4 hours 7 minutes ETH spent inside the range\. With them the claim is \$0\.51 behind\./s, note: /“The same”: close\. It is \$0\.75 on \$5,022\./,
    wrongFeedback: /The claim does stay as it was: 5,022\.53 USDC and \$0\.23 of fees\. Holding does not\..*which is now \$0\.12 ahead\.$/s,
    rightFeedback: /It catches up, and goes past: \$0\.12 ahead of holding\..*only because of the \$0\.23 of fees it already had: without them it would still be \$0\.11 behind\.$/s,
    done: 'You saw a real claim fall behind holding, then pass it when ETH fell, thanks to fees it had already earned.', next: 'Try your own range →',
    links: [['Inspect the step from the seventh check to the eighth ↗', '#historical-case=range-return&check=8'], ['What if ETH had fallen 10%? Try it in the lab ↗', 'lab']] },
];
const KEY = 'passiko-applied-liquidity-v1';
const READY = "new Promise((resolve,reject)=>{const end=Date.now()+5000;const check=()=>{if(document.getElementById('learn-applied').getAttribute('aria-busy')==='false')resolve();else if(Date.now()>end)reject(new Error('The recorded case did not open'));else setTimeout(check,25)};check()})";

export async function checkAppliedLearning({ evaluate, click, text, navigate, reload, base, call, nextEvent }) {
  const keys = ['degenerator-learning-liquidity-v1', 'passiko-range-learning-v1', 'defi-sandbox-v1', 'degenerator-pool-snapshot-v1', 'degenerator-v3-position-snapshot-v1', 'degenerator-experiments-v1'];
  const before = await evaluate('JSON.stringify(' + JSON.stringify(keys) + '.map(key=>localStorage.getItem(key)))');
  const choose = (name, value) => evaluate(`document.querySelector('input[name="${name}"][value="${value}"]').click()`);
  const hidden = id => evaluate(`document.getElementById('${id}').hidden`);
  const shown = selector => evaluate(`document.querySelector('${selector}')?.checkVisibility() === true`);
  const slide = (id, value) => evaluate(`{const slider=document.getElementById('${id}');slider.value='${value}';slider.dispatchEvent(new Event('input',{bubbles:true}));}`);
  // A line beside the hidden copies that keep its room is read without them.
  const tiles = id => evaluate(`JSON.stringify([...document.querySelectorAll('#${id} .learn-metric')].map(tile=>[...tile.children].map(part=>(part.querySelector(':scope > :not([aria-hidden])')??part).textContent)))`).then(JSON.parse);
  const belowTopbar = id => evaluate(`document.getElementById('${id}').getBoundingClientRect().top>=document.querySelector('.topbar').getBoundingClientRect().bottom`);
  const ready = () => evaluate(READY);
  await evaluate(`localStorage.removeItem('${KEY}')`);
  for (const lesson of LESSONS) {
    const { id } = lesson, chart = id !== 'claim-tokens';
    await navigate(base + lessonAddress('learn.html#applied=' + id)); await ready();
    assert.equal(await evaluate("document.getElementById('learn-essential').hidden&&document.getElementById('learn-management').hidden&&!document.getElementById('learn-applied').hidden"), true);
    assert.equal(await evaluate("document.querySelectorAll('[data-lesson-id][aria-current=step],[data-management-id][aria-current=step]').length"), 0);
    assert.equal(await evaluate("document.querySelector('[data-applied-id=" + id + "]').getAttribute('aria-current')"), 'step');
    assert.equal(await evaluate("document.getElementById('learn-route-note').hidden"), true);
    assert.equal(await text('applied-number'), 'LESSON ' + lesson.number + ' OF 3');
    assert.equal(await text('applied-title'), lesson.title); assert.equal(await text('applied-scene-title'), lesson.scene);
    assert.equal(await text('learn-page-title'), 'Two real liquidity positions');
    assert.equal(await text('learn-page-subtitle'), 'Two real positions in a Uniswap pool, read from Ethereum: where the fees went, what one held, and how it did against holding.');
    assert.equal(await evaluate("document.querySelector('#learn-applied .learn-level').textContent"), 'Uniswap v3 · Recorded case');
    assert.equal(await evaluate("document.querySelector('#learn-applied .small-badge').textContent"), 'Checked historical record');
    assert.equal(await text('applied-load-status'), ''); assert.equal(await hidden('applied-retry'), true);
    assert.match(await text('applied-source'), new RegExp('^Uniswap v3 position ' + lesson.position + ' · Ethereum WETH/USDC 0\\.30% · ' + lesson.checks + ' checks over \\d+h \\d+m · blocks \\d+–\\d+$'));
    assert.match(await text('applied-setup'), /^The recorded claim/);
    // One layout for the chapter: no numbered parts, no second question, no panel above the question, no number to type.
    for (const gone of ['applied-reasons', 'applied-reason-evidence', 'applied-collection-evidence', 'applied-price-evidence', 'applied-application-evidence', 'applied-pitfall', 'applied-takeaway',
      'applied-explanation', 'applied-comparison', 'applied-milestones', 'applied-interval', 'applied-explore', 'applied-inspect', 'applied-cost-example', 'applied-restart'])
      assert.equal(await evaluate(`document.getElementById('${gone}')`), null, gone);
    assert.equal(await evaluate("document.querySelectorAll('#learn-applied input[data-number], #learn-applied .applied-primer').length"), 0);
    assert.equal(await evaluate("document.querySelectorAll('#applied-assessment-form fieldset').length"), 1);
    assert.doesNotMatch(await evaluate("document.getElementById('learn-applied').textContent"), /01 · PREDICT|02 · OBSERVE|03 · CHECK|exercise|checkpoint|principal|Record validated/i);

    // Before the outcome the figure cannot answer the prediction.
    assert.equal(await hidden('applied-observe') && await hidden('applied-assessment'), true);
    assert.equal(await text('applied-prediction-feedback'), '');
    assert.equal(await evaluate("document.querySelectorAll('#applied-scene .scene-prediction-show').length"), 1, 'One reveal control');
    if (chart) {
      assert.equal(await evaluate("document.querySelectorAll('#applied-chart .period-sample').length"), lesson.checks, 'ETH’s price at every check is on show from the start.');
      assert.equal(await evaluate("document.querySelectorAll('#applied-chart .period-sample[data-selected=true]').length"), 0);
      assert.equal(await evaluate("document.getElementById('applied-chart').viewBox.baseVal.width"), 620, 'A wide page keeps the wide canvas.');
      assert.equal(await shown('#applied-slider') || await shown('#applied-tiles') || await shown('#applied-note'), false, 'The slider and the tiles come with the outcome.');
      assert.match(await evaluate("document.querySelector('#applied-scene figcaption').textContent"), /^Each dot is ETH’s price in the pool at one check\. The line between two dots is not the price’s path\./);
    } else {
      assert.equal(await evaluate("document.querySelector('#applied-scene .applied-start-track').checkVisibility()"), true, 'The range and the price are drawn before the prediction.');
      assert.equal(await evaluate("document.querySelector('#applied-scene .applied-start-figure figcaption').textContent"), 'ETH at the first check: $2,664.08');
      assert.equal(await evaluate("document.querySelector('#applied-scene .applied-start-key').textContent"), 'Band: the claim’s range. Marker: ETH at the first check.');
      assert.equal(await shown('#applied-checks') || await shown('#applied-note'), false, 'What the claim held is the outcome.');
      assert.equal(await evaluate("document.getElementById('applied-chart')"), null);
    }

    // A different prediction gets the outcome and a note on what it would need to be true.
    await choose('applied-prediction', lesson.otherPrediction);
    await evaluate("document.querySelector('#applied-scene .scene-prediction-show').click()");
    assert.equal(await evaluate("document.getElementById('applied-prediction-feedback').dataset.state"), 'different');
    const outcome = await text('applied-prediction-feedback');
    assert.match(outcome, /^The result differs from your prediction\./); assert.match(outcome, lesson.outcome); assert.match(outcome, lesson.note);
    assert.equal(await hidden('applied-observe') || await hidden('applied-assessment'), false);
    assert.equal(await belowTopbar('applied-prediction-feedback'), true);
    assert.equal(await evaluate('document.activeElement.id'), 'applied-prediction-feedback');

    if (id === 'fees-over-time') {
      assert.equal(await evaluate("document.getElementById('applied-slider').max+'|'+document.getElementById('applied-slider').value"), '8|8');
      assert.equal(await text('applied-current'), 'Check 9 of 9 · 1h 23m 12s in · ETH $2,503.22'); assert.equal(await text('applied-state'), 'Inside its range');
      assert.deepEqual(await tiles('applied-tiles'), [['The claim', '10.6231 WETH + 21,196.37 USDC', 'Worth $47,788.39'],
        ['Waiting to be collected', 'Since the first check: 0.1127 USDC + 0.000897 WETH, $2.36', 'From before it: 0.4119 USDC + 0.001158 WETH']]);
      assert.equal(await text('applied-note'), 'At the second and third checks, 20 minutes in, the claim had earned nothing. By the fourth, ten minutes later, it had earned $2.12 of its $2.36. Fees come with trades, not with time.');
      // The checks behind that line: nothing at the third, most of it by the fourth.
      await slide('applied-slider', 2);
      assert.equal(await text('applied-current'), 'Check 3 of 9 · 20m 36s in · ETH $2,503.75');
      assert.equal((await tiles('applied-tiles'))[1][1], 'Since the first check: 0.0000 USDC + 0.000000 WETH, $0.00');
      await slide('applied-slider', 3);
      assert.match((await tiles('applied-tiles'))[1][1], /, \$2\.12$/);
      await slide('applied-slider', 0);
      assert.equal(await text('applied-current'), 'Check 1 of 9 · ETH $2,503.75');
      assert.deepEqual((await tiles('applied-tiles'))[0], ['The claim', '10.2835 WETH + 22,046.66 USDC', 'Worth $47,793.97']);
      assert.equal(await evaluate("document.querySelectorAll('#applied-chart .period-sample[data-selected=true]').length"), 1);
    }
    if (id === 'claim-tokens') {
      const rows = JSON.parse(await evaluate("JSON.stringify([...document.querySelectorAll('#applied-checks tr')].map(row=>[...row.children].map(cell=>cell.textContent)))"));
      assert.deepEqual(rows, [['Check', 'ETH', 'Against the range', 'The claim holds'], ['1', '$2,664.08', 'inside', '4,982.69 USDC + 0.0149 WETH'],
        ['2', '$2,660.33', 'inside', '4,969.94 USDC + 0.0197 WETH'], ['3', '$2,682.16', 'above', '5,022.53 USDC']]);
      assert.equal(await shown('#applied-checks'), true);
      assert.equal(await text('applied-note'), 'ETH slipped $3.75 and the claim bought a little WETH. Then ETH rose past the upper end, and the claim sold all of it.');
    }
    if (id === 'period-vs-holding') {
      // The outcome stands on the seventh check, and the slider goes no further until the question is answered.
      assert.equal(await evaluate("document.getElementById('applied-slider').max+'|'+document.getElementById('applied-slider').value"), '6|6');
      assert.equal(await text('applied-current'), 'Check 7 of 17 · 12h 32m 36s in · ETH $2,719.90'); assert.equal(await text('applied-state'), 'Above its range');
      assert.equal(await text('applied-locked'), 'Checks 8 to 17 open with your answer below.'); assert.equal(await shown('#applied-locked'), true);
      assert.deepEqual(await tiles('applied-tiles'), [['Holding', '$5,023.27', '4,982.69 USDC + 0.0149 WETH in a wallet'],
        ['The claim with its fees', '$5,022.76', '5,022.53 USDC + $0.23 of fees'], ['The claim against holding', '$0.51 behind', 'Before fees: $0.75 behind']]);
      await slide('applied-slider', 9);
      assert.equal(await evaluate("document.getElementById('applied-slider').value"), '6', 'The later checks hold the answer.');
      await slide('applied-slider', 0);
      assert.deepEqual((await tiles('applied-tiles')).map(tile => tile[1]), ['$5,022.44', '$5,022.44', 'Level']);
      await slide('applied-slider', 6);
      assert.doesNotMatch(await evaluate("document.getElementById('applied-activity').textContent"), /\$0\.12|2,677\.18|ahead of holding(?<!never ahead of holding)/);
    }

    // Changing the prediction keeps the outcome and the chosen check.
    const explored = chart ? await evaluate("document.getElementById('applied-slider').value") : null;
    await choose('applied-prediction', lesson.prediction);
    assert.equal(await evaluate("document.getElementById('applied-prediction-feedback').dataset.state"), 'match');
    assert.match(await text('applied-prediction-feedback'), /^Your prediction matches\./);
    assert.doesNotMatch(await text('applied-prediction-feedback'), /would be true|“The same”: close/);
    if (chart) assert.equal(await evaluate("document.getElementById('applied-slider').value"), explored);

    // One question follows. Its own feedback says whether the answer is right; the box below only marks the lesson done.
    assert.equal(await text('applied-check-title'), 'Apply the idea'); assert.equal(await text('applied-check'), 'Check answer →');
    await click('applied-check');
    assert.equal(await evaluate("document.getElementById('applied-applications-feedback').dataset.state"), 'unanswered');
    assert.equal(await hidden('applied-feedback'), true); assert.equal(await hidden('applied-answer-evidence'), true);
    await choose('applied-application', lesson.wrong); await click('applied-check');
    assert.equal(await evaluate("document.getElementById('applied-applications-feedback').dataset.state"), 'different');
    assert.match(await text('applied-applications-feedback'), lesson.wrongFeedback);
    assert.equal(await hidden('applied-feedback'), true); assert.equal(await hidden('applied-continue'), true);
    assert.equal(await evaluate('document.activeElement.dataset.check'), 'applied', 'The reader stays with the answer’s feedback.');
    assert.equal(await hidden('applied-answer-evidence'), false, 'The links, and the figure that holds the answer, follow any checked answer.');
    // A new choice clears the feedback and what came with it.
    await choose('applied-application', lesson.right);
    assert.equal(await hidden('applied-answer-evidence'), true);
    await click('applied-check');
    assert.equal(await evaluate("document.getElementById('applied-applications-feedback').dataset.state"), 'match');
    assert.match(await text('applied-applications-feedback'), lesson.rightFeedback);
    assert.equal(await hidden('applied-feedback') || await hidden('applied-continue'), false);
    assert.equal(await text('applied-feedback-title'), 'Lesson ' + lesson.number + ' done.');
    assert.equal(await text('applied-feedback-copy'), lesson.done);
    assert.equal(await text('applied-next'), lesson.next);
    assert.equal(await hidden('applied-reflection'), id !== 'period-vs-holding');
    assert.equal(await evaluate('document.activeElement.dataset.check'), 'applied');

    // With the answer: each link says what it opens. Inspect opens at the check the lesson is about.
    const links = JSON.parse(await evaluate("JSON.stringify([...document.querySelectorAll('#applied-answer-evidence a')].map(a=>[a.textContent,a.href,a.target,a.rel]))"));
    assert.deepEqual(links.map(link => link[0]), lesson.links.map(link => link[0]));
    assert.equal(await evaluate("document.querySelector('#applied-answer-evidence h4').textContent"), id === 'period-vs-holding' ? 'All seventeen checks' : 'Look closer');
    for (const [, href, target, rel] of links) { assert.equal(new URL(href).pathname.endsWith('/liquidity.html'), true); assert.equal(target, '_blank'); assert.match(rel, /noopener/); }
    const labIndex = lesson.links.findIndex(link => link[1] === 'lab'), labURL = labIndex < 0 ? null : new URL(links[labIndex][1]);
    for (const [index, [, hash]] of lesson.links.entries()) if (index !== labIndex) assert.equal(new URL(links[index][1]).hash, hash);
    const lab = labURL && new URLSearchParams(labURL.hash.slice(1));
    if (lab) { assert.deepEqual(['scenario', 'fees', 'fullfees'].map(key => lab.get(key)), ['cl-range-v1', '0', '0']); assert.equal(lab.get('start'), lab.get('future')); }
    // Both examples are separate from personal setups. Only the third lesson also asks a question.
    if (labURL) assert.equal(labURL.search, '?from=' + id);
    assert.equal(await evaluate("(([a,b])=>b.getBoundingClientRect().top>=a.getBoundingClientRect().bottom)([...document.querySelectorAll('#applied-answer-evidence a')])"), true, 'Two separate lines, not one run of text.');
    if (id === 'claim-tokens') {
      // One ETH, all of it in a range above the price.
      assert.deepEqual(['lower', 'upper'].map(key => lab.get(key)), ['2700', '3000']); assert.equal(lab.get('investment'), lab.get('start')); assert.equal(Number(lab.get('start')).toFixed(2), '2664.08');
    }
    if (id === 'period-vs-holding') {
      // All seventeen checks open, in the figure above and in the one under the answer, which starts on the eighth.
      assert.equal(await evaluate("document.getElementById('applied-slider').max"), '16'); assert.equal(await shown('#applied-locked'), false);
      assert.equal(await evaluate("document.getElementById('applied-answer-slider').max+'|'+document.getElementById('applied-answer-slider').value"), '16|7');
      assert.equal(await text('applied-answer-current'), 'Check 8 of 17 · 14h 38m in · ETH $2,677.18'); assert.equal(await text('applied-answer-state'), 'Above its range');
      assert.deepEqual(await tiles('applied-answer-tiles'), [['Holding', '$5,022.63', '4,982.69 USDC + 0.0149 WETH in a wallet'],
        ['The claim with its fees', '$5,022.76', '5,022.53 USDC + $0.23 of fees'], ['The claim against holding', '$0.12 ahead', 'Before fees: $0.11 behind']]);
      assert.equal(await evaluate("document.querySelectorAll('#applied-answer-chart .applied-marked-check').length"), 2, 'The eighth and ninth checks are marked on the chart.');
      assert.equal(await text('applied-answer-note'), 'At the eighth and ninth checks ETH was above the range both times. In between, the claim spent 45 minutes 24 seconds inside it and earned $0.02. ETH ended $10.65 higher, and that put holding a cent ahead again. The line between two dots is not the price’s path.');
      assert.equal(await evaluate("document.querySelector('#applied-answer-evidence .learn-question-closing').textContent"),
        'Over the whole 33 hours the claim ends $0.28 behind holding before fees. Its fees are $0.45, so it ends $0.17 ahead, before costs. Eighteen cents of costs would have put it behind. The record holds no costs, so what the owner paid is not known.');
      for (const [check, state, gap, beforeFees] of [[8, 'Above its range', '$0.01 behind', 'Before fees: $0.27 behind'], [12, 'Inside its range', '$0.23 ahead', 'Before fees: $0.05 behind'],
        [14, 'Inside its range', '$0.35 ahead', 'Before fees: level'], [16, 'Above its range', '$0.17 ahead', 'Before fees: $0.28 behind']]) {
        await slide('applied-answer-slider', check);
        assert.equal(await text('applied-answer-state'), state, String(check));
        assert.deepEqual((await tiles('applied-answer-tiles'))[2].slice(1), [gap, beforeFees], String(check));
      }
      // The two figures do not share a slider.
      assert.equal(await evaluate("document.getElementById('applied-slider').value"), '6');
      assert.equal(lab.get('lower').slice(0, 7) + '|' + lab.get('upper').slice(0, 7), '1399.73|2675.81');
    }

    // Reading on changes nothing saved.
    const saved = await evaluate(`localStorage.getItem('${KEY}')`);
    const order = await evaluate("Array.from(document.querySelectorAll('input[name=applied-application]')).map(input=>input.value).join(',')");
    await evaluate("document.querySelector('#applied-deeper summary').click()");
    assert.equal(await evaluate(`localStorage.getItem('${KEY}')`), saved, 'Reading cannot change answers or completion.');
    assert.equal(await evaluate("document.querySelectorAll('#applied-deeper-copy p').length"), id === 'fees-over-time' ? 3 : id === 'claim-tokens' ? 1 : 4);
    assert.match(await text('applied-deeper-copy'), /The record starts at its first check\./);
    assert.match(await text('applied-accounting'), /^At check \d+ the claim holds [\d.]+ USDC \+ [\d.]+ WETH\. Holding: .*Fees since the first check: /);
    assert.match(await text('applied-evidence'), new RegExp('Position' + lesson.position + ' · Ethereum WETH/USDC · Uniswap v3 0\\.3%.*Block hash0x[0-9a-f]{64}.*Independent fee check', 's'));
    assert.equal(await evaluate("Array.from(document.querySelectorAll('#applied-sources a')).every(a=>a.href.startsWith('https:')&&a.target==='_blank'&&a.rel.includes('noopener'))"), true);
    assert.ok(await evaluate("document.querySelectorAll('#applied-sources a').length") >= 4);
    assert.deepEqual(Object.keys(JSON.parse(saved).drafts[id]).sort(), ['application', 'checkpoint', 'choiceSeed', 'prediction', 'questionRevisions', 'revealed']);

    // A reload restores the finished lesson as it was.
    await reload(); await ready();
    assert.equal(await text('applied-feedback-title'), 'Lesson ' + lesson.number + ' done.');
    assert.equal(await evaluate("Array.from(document.querySelectorAll('input[name=applied-application]')).map(input=>input.value).join(',')"), order);
    assert.equal(await evaluate("document.querySelector('input[name=applied-application]:checked').value"), lesson.right);
    assert.equal(await evaluate("document.getElementById('applied-prediction-feedback').dataset.state"), 'match');
    assert.equal(await hidden('applied-answer-evidence'), false);
    await evaluate("document.querySelector('[data-applied-id=" + id + "]').click()");
    assert.equal(await belowTopbar('applied-title'), true);
  }
  assert.equal(await text('applied-progress-count'), '3 of 3 done'); assert.equal(await evaluate("document.getElementById('applied-next').getAttribute('href')"), 'liquidity.html#range-lab');
  assert.equal(await evaluate("[...document.querySelectorAll('[data-applied-id] .learn-step-state')].map(state=>state.textContent).join('|')"), 'Done|Done|Done');
  assert.equal(await evaluate("[...document.querySelectorAll('[data-applied-id] strong')].map(name=>name.textContent).join('|')"), LESSONS.map(lesson => lesson.short).join('|'));
  assert.equal(await text('applied-course-title'), 'Two real liquidity positions');
  assert.equal(await evaluate('JSON.stringify(' + JSON.stringify(keys) + '.map(key=>localStorage.getItem(key)))'), before, 'Recorded-case lessons preserve all other progress and saved work.');

  // Trying a lesson again clears its answers and keeps it finished.
  await click('applied-fresh'); await ready();
  assert.equal(await hidden('applied-observe') && await hidden('applied-assessment'), true);
  assert.equal(await evaluate("document.querySelectorAll('#learn-applied input:checked').length"), 0);
  assert.equal(await text('applied-progress-count'), '3 of 3 done');
  assert.equal(await evaluate('document.activeElement.id'), 'applied-title');

  // Lesson 2's old address opens the lesson that replaced it, under its new address.
  await navigate(base + 'learn.html#applied=between-samples'); await ready();
  assert.equal(await evaluate('location.pathname + location.hash'), '/what-a-position-holds'); assert.equal(await text('applied-title'), 'What does a real position hold?');
  assert.equal(await evaluate("document.querySelector('[data-applied-id=claim-tokens]').getAttribute('aria-current')"), 'step');

  // Answers saved under the old questions are cleared; finished lessons stay finished, lesson 2 under its new name.
  await evaluate(`localStorage.setItem('${KEY}',JSON.stringify({version:1,completed:['fees-over-time','between-samples'],drafts:{
    'fees-over-time':{prediction:'earned',answer:'2.36',reason:'growth',application:'same',revealed:true,checkpoint:3,choiceSeed:12,questionRevisions:{prediction:1,reason:1,application:1}},
    'between-samples':{prediction:'possible',reason:'returned',application:'edge-placement',revealed:true,checkpoint:8,choiceSeed:5,questionRevisions:{prediction:1,reason:2,application:6}},
    'period-vs-holding':{prediction:'two-values',reason:'price-returned',application:'smaller-lead',revealed:true,checkpoint:16,choiceSeed:9,questionRevisions:{prediction:2,reason:4,application:3}}}}))`);
  for (const id of ['fees-over-time', 'claim-tokens', 'period-vs-holding']) {
    await navigate(base + lessonAddress('learn.html#applied=' + id)); await ready();
    assert.equal(await evaluate("document.querySelectorAll('#learn-applied input:checked').length"), 0, id);
    assert.equal(await hidden('applied-observe') && await hidden('applied-assessment'), true, id);
    assert.equal(await text('applied-prediction-feedback'), '', id);
  }
  assert.equal(await text('applied-progress-count'), '2 of 3 done');
  assert.equal(await evaluate("[...document.querySelectorAll('[data-applied-id] .learn-step-state')].map(state=>state.textContent).join('|')"), 'Done|Done|Now exploring');
  await choose('applied-prediction', 'less');
  await evaluate("document.querySelector('#applied-scene .scene-prediction-show').click()");
  await choose('applied-application', 'catches'); await click('applied-check');
  assert.equal(await text('applied-feedback-title'), 'Lesson 3 done.'); assert.equal(await text('applied-progress-count'), '3 of 3 done');

  // A full or blocked store leaves the lesson usable and the saved copy alone.
  await navigate(base + 'where-fees-go'); await ready();
  const stored = await evaluate(`localStorage.getItem('${KEY}')`);
  await evaluate("Storage.prototype.setItem=function(){throw new DOMException('Full','QuotaExceededError')}");
  await choose('applied-prediction', 'apart'); await evaluate("document.querySelector('#applied-scene .scene-prediction-show').click()");
  assert.match(await text('learn-storage'), /Saving is unavailable/);
  assert.equal(await hidden('applied-observe'), false);
  assert.equal(await evaluate(`localStorage.getItem('${KEY}')`), stored);
  await navigate(base + 'learn.html#applied=invalid');
  assert.equal(await evaluate("document.getElementById('learn-essential').hidden&&!document.getElementById('learn-applied').hidden"), true, 'A link that names no lesson leads to the last one.');
  assert.equal(await evaluate("document.getElementById('learn-route-note').checkVisibility()"), true);

  // A record that fails to open says so and offers another try. A slow one does not hold the reader on its lesson.
  try {
    await call('Fetch.enable', { patterns: [{ urlPattern: '*/examples/uniswap-v3-position-*.json', requestStage: 'Request' }] });
    const failed = nextEvent('Fetch.requestPaused'), opening = navigate(base + 'where-fees-go');
    const request = await failed;
    await call('Fetch.failRequest', { requestId: request.requestId, errorReason: 'Failed' }); await opening; await ready();
    assert.match(await text('applied-load-status'), /could not be loaded/); assert.equal(await hidden('applied-retry'), false);
    assert.equal(await hidden('applied-activity') && await hidden('applied-assessment'), true, 'No lesson is shown for a record that did not open.');
    assert.equal(await text('applied-title'), 'Where do the fees go?');
    await call('Fetch.disable');
    await click('applied-retry'); await ready();
    assert.match(await text('applied-source'), /#1382030/); assert.equal(await hidden('applied-retry'), true); assert.equal(await hidden('applied-activity'), false);
    await call('Fetch.enable', { patterns: [{ urlPattern: '*/examples/uniswap-v3-position-*.json', requestStage: 'Request' }] });
    const held = nextEvent('Fetch.requestPaused'), loading = navigate(base + 'where-fees-go');
    await held; await loading;
    const newer = nextEvent('Fetch.requestPaused');
    await follow(evaluate, "document.querySelector('[data-applied-id=claim-tokens]').click()");
    const next = await newer; await call('Fetch.continueRequest', { requestId: next.requestId }); await ready();
    assert.equal(await evaluate('location.pathname'), '/what-a-position-holds'); assert.match(await text('applied-source'), /#1375047/); assert.equal(await text('applied-title'), 'What does a real position hold?');
  } finally { await call('Fetch.disable'); }
  await navigate(base + 'liquidity.html');
  console.log('PASS: recorded-case chapter, one prediction with its outcome and note, one question with feedback beside the answer, the slider held at the seventh check until the answer, all seventeen checks and the lab links with it, restoration, the old address, retired answers, full storage, record retry and leaving a slow record');
}

export async function checkMobileAppliedLearning({ evaluate, click, text, navigate, base, call }) {
  const fits = selector => evaluate(`(()=>{const n=document.querySelector('${selector}'),r=n.getBoundingClientRect();return n.checkVisibility()&&r.left>=0&&r.right<=innerWidth})()`);
  const noOverflow = async label => assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'), true, label);
  const ready = () => evaluate(READY);
  const reveal = () => evaluate("document.querySelector('#applied-scene .scene-prediction-show').click()");
  const answer = async value => { await evaluate(`document.querySelector('input[name=applied-application][value=${value}]').click()`); await click('applied-check'); };
  for (const width of [390, 320]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true });
    await evaluate(`localStorage.removeItem('${KEY}')`);
    await navigate(base + 'where-fees-go'); await ready();
    assert.equal(await evaluate("document.getElementById('learn-course').open"), false);
    assert.equal(await fits('#applied-setup') && await fits('#applied-source') && await fits('#applied-scene .applied-figure'), true);
    await noOverflow('lesson 1 before the outcome at ' + width);
    // A phone draws the chart on its own canvas: it keeps its height, the dots can be told apart, and the labels stay on it.
    const drawn = await evaluate("(()=>{const svg=document.getElementById('applied-chart'),box=svg.getBoundingClientRect(),dots=[...svg.querySelectorAll('.period-sample')].map(d=>d.getBoundingClientRect()),labels=[...svg.querySelectorAll('.chart-label')].map(l=>l.getBoundingClientRect());return {canvas:svg.viewBox.baseVal.width,ratio:box.height/box.width,dot:Math.min(...dots.map(d=>d.width)),inside:[...dots,...labels].every(r=>r.left>=box.left-1&&r.right<=box.right+1),apart:labels[0].right<labels[1].left,font:parseFloat(getComputedStyle(svg.querySelector('.chart-label')).fontSize)*box.width/svg.viewBox.baseVal.width}})()");
    assert.equal(drawn.canvas, 340); assert.ok(drawn.ratio > 0.6, 'The chart keeps its height at ' + width + ': ' + drawn.ratio);
    assert.ok(drawn.dot >= 4.5 && drawn.inside && drawn.apart && drawn.font >= 9.5, JSON.stringify(drawn));
    await evaluate("document.querySelector('input[name=applied-prediction][value=apart]').click()"); await reveal();
    assert.equal(await fits('#applied-slider') && await fits('#applied-tiles') && await fits('#applied-note'), true);
    // The token amounts read as text, one tile under the other, each inside the card.
    assert.equal(await evaluate("[...document.querySelectorAll('#applied-tiles .learn-metric strong')].every(value=>{const r=value.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&getComputedStyle(value).textAlign!=='right'})"), true);
    assert.equal(await evaluate("(([a,b])=>b.getBoundingClientRect().top>=a.getBoundingClientRect().bottom)([...document.querySelectorAll('#applied-tiles .learn-metric')])"), true);
    await noOverflow('lesson 1 outcome at ' + width);
    await answer('same');
    assert.equal(await text('applied-feedback-title'), 'Lesson 1 done.');
    assert.equal(await text('learn-current-chapter'), 'Real positions');
    assert.equal(await text('learn-current-progress'), await text('applied-progress-count'));
    assert.equal(await evaluate('document.activeElement.dataset.check'), 'applied', 'The reader stays with the answer’s feedback.');
    assert.equal(await fits('#applied-answer-evidence'), true);
    await noOverflow('lesson 1 answer at ' + width);

    await evaluate("document.querySelector('#learn-course > summary').click()"); await follow(evaluate, "document.querySelector('[data-applied-id=claim-tokens]').click()"); await ready();
    assert.equal(await evaluate("document.getElementById('learn-course').open"), false); assert.equal(await text('applied-title'), 'What does a real position hold?');
    assert.equal(await evaluate("document.getElementById('applied-title').getBoundingClientRect().top>=document.querySelector('.topbar').getBoundingClientRect().bottom"), true);
    assert.equal(await fits('#applied-scene .applied-start-figure'), true);
    // Both ends of the range keep their labels inside the screen.
    assert.equal(await evaluate("[...document.querySelectorAll('#applied-scene .scene-range-bound-label')].every(label=>{const r=label.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})"), true);
    await reveal();
    assert.equal(await fits('#applied-checks') && await fits('#applied-note'), true);
    // On a phone each check is a small block: every amount on one line, with its label beside it.
    assert.equal(await evaluate(`[...document.querySelectorAll('#applied-checks td')].every(cell => { const range = document.createRange(); range.selectNodeContents(cell); const r = cell.getBoundingClientRect();
      return range.getClientRects().length === 1 && r.left >= 0 && r.right <= innerWidth && getComputedStyle(cell, '::before').content === JSON.stringify(cell.dataset.label); })`), true);
    await answer('above');
    assert.equal(await text('applied-feedback-title'), 'Lesson 2 done.');
    assert.equal(await fits('#applied-answer-evidence'), true);
    await noOverflow('lesson 2 at ' + width);

    await navigate(base + 'position-vs-holding'); await ready();
    await evaluate("document.querySelector('input[name=applied-prediction][value=less]').click()"); await reveal();
    assert.equal(await fits('#applied-scene .applied-figure') && await fits('#applied-slider') && await fits('#applied-tiles') && await fits('#applied-locked'), true);
    await noOverflow('lesson 3 outcome at ' + width);
    await answer('stays');
    assert.equal(await fits('#applied-answer-evidence') && await fits('#applied-answer-evidence .applied-figure') && await fits('#applied-answer-slider') && await fits('#applied-answer-tiles')
      && await fits('#applied-answer-note') && await fits('#applied-answer-evidence .learn-question-closing'), true);
    await noOverflow('lesson 3 wrong answer at ' + width);
    await answer('catches');
    assert.equal(await text('applied-feedback-title'), 'Lesson 3 done.');
    assert.equal(await fits('#applied-next') && await fits('#applied-reflection'), true);
    await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
    await noOverflow('lesson 3 at ' + width);

    await evaluate("document.querySelector('#learn-course > summary').click()");
    await follow(evaluate, "document.querySelector('[data-management-id=range-width]').click()");
    assert.equal(await evaluate("document.getElementById('learn-applied').hidden&&!document.getElementById('learn-management').hidden"), true);
    await follow(evaluate, "document.querySelector('.learn-entry-links a[href=\"where-fees-go\"]').click()"); await ready();
    assert.equal(await evaluate("document.getElementById('learn-management').hidden&&!document.getElementById('learn-applied').hidden"), true);
  }
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }); await navigate(base + 'liquidity.html');
  console.log('PASS: recorded-case lessons on phones: each figure, tile, table and answer figure inside the screen, focus on the answer’s feedback, chapter switching and no overflow at 390px/320px');
}
