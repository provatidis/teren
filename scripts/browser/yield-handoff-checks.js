import { lessonAddress } from '../../public/lib/lesson-pages.js';
import assert from 'node:assert/strict';

// The links from the four yield lessons into the lab: what each says, where it lands,
// the one question lesson 3 hands over, and where the course's last button leads.
const FIRST = {
  split: { text: 'See this deposit from the buyers’ side in the lab ↗', note: null },
  buyers: { text: 'See what each buyer gets at 0% ↗', note: null,
    rates: 'Both rates are 0%, so the day makes no difference.', reading: 'At maturity, YT has earned 0.00 USDC after fees, 20.00 USDC short of the purchase price. PT can now redeem the 1,000 USDC principal.' },
  timing: { text: 'See the rise on day 10 in the lab ↗', note: null,
    rates: '5% APY for 10 days, then 15% for 80 days.', reading: 'At maturity, YT has earned 30.86 USDC after fees, 10.86 USDC above the purchase price. PT can now redeem the 1,000 USDC principal.' },
  exit: { text: 'Explore the 15% offer ↗', note: 'The lab compares day-45 prices at 15% with what PT and YT would sell for at the original 8.54% implied APY.' },
};
const ANSWER = { title: 'See it in the lab', note: 'Opens the swapped order: 15% for the first 10 days, then 5% for the other 80.', text: 'Try the falling rate in the lab ↗',
  label: 'From lesson 3:', copy: 'Move the rate change later. By maturity, can the interest cover what the YT buyer paid?',
  rates: '15% APY for 10 days, then 5% for 80 days.', reading: 'At maturity, YT has earned 13.90 USDC after fees, 6.10 USDC short of the purchase price. PT can now redeem the 1,000 USDC principal.' };
const draftKey = 'teren-split-yield-v1', homeKey = 'teren-experiment-location-v1';

export async function checkYieldHandoffs({ evaluate, navigate, reload, fill, click, text, call, nextEvent, base }) {
  const settle = () => evaluate('new Promise(resolve => { let left = 12; const tick = () => --left ? requestAnimationFrame(tick) : resolve(); requestAnimationFrame(tick); })');
  const phone = (width, height) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
  const desktop = () => call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  const open = async href => { await navigate(href); await settle(); };
  const choose = value => evaluate(`document.querySelector('input[name=yl-application][value="${value}"]').click()`);
  // What the reader has in front of them once the lab has landed.
  const screen = () => evaluate(`(() => {
    const $ = id => document.getElementById(id), box = el => { const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; };
    const prompt = $('yield-lesson-prompt'), notice = $('yield-notice');
    return { search: location.search, hash: location.hash, y: Math.round(scrollY), height: innerHeight, fits: document.documentElement.scrollWidth <= innerWidth,
      header: box(document.querySelector('header')).bottom, focus: document.activeElement.id || document.activeElement.tagName,
      notice: notice.hidden ? null : notice.textContent, whose: $('split-storage').textContent,
      prompt: prompt.hidden ? null : { label: $('yield-lesson-prompt-label').textContent, copy: $('yield-lesson-prompt-copy').textContent, ...box(prompt),
        between: prompt.previousElementSibling.id === 'path-title' && prompt.nextElementSibling.id === 'split-basis' && !$('split-basis').checkVisibility() && $('split-basis').nextElementSibling.matches('.yield-path-controls') },
      split: box($('split-title').parentElement), buyers: box(document.querySelector('.yield-branches')),
      panel: box(document.querySelector('.yield-path')), heading: $('path-title').textContent, slider: box($('split-switch')), rates: $('split-rates').textContent,
      legend: document.querySelector('.yield-earned-key').textContent, stage: document.querySelector('[data-stage][aria-pressed=true]').textContent,
      reading: { text: $('split-reading').textContent, ...box($('split-reading')) }, comparison: box($('comparison')), selling: $('split-mode-exit').getAttribute('aria-pressed') === 'true',
      budget: $('split-budget').value, exit: [$('split-exit-day').value, $('split-exit-apy').value] };
  })()`);
  const saved = () => evaluate(`JSON.stringify([localStorage.getItem('${draftKey}'), localStorage.getItem('${homeKey}')])`);

  await navigate(base + 'yield.html');
  const localKeys = [draftKey, homeKey, 'teren-yield-learning-v1', 'teren-learning-location-v1'];
  const local = await evaluate(`${JSON.stringify(localKeys)}.map(k => [k, localStorage.getItem(k)])`);
  try {
    await evaluate(`${JSON.stringify(localKeys)}.forEach(k => localStorage.removeItem(k))`);
    await phone(390, 844);

    // The lesson pages: one link under each figure, one more after lesson 3's checked answer, and the last button.
    const links = {};
    for (const [id, first] of Object.entries(FIRST)) {
      await navigate(base + lessonAddress('yield-learn.html#lesson=' + id));
      await click('yl-reveal');
      const link = await evaluate(`(() => { const a = document.getElementById('yl-explore'), note = document.getElementById('yl-explore-note');
        return { href: a.href, text: a.textContent, target: a.target, note: note.hidden ? null : note.textContent, answer: !document.getElementById('yl-answer-evidence').hidden }; })()`);
      assert.deepEqual([link.text, link.note, link.target, link.answer], [first.text, first.note, '_blank', false], id);
      links[id] = link.href;
      const panel = () => evaluate(`(() => { const box = document.getElementById('yl-answer-evidence'), a = box.querySelector('.learn-explore');
        return box.hidden ? null : { title: box.querySelector('h4').textContent, note: box.querySelector('.learn-question-note').textContent, text: a.textContent, href: a.href, target: a.target }; })()`);
      const choices = await evaluate("Array.from(document.querySelectorAll('input[name=yl-application]'), input => input.value)");
      if (id === 'timing') {
        // The link for the question's own case follows any checked answer, and goes when the answer changes.
        await choose('less'); await click('yl-check');
        const shown = await panel();
        assert.deepEqual([shown.title, shown.note, shown.text, shown.target], [ANSWER.title, ANSWER.note, ANSWER.text, '_blank']);
        assert.equal(await evaluate("document.getElementById('yl-feedback').hidden"), true, 'A wrong answer does not finish the lesson');
        assert.ok(await evaluate("document.getElementById('yl-application-choices-feedback').getBoundingClientRect().bottom <= document.getElementById('yl-answer-evidence').getBoundingClientRect().top"), 'The link follows the answer’s feedback');
        await choose('same');
        assert.equal(await panel(), null, 'A changed answer takes the link away until it is checked');
        await click('yl-check');
        assert.deepEqual(await panel(), shown);
        assert.ok(await evaluate("document.getElementById('yl-answer-evidence').getBoundingClientRect().bottom <= document.getElementById('yl-feedback').getBoundingClientRect().top"), 'The done box comes after the link');
        links.answer = shown.href;
        await reload();
        assert.deepEqual(await panel(), shown, 'A reload keeps the checked answer and its link');
      } else {
        for (const choice of choices) {
          await choose(choice); await click('yl-check');
          assert.equal(await panel(), null, id + ' keeps one link');
          if (!await evaluate("document.getElementById('yl-feedback').hidden")) break;
        }
      }
      if (id !== 'exit') { assert.equal(await evaluate("document.getElementById('yl-case').hidden"), true, id + ' has no link to the recorded month'); continue; }
      // The course ends in the reader's own lab, in the same tab.
      assert.deepEqual(await evaluate("(a => [a.textContent, a.getAttribute('href'), a.target, a.checkVisibility()])(document.getElementById('yl-next'))"), ['Try your own exit →', 'yield.html#early-exit', '', true]);
      // The last lesson also leads to the recorded month, in the words the lab uses for it. It is a link, quieter than the button, and tall enough to tap.
      assert.deepEqual(await evaluate("(a => [a.textContent, a.getAttribute('href'), a.target, a.checkVisibility(), a.getBoundingClientRect().height >= 44, a.getBoundingClientRect().top > document.getElementById('yl-next').getBoundingClientRect().bottom - 1])(document.getElementById('yl-case'))"), ['See how PT, YT and holding compared in a real sDAI market →', 'yield-inspect.html', '', true, true, true]);
    }
    for (const [id, href] of Object.entries(links)) {
      const url = new URL(href);
      assert.deepEqual([url.pathname.endsWith('/yield.html'), url.searchParams.get('from'), url.searchParams.get('show'), url.searchParams.get('ask')],
        [true, 'lesson', { split: 'split', buyers: 'path', timing: 'path', answer: 'path' }[id] ?? null, id === 'answer' ? 'falling' : null], id);
    }
    assert.notEqual(links.exit, links.split);

    // Where each link lands, on two phones and a desktop.
    for (const [width, height, small] of [[390, 844, false], [320, 568, true], [1440, 1100, false]]) {
      if (width === 1440) await desktop(); else await phone(width, height);
      const at = ' at ' + width + 'px';
      // Lesson 1 opens on the two buyers: at the top, or on a phone at their panel, which stands below the slider's there.
      await open(links.split);
      let seen = await screen();
      assert.deepEqual([seen.search, seen.prompt, seen.focus === 'path-title', seen.fits], ['?from=lesson', null, false, true], 'lesson 1' + at);
      if (width === 1440) assert.equal(seen.y, 0, 'lesson 1' + at);
      else {
        assert.equal(seen.focus, 'split-title', 'lesson 1' + at);
        assert.ok(seen.split.top >= seen.header && seen.split.top <= seen.header + 24 && (small || seen.buyers.bottom <= seen.height), 'lesson 1' + at + ': what both buyers pay is on the landing screen');
      }
      assert.deepEqual([seen.notice, seen.whose], [null, 'Lesson example. Explore in this tab, or copy a setup link to keep your changes.']);
      assert.deepEqual([seen.heading, seen.legend], ['Will the interest cover the cost of YT?', 'Interest earned after fees']);
      // Lessons 2 and 3 land on the panel with the slider: its heading under the site header, the result as at maturity.
      for (const id of ['buyers', 'timing']) {
        await open(links[id]);
        seen = await screen();
        assert.deepEqual([seen.search, seen.prompt, seen.focus, seen.stage, seen.rates, seen.reading.text, seen.fits], ['?from=lesson', null, 'path-title', 'At maturity', FIRST[id].rates, FIRST[id].reading, true], id + at);
        assert.ok(seen.panel.top >= seen.header && seen.panel.top <= seen.header + 24, id + at + ': the panel starts under the header (' + seen.panel.top + ', header ends at ' + seen.header + ')');
        assert.ok(seen.slider.bottom <= seen.height, id + at + ': the slider is on the landing screen');
        if (!small) assert.ok(seen.reading.bottom <= seen.height, id + at + ': the result is on the landing screen too');
      }
      // Lesson 3's answer link lands on the same panel, with its question between the heading and the slider.
      await open(links.answer);
      seen = await screen();
      assert.deepEqual([seen.search, seen.focus, seen.prompt?.label, seen.prompt?.copy, seen.prompt?.between, seen.rates, seen.reading.text, seen.fits],
        ['?from=lesson', 'yield-lesson-prompt', ANSWER.label, ANSWER.copy, true, ANSWER.rates, ANSWER.reading, true], 'answer link' + at);
      assert.ok(seen.panel.top >= seen.header && seen.panel.top <= seen.header + 24 && seen.prompt.top > seen.panel.top, 'answer link' + at + ': the heading stays above the question');
      assert.ok(seen.prompt.bottom < seen.slider.top && seen.slider.bottom <= seen.height, 'answer link' + at + ': the question and the slider share the landing screen');
      if (!small) assert.ok(seen.reading.bottom <= seen.height, 'answer link' + at + ': the chart and result share it too');
      // Lesson 4's link lands on the early-sale comparison, close under the header, with focus on its heading.
      await open(links.exit);
      seen = await screen();
      assert.deepEqual([seen.search, seen.prompt, seen.focus, seen.selling, seen.exit, seen.fits], ['?from=lesson', null, 'comparison-title', true, ['45', '15'], true], 'lesson 4' + at);
      assert.ok(Math.abs(seen.comparison.top - seen.header - 10) <= 2, 'lesson 4' + at + ': 10px under the header (' + seen.comparison.top + ', header ends at ' + seen.header + ')');
    }

    // The question has an answer the slider gives, and it stays true while the reader changes the lab.
    await phone(390, 844);
    await open(links.answer);
    await fill('split-switch', '35');
    assert.match(await text('split-reading'), /^At maturity, YT has earned 19\.92 USDC after fees, 0\.08 USDC short of the purchase price\./);
    await fill('split-switch', '36');
    assert.match(await text('split-reading'), /^At maturity, YT has earned 20\.16 USDC after fees, 0\.16 USDC above the purchase price\./);
    await evaluate("document.getElementById('split-settings').open = true");
    await fill('split-first', '9'); await fill('split-price', '0.03');
    let seen = await screen();
    assert.deepEqual([seen.prompt?.copy, seen.rates, await text('split-cost-label'), seen.search], [ANSWER.copy, '9% APY for 36 days, then 5% for 54 days.', 'YT cost · 30.00 USDC', '?from=lesson'],
      'The question names no rate and no price. The lines beside it follow the reader’s edits.');
    assert.doesNotMatch(seen.prompt.copy, /\d|%/);

    // The question shows once. A reload keeps the setup and does not bring it back; a reset or another setup takes it away.
    await open(links.answer);
    const hash = (await screen()).hash;
    await reload(); await settle();
    seen = await screen();
    assert.deepEqual([seen.prompt, seen.search, seen.hash, seen.rates, seen.focus === 'yield-lesson-prompt'], [null, '?from=lesson', hash, ANSWER.rates, false], 'A reload keeps the case and shows no question');
    await open(links.answer);
    await click('split-reset');
    assert.equal((await screen()).prompt, null, 'A reset takes the question away');
    await open(links.answer);
    await evaluate("location.hash = '#early-exit'"); await settle();
    assert.equal((await screen()).prompt, null, 'Another setup takes the question away');

    // An address the lab does not recognise asks nothing.
    const answer = new URL(links.answer);
    const plain = async search => { await open(answer.origin + answer.pathname + search + answer.hash); return screen(); };
    seen = await plain('?from=lesson&show=path&ask=rising');
    assert.deepEqual([seen.prompt, seen.search, seen.focus], [null, '?from=lesson', 'path-title'], 'An unknown question at a known place lands there and asks nothing');
    for (const search of ['?from=lesson&show=nowhere&ask=falling', '?from=lesson&show=path&show=path', '?from=lesson&ask=falling', '?from=lesson']) {
      seen = await plain(search);
      assert.deepEqual([seen.prompt, seen.search, seen.y, seen.rates], [null, '?from=lesson', 0, ANSWER.rates], search + ' opens the lesson’s case at the top');
    }
    seen = await plain('?show=path&ask=falling');
    assert.deepEqual([seen.prompt, seen.search, seen.y, seen.notice, seen.whose], [null, '', 0, null, 'Setup opened from a link. Editing it updates your working setup.'], 'Without the lesson marker this is an ordinary shared setup');
    // A lesson link whose setup cannot be read lands nowhere and asks nothing.
    await open(answer.origin + answer.pathname + '?from=lesson&show=path&ask=falling#yield=pendle-split-v1&ytPrice=broken');
    seen = await screen();
    assert.deepEqual([seen.prompt, seen.y, seen.search], [null, 0, '?from=lesson']);

    // The sentence at purchase is true at every rate. At 0% no interest accrues.
    await open(links.buyers);
    await evaluate("document.querySelector('[data-stage=purchase]').click()");
    assert.equal(await text('split-reading'), 'The YT buyer pays 20.00 USDC for the right to any interest the 1,000 USDC deposit earns before maturity.');
    await evaluate("document.getElementById('split-settings').open = true");
    await fill('split-price', '0.035');
    assert.equal(await text('split-reading'), 'The YT buyer pays 35.00 USDC for the right to any interest the 1,000 USDC deposit earns before maturity.');

    // A lesson example saves nothing: the reader's own setup and Home's link stay as they were.
    await navigate(base + 'yield.html');
    await fill('split-budget', '2500');
    await click('split-mode-exit');
    await fill('split-exit-day', '30'); await fill('split-exit-apy', '12');
    const own = await saved();
    assert.match(own, /budget=2500&exitDay=30&exitApy=12/);
    for (const [id, edit] of [['answer', ['split-switch', '40']], ['buyers', ['split-budget', '7']], ['timing', ['split-switch', '55']], ['exit', ['split-exit-apy', '5']]]) {
      await open(links[id]);
      await fill(...edit);
      assert.equal(await evaluate(`document.getElementById('${edit[0]}').value`), edit[1]);
      assert.equal(await saved(), own, id + ': editing a lesson example leaves the reader’s setup alone');
      await reload(); await settle();
      assert.deepEqual([await evaluate(`document.getElementById('${edit[0]}').value`), await saved()], [edit[1], own], id + ': so does a reload, which keeps the edited example');
      await click('split-reset');
      assert.equal(await saved(), own, id + ': and so does a reset');
    }

    // The recorded sDAI month opens the same way from Inspect: an example beside the slider, with lesson 3's question asked of it.
    await phone(390, 844);
    await navigate(base + 'yield-inspect.html#results');
    const month = await evaluate(`(() => { const a = document.getElementById('case-lab-link'); return { href: a.href, text: a.textContent, target: a.target, note: a.nextElementSibling.textContent }; })()`);
    assert.deepEqual([month.text, month.target, month.note], ['Open this month in the lab →', '', 'This USDC example uses whole days and ends at maturity. It takes 5% of YT interest as a fee. The recorded DAI market took 3%.']);
    for (const [width, height] of [[390, 844], [320, 568]]) {
      await phone(width, height); await open(month.href);
      const seen = await screen(), at = ' at ' + width;
      assert.deepEqual([seen.search, seen.whose, seen.prompt?.label, seen.prompt?.copy, seen.prompt?.between, seen.rates, seen.budget, seen.fits],
        ['?from=case', 'Example from the recorded sDAI month. Explore in this tab, or copy a setup link to keep your changes.', 'From A month of sDAI:', ANSWER.copy, true, '5% APY for 13 days, then 15% for 17 days.', '100', true], 'the month' + at);
      assert.ok(seen.panel.top >= seen.header && seen.panel.top <= seen.header + 24 && seen.prompt.top > seen.panel.top, 'the month' + at + ': the heading stays above the question');
      assert.match(seen.reading.text, /^At maturity, YT has earned 7\.87 USDC after fees, 3\.47 USDC above the purchase price\./, 'the month' + at);
    }
    // One more day at the lower rate turns the gain into a loss. None of it reaches the reader's own setup.
    await phone(390, 844);
    await fill('split-switch', '27');
    assert.match(await text('split-reading'), /above the purchase price/);
    await fill('split-switch', '28');
    assert.match(await text('split-reading'), /short of the purchase price/);
    assert.equal(await saved(), own, 'Editing the recorded month leaves the reader’s setup alone.');
    await reload(); await settle();
    assert.deepEqual([await evaluate("document.getElementById('split-switch').value"), (await screen()).prompt, await saved()], ['28', null, own], 'A reload keeps the edited month, brings no question back and saves nothing.');

    // "Try your own exit" opens that setup, in the same tab, on the early-sale comparison. What changes there is saved.
    await navigate(base + 'sell-yield-early');
    assert.equal(await evaluate("document.getElementById('yl-next').checkVisibility()"), true, 'The finished lesson still shows its last button');
    const opened = nextEvent('Page.loadEventFired');
    await click('yl-next');
    await opened; await settle();
    seen = await screen();
    assert.deepEqual([seen.hash, seen.search, seen.notice, seen.prompt, seen.focus, seen.selling, seen.budget, seen.exit], ['#early-exit', '', null, null, 'comparison-title', true, '2500', ['30', '12']]);
    assert.ok(Math.abs(seen.comparison.top - seen.header - 10) <= 2, 'It lands 10px under the header, as the lesson’s link does');
    await fill('split-exit-apy', '14');
    assert.notEqual(await saved(), own);
    assert.match(await saved(), /budget=2500&exitDay=30&exitApy=14/);
    // With nothing saved it opens the original example with a day-45 sale at 10%.
    await evaluate(`localStorage.removeItem('${draftKey}'); localStorage.removeItem('${homeKey}')`);
    await open(base + 'yield.html#early-exit');
    seen = await screen();
    assert.deepEqual([seen.selling, seen.budget, seen.exit, seen.notice, seen.focus, await saved()], [true, '1000', ['45', '10'], null, 'comparison-title', '[null,null]']);
  } finally {
    await evaluate(`${JSON.stringify(local)}.forEach(([k, v]) => v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v))`);
    await desktop();
  }
  console.log('PASS: the five yield lesson links say what they open and land on their subject at 390, 320 and 1440px; lesson 3’s answer link brings one question that stays true while the lab is edited; the recorded sDAI month opens as an example with that question; “Try your own exit” opens the reader’s own setup; lesson examples save nothing');
}
