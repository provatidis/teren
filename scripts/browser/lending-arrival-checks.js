import assert from 'node:assert/strict';
import { fontWidth } from './font-width.js';

// Every lesson link into the three lending labs: where it lands, the question it brings, and what stays in the address.
const NOTE = 'Opens the lesson’s starting balances and conditions in a separate tab.';
const LESSONS = [
  { route: 'lesson=supply', first: { place: '#loan-accrual', heading: 'What time adds' },
    answer: { text: 'See the halved price in the lab ↗', title: 'See it in the lab', note: 'Opens the 5.1 ETH with collateral on, nothing borrowed and ETH at $1,000.', show: 'price', ask: 'supply',
      prompt: 'loan-lesson-prompt', label: 'From Supply and collateral:', copy: 'Lower ETH’s price again. What happens to your supplied ETH, and to its dollar value?',
      before: '.loan-condition-fields', control: 'loan-future', reset: 'loan-reset' } },
  { route: 'lesson=borrow', first: { place: '.loan-balances', heading: 'Keep both sides in view' },
    answer: { text: 'Try a lower loan amount in the lab ↗', show: 'loan', ask: 'borrow',
      prompt: 'loan-lesson-prompt', label: 'From Borrow without counting it as profit:', copy: 'Keep ETH at $1,800. Borrow less in your starting loan. What happens to the health factor?',
      before: '.scenario-field:has(#loan-borrow)', control: 'loan-borrow', reset: 'loan-reset' } },
  { route: 'lesson=conditions', first: { place: '#loan-risk', heading: 'Above the liquidation boundary' },
    answer: { text: 'Run the year in the lab ↗', title: 'See it in the lab', note: 'Opens the same loan at the start, with 3% on the supplied ETH and 2% on the debt.', show: 'time', ask: 'conditions',
      prompt: 'loan-lesson-prompt', label: 'From Prices, interest and time:', copy: 'Move the elapsed time from the start to one year. How do the supply and borrow rates explain what happens to the health factor?',
      before: '.loan-accrual-control', control: 'loan-time-slider', reset: 'loan-reset' } },
  { route: 'lesson=respond', first: { place: '.loan-responses', heading: 'Repay or add collateral?' },
    answer: { text: 'Make each choice at $1,500, then let ETH fall again ↗', title: 'See it in the lab', note: 'The lab makes each choice at the price you set, then lets ETH move again. It shows the price at which each loan becomes eligible for liquidation.', show: 'responses', ask: 'respond',
      prompt: 'loan-lesson-prompt', label: 'From Repay or add collateral:', copy: 'At $1,500, spend the same $1,000 each way. Then let ETH fall again. Which of the two becomes eligible for liquidation first?',
      before: '.loan-after-move:has(#loan-after-slider)', control: 'loan-after-slider', reset: 'loan-reset' } },
  { route: 'loop-lesson=build', first: { place: '#loop-outcome', heading: 'Your loop compared with holding' } },
  { route: 'loop-lesson=stress', first: { place: '#loop-outcome', heading: 'Your loop compared with holding' } },
  { route: 'loop-lesson=unwind', first: { place: '#loop-unwind-visual-summary', heading: 'Follow your unwind visually' },
    answer: { text: 'Step through the unwind at $1,500 in the lab ↗', title: 'See it in the lab', show: 'unwind', ask: 'unwind',
      prompt: 'loop-lesson-prompt', label: 'From Getting out of a loop:', copy: 'Step through until the debt reaches zero. Where is the ETH you’re keeping? Take the last step.',
      before: '#loop-unwind-visual', control: 'loop-unwind-visual-summary', reset: 'loop-reset' } },
  { route: 'lst-lesson=discount', first: { place: '#lst-carry-preview', focus: '.lst-slider-field:has(#lst-discount)', control: 'lst-discount', heading: 'Market discount vs conversion value', text: 'Open this setup in the lab ↗',
      note: 'Opens “Market discount” in Hold & stress with the balances, prices and lender rule shown above.' },
    answer: { text: 'Open the market-price loan in the lab ↗', title: 'See it in the lab', note: 'Opens this loan at the market-price lender.', show: 'discount', ask: 'discount',
      prompt: 'lst-lesson-prompt', label: 'From A discount on wstETH:', copy: 'Move the market discount. Can it push this loan below a health factor of 1?',
      before: '#lst-carry-preview', control: 'lst-discount', reset: 'lst-reset' },
    bonus: { text: 'Try a 3% bonus in the lab ↗', show: 'liquidation', ask: 'bonus',
      prompt: 'lst-lesson-prompt', label: 'From A discount on wstETH:', copy: 'Keep the debt repaid at 50%. Raise the liquidation bonus. Does more debt get repaid, or is more wstETH removed?',
      before: '#lst-liquidation .lst-fields', control: 'lst-bonus', reset: 'lst-reset' } },
];

export async function checkLendingArrivals({ evaluate, navigate, reload, fill, click, text, call, base }) {
  const settle = () => evaluate('new Promise(resolve => { let left = 12; const tick = () => --left ? requestAnimationFrame(tick) : resolve(); requestAnimationFrame(tick); })');
  const phone = (width, height) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
  const open = async href => { await navigate(href); await settle(); };
  // What is on the screen the reader lands on: the visible prompt if any, the focused element, and the fixed bars above them.
  // focus: the part inside or beside the place that takes focus, when that is not the place itself.
  const screen = (place, control, focus = place) => evaluate(`(() => {
    const box = el => { const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; };
    const prompt = Array.from(document.querySelectorAll('.lab-prompt')).find(el => el.checkVisibility());
    const bar = Array.from(document.querySelectorAll('.lab-quick-result')).find(el => el.checkVisibility() && getComputedStyle(el).position === 'sticky');
    const target = ${place ? `document.querySelector(${JSON.stringify(place)})` : 'null'}, subject = ${focus ? `document.querySelector(${JSON.stringify(focus)})` : 'null'}, named = ${control ? `document.getElementById(${JSON.stringify(control)})` : 'null'};
    return { search: location.search, height: innerHeight, fits: document.documentElement.scrollWidth <= innerWidth,
      floor: Math.max(box(document.querySelector('header')).bottom, bar ? box(bar).bottom : 0),
      prompt: prompt ? { id: prompt.id, label: prompt.querySelector('strong').textContent, copy: prompt.querySelector('p > span').textContent, ...box(prompt),
        focused: document.activeElement === prompt } : null,
      place: target ? { ...box(target), focused: document.activeElement === subject, text: subject.textContent } : null,
      control: named ? box(named) : null };
  })()`);
  const beside = (prompt, selector) => evaluate(`document.getElementById(${JSON.stringify(prompt)}).nextElementSibling.matches(${JSON.stringify(selector)})`);
  const hidden = id => evaluate(`document.getElementById(${JSON.stringify(id)}).hidden`);
  const result = () => evaluate(`Object.fromEntries(Array.from(document.querySelectorAll('#lst-liquidation-results dt'), label => [label.textContent, label.nextElementSibling.textContent]))`);

  await navigate(base + 'lending.html');
  const localKeys = ['teren-experiment-location-v1', 'teren-learning-location-v1', 'teren-lending-learning-v1', 'teren-loop-learning-v1', 'teren-lst-learning-v1', 'teren-lst-loop-draft-v1', 'teren-lending-draft-v1', 'teren-liquidation-draft-v1', 'teren-loop-draft-v1'];
  const sessionKeys = ['teren-lending-chapter-v1'];
  const read = (storage, keys) => evaluate(`${JSON.stringify(keys)}.map(k => [k, ${storage}.getItem(k)])`);
  const restore = (storage, entries) => evaluate(`${JSON.stringify(entries)}.forEach(([k,v]) => v === null ? ${storage}.removeItem(k) : ${storage}.setItem(k,v))`);
  const local = await read('localStorage', localKeys), session = await read('sessionStorage', sessionKeys);
  try {
    // Collect the links from the lesson pages themselves, each after the step that shows it.
    await phone(390, 844);
    const links = [];
    for (const lesson of LESSONS) {
      await navigate(base + 'lending.html#' + lesson.route);
      await evaluate("document.querySelector('#lending-learn .scene-prediction-show').click()");
      const first = await evaluate(`(() => { const a = document.getElementById('lend-explore'); return { href: a.href, text: a.textContent, target: a.target, visible: a.checkVisibility(), note: document.getElementById('lend-explore-note').textContent }; })()`);
      assert.deepEqual([first.text, first.note, first.target, first.visible], [lesson.first.text || 'Open the lesson setup in the lab ↗', lesson.first.note || NOTE, '_blank', true], lesson.route);
      links.push({ lesson, kind: 'first', href: first.href, ...lesson.first });
      // Check each answer in turn until the lesson is done. An answer link shows after any checked answer.
      const choices = await evaluate("Array.from(document.querySelectorAll('input[name=lend-application]'), input => input.value)");
      for (const choice of choices) {
        await evaluate(`document.querySelector('input[name=lend-application][value="${choice}"]').click()`);
        await click('lend-check');
        if (await evaluate("document.getElementById('lend-feedback').checkVisibility()")) break;
      }
      const answer = await evaluate(`(() => { const a = document.querySelector('#lend-answer-evidence .learn-explore');
        return a && a.checkVisibility() ? { href: a.href, text: a.textContent, target: a.target, title: document.querySelector('#lend-answer-evidence h4').textContent, note: document.querySelector('#lend-answer-evidence .learn-question-note').textContent } : null; })()`);
      if (!lesson.answer) { assert.equal(answer, null, lesson.route + ' keeps one link'); continue; }
      assert.deepEqual([answer.text, answer.target], [lesson.answer.text, '_blank'], lesson.route);
      if (lesson.answer.title) assert.equal(answer.title, lesson.answer.title);
      if (lesson.answer.note) assert.equal(answer.note, lesson.answer.note);
      links.push({ lesson, kind: 'answer', href: answer.href, ...lesson.answer });
      if (!lesson.bonus) continue;
      await evaluate("document.querySelector('#lst-liquidation-walkthrough > summary').click()");
      assert.equal(await text('lst-liquidation-lab'), lesson.bonus.text);
      links.push({ lesson, kind: 'bonus', href: await evaluate("document.getElementById('lst-liquidation-lab').href"), ...lesson.bonus });
    }
    assert.equal(links.length, 15, 'Eight first links and seven answer links');
    for (const link of links) {
      const url = new URL(link.href);
      assert.deepEqual([url.searchParams.get('from'), url.searchParams.get('show'), url.searchParams.get('ask')], ['lesson', link.show ?? url.searchParams.get('show'), link.ask ?? null], link.lesson.route + ' ' + link.kind);
      assert.ok(url.searchParams.get('show'), 'Every lesson link names where it lands');
    }

    // On two phone sizes: a first link lands on its subject with no question; an answer link lands on its question, beside the control it names.
    for (const [width, height] of [[390, 844], [320, 568]]) {
      await phone(width, height);
      for (const link of links) {
        const name = link.lesson.route + ' ' + link.kind + ' at ' + width + 'px';
        await open(link.href);
        const seen = await screen(link.prompt ? null : link.place, link.control, link.prompt ? null : link.focus);
        assert.equal(seen.search, '?from=lesson', name + ': the landing place and the question leave the address; the lesson marker stays');
        assert.ok(seen.fits, name + ': nothing is wider than the screen');
        if (!link.prompt) {
          assert.equal(seen.prompt, null, name + ': a first link brings no question');
          assert.ok(seen.place.focused, name + ': the page lands on the lesson’s subject');
          assert.ok(seen.place.text.includes(link.heading), name + ': ' + link.heading);
          assert.ok(seen.place.top >= seen.floor && seen.place.top < seen.height / 2, name + ': it starts below the bars that stay in view, in the upper half of the screen (' + seen.place.top + ', bars end at ' + seen.floor + ')');
          if (link.control) assert.ok(seen.control.bottom <= seen.height, name + ': the control is on the same screen');
          continue;
        }
        assert.deepEqual([seen.prompt?.id, seen.prompt?.label, seen.prompt?.copy, seen.prompt?.focused], [link.prompt, link.label, link.copy, true], name);
        assert.ok(await beside(link.prompt, link.before), name + ': the question sits right before the control it names');
        assert.ok(seen.prompt.top >= seen.floor && seen.prompt.top < seen.height / 2, name + ': the question starts below the bars that stay in view (' + seen.prompt.top + ', bars end at ' + seen.floor + ')');
        assert.ok(seen.control.top > seen.prompt.bottom - 1 && seen.control.bottom <= seen.height, name + ': the control it names is on the same screen (' + JSON.stringify(seen.control) + ' of ' + seen.height + ')');
      }
    }

    // Each question can be answered where it lands, in the lab's own words. It stays while the reader explores that case.
    await phone(390, 844);
    const answerLink = route => links.find(link => link.lesson.route === route && link.kind === 'answer');
    const bonusLink = links.find(link => link.kind === 'bonus');
    await open(answerLink('lesson=supply').href);
    assert.deepEqual([await text('loan-quick-health'), await text('loan-quick-state'), await evaluate("document.getElementById('loan-future').value")], ['No debt', 'No loan to liquidate', '1000']);
    await fill('loan-future', '500');
    assert.deepEqual([await text('loan-quick-health'), await text('loan-quick-state'), await hidden('loan-lesson-prompt'), await evaluate('location.search')], ['No debt', 'No loan to liquidate', false, '?from=lesson'],
      'A lower price liquidates nothing when nothing is borrowed, and the question stays while the reader explores');
    await click('loan-show-result'); await settle();
    assert.match(await evaluate("document.getElementById('loan-accrual-figure').textContent + document.querySelector('.loan-balances').textContent"), /5\.1 ETH[\s\S]*\$2,550\.00/, '“Full result” leads to the 5.1 ETH and its dollar value');

    await open(answerLink('lesson=borrow').href);
    assert.deepEqual([await text('loan-quick-health'), await evaluate("document.getElementById('loan-setup').open"), await evaluate("document.getElementById('loan-future').value")], ['Health factor 0.96 at\u00a0$1,800', true, '1800'], '“Your starting loan” is open on the borrowed amount');
    await fill('loan-borrow', '5000');
    assert.equal(await text('loan-quick-health'), 'Health factor 1.44 at\u00a0$1,800', 'Borrowing less raises the health factor, and the bar above the question says so');

    await open(answerLink('lesson=conditions').href);
    assert.deepEqual([await text('loan-quick-health'), await evaluate("document.getElementById('loan-days').value")], ['Health factor 1.60 at\u00a0$2,000', '0'], 'The loan opens at its start');
    await fill('loan-time-slider', '365');
    assert.deepEqual([await text('loan-quick-health'), await evaluate("document.getElementById('loan-days').value"), await hidden('loan-lesson-prompt')], ['Health factor 1.62 at\u00a0$2,000', '365', false], 'A year at 3% and 2% raises the health factor');
    assert.match(await text('loan-accrual-figure'), /5 ETH original \+ 0\.15 ETH interest[\s\S]*5,000 USDC original \+ 100 USDC interest/, 'The two bars answer “which side grew faster”');

    await open(answerLink('lesson=respond').href);
    assert.deepEqual([await evaluate("document.getElementById('loan-budget').value"), await text('loan-response-unchanged'), await text('loan-response-repay'), await text('loan-response-add')], ['1000', '1.20', '1.50', '1.36']);
    await fill('loan-after-slider', '1100');
    assert.deepEqual([await text('loan-response-repay-state'), await text('loan-response-add-state'), await hidden('loan-lesson-prompt')],
      ['Above the boundary at $1,000.00', 'Eligible for liquidation below $1,102.94', false], 'The second fall answers “which of the two first”, and the question stays');
    const wider = await fontWidth(evaluate);
    await phone(Math.ceil(390 * wider), Math.ceil(730 * wider));
    await open(answerLink('lesson=respond').href); await evaluate('new Promise(resolve => setTimeout(resolve, 300))');
    const places = await evaluate("[document.querySelector('.topbar').getBoundingClientRect().bottom, document.getElementById('loan-lesson-prompt').getBoundingClientRect().top, document.querySelector('[data-choice=add]').getBoundingClientRect().bottom, innerHeight]");
    assert.ok(places[0] <= places[1] && places[2] <= places[3], 'On a phone the question, its slider and all three results share the screen: ' + places);
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });

    await open(answerLink('loop-lesson=unwind').href);
    assert.deepEqual(await evaluate("[document.getElementById('loop-unwind-visual').open, document.getElementById('loop-future').value, /Start · 1 \\/ 11/.test(document.getElementById('loop-unwind-flow').textContent)]"), [true, '1500', true],
      'The walkthrough is open at $1,500 on the first of its eleven steps');

    await open(answerLink('lst-lesson=discount').href);
    assert.deepEqual([await text('lst-oracle-market-price'), await evaluate("document.getElementById('lst-discount-input').value")], ['1.125 WETH', '10']);
    assert.deepEqual([await text('lst-carry-health'), await text('lst-carry-status')], ['0.99', 'Eligible for liquidation']);
    await fill('lst-discount-input', '9');
    assert.deepEqual([await text('lst-carry-status'), /^(> )?1\.0\d$/.test(await text('lst-carry-health'))], ['Above the liquidation boundary', true]);
    assert.match(await text('lst-health-note'), /^Above the liquidation boundary\./, 'A smaller discount moves the loan back above the liquidation boundary, in the lab’s words');
    assert.equal(await hidden('lst-lesson-prompt'), false);

    await open(bonusLink.href);
    const before = await result();
    assert.deepEqual([await evaluate("document.getElementById('lst-liquidation').open"), await evaluate("document.getElementById('lst-repayPercent').value"), await evaluate("document.getElementById('lst-bonus').value"), before['WETH repaid by the liquidator'], before['wstETH removed']],
      [true, '50', '3', '1.875 WETH', '1.7167 wstETH']);
    await fill('lst-bonus', '6');
    const after = await result();
    assert.equal(after['WETH repaid by the liquidator'], '1.875 WETH', 'A higher bonus repays no more debt');
    assert.ok(Number.parseFloat(after['wstETH removed']) > 1.7167, 'A higher bonus removes more wstETH: ' + after['wstETH removed']);

    // The question shows once. A reload keeps the lesson's case and does not bring it back; a reset or another case takes it away.
    for (const link of links.filter(item => item.prompt)) {
      const name = link.lesson.route + ' ' + link.kind;
      await open(link.href);
      assert.equal(await hidden(link.prompt), false, name);
      const hash = await evaluate('location.hash');
      await reload(); await settle();
      assert.deepEqual([await hidden(link.prompt), await evaluate('location.search'), await evaluate('location.hash')], [true, '?from=lesson', hash], name + ': a reload keeps the case and shows no question');
      await open(link.href);
      await click(link.reset);
      assert.equal(await hidden(link.prompt), true, name + ': a reset takes the question away');
      await open(link.href);
      await evaluate("location.hash = '#saved-experiments'"); await settle();
      assert.equal(await hidden(link.prompt), true, name + ': leaving the case takes the question away');
    }

    // An address the labs do not recognise shows no question and lands nowhere it should not.
    const conditions = new URL(answerLink('lesson=conditions').href), unwind = new URL(answerLink('loop-lesson=unwind').href), market = new URL(answerLink('lst-lesson=discount').href);
    const plain = async (url, search) => { await open(url.origin + url.pathname + search + url.hash); return evaluate("[Array.from(document.querySelectorAll('.lab-prompt')).some(el => el.checkVisibility()), location.search, document.activeElement.id, document.activeElement.className]"); };
    // A question shows only at the place it belongs to: this one lands on the health factor with no question.
    assert.deepEqual((await plain(conditions, '?from=lesson&show=health&ask=conditions')).slice(0, 3), [false, '?from=lesson', 'loan-risk']);
    // A place in another lab, an unknown place, or no place: the lesson's case opens as it always did, at the top.
    for (const search of ['?from=lesson&show=unwind&ask=unwind', '?from=lesson&show=nowhere', '?from=lesson&show=time&show=price', '?from=lesson']) {
      const [prompt, kept, focus] = await plain(conditions, search);
      assert.deepEqual([prompt, kept, ['loan-accrual', 'loan-risk', 'loan-lesson-prompt'].includes(focus)], [false, '?from=lesson', false], search);
    }
    for (const [url, search] of [[unwind, '?from=lesson&show=time&ask=conditions'], [market, '?from=lesson&show=unwind&ask=unwind'], [market, '?from=lesson&show=liquidation&ask=discount']]) {
      const [prompt, kept] = await plain(url, search);
      assert.deepEqual([prompt, kept], [false, '?from=lesson'], search);
    }
    // Without the lesson marker the link is an ordinary one: nothing lands and nothing is asked. The two parts still leave the address.
    const [unmarked, cleaned, focus] = await plain(conditions, '?show=time&ask=conditions');
    assert.deepEqual([unmarked, cleaned, focus === 'loan-accrual' || focus === 'loan-lesson-prompt'], [false, '', false]);
    // A lesson link whose loan cannot be read explains the failure and asks nothing.
    await open(conditions.origin + conditions.pathname + '?from=lesson&show=time&ask=conditions#loan=collateral-loan-v2&collateral=broken');
    assert.equal(await evaluate("Array.from(document.querySelectorAll('.lab-prompt')).some(el => el.checkVisibility())"), false);

    // The wstETH lab keeps the reader's own setup through a lesson's question, an edit there and a reload.
    await navigate(base + 'lending.html#lst-loops');
    await click('lst-view-build');
    await fill('lst-targetExposure', '2.5');
    const own = await read('localStorage', ['teren-lst-loop-draft-v1', 'teren-experiment-location-v1']);
    assert.ok(own[0][1], 'The reader has a wstETH setup of their own');
    for (const link of [answerLink('lst-lesson=discount'), bonusLink]) {
      await open(link.href);
      await fill('lst-discount-input', '7');
      assert.equal(await evaluate("document.getElementById('lst-discount-input').value"), '7');
      await reload(); await settle();
      assert.deepEqual(await read('localStorage', ['teren-lst-loop-draft-v1', 'teren-experiment-location-v1']), own, link.kind + ': the reader’s own wstETH setup and Home link are untouched');
    }
    await navigate(base + 'lending.html#lst-loops');
    assert.equal(await evaluate("document.getElementById('lst-targetExposure').value"), '2.5');

    // On a desktop the same links land the same way, with nothing fixed above but the header.
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
    for (const link of links) {
      const name = link.lesson.route + ' ' + link.kind + ' at 1440px';
      await open(link.href);
      const seen = await screen(link.prompt ? null : link.place, link.control, link.prompt ? null : link.focus);
      assert.equal(seen.search, '?from=lesson', name);
      if (link.prompt) assert.deepEqual([seen.prompt?.id, seen.prompt?.focused, seen.prompt?.top >= 0 && seen.prompt?.bottom <= seen.height, seen.control.bottom <= seen.height], [link.prompt, true, true, true], name);
      else assert.deepEqual([seen.prompt, seen.place.focused, seen.place.top >= 0 && seen.place.top < seen.height], [null, true, true], name);
    }
  } finally {
    await restore('localStorage', local);
    await restore('sessionStorage', session);
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  }
  console.log('PASS: all 15 lending lesson links land on their subject at 390, 320 and 1440px; seven bring one question beside the control it names, shown once; “from=lesson” stays and the reader’s own setups survive');
}
