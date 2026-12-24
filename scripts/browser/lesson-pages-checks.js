import assert from 'node:assert/strict';
import { LEARNING_ROUTES } from '../../public/lib/entry-links.js';
import { LESSON_ADDRESSES, lessonAddress, lessonRoute } from '../../public/lib/lesson-pages.js';
import { loanHash } from '../../public/lib/lending-links.js';
import { loopHash } from '../../public/lib/loop-links.js';
import { lstHash } from '../../public/lib/lst-links.js';
import { LOAN_DEFAULTS } from '../../public/models/collateral-loan-v2.js';
import { LOOP_DEFAULTS } from '../../public/models/borrowing-loop-v1.js';
import { LST_DEFAULTS } from '../../public/models/lst-loop-v2.js';
import { follow } from './follow.js';

// Every lesson has a page of its own. What a link to it shows, and what stands in the page before
// its script runs, is what the reader finds there. Older links, progress and the way back all hold.
const TITLES = ['learn-lesson-title', 'manage-title', 'applied-title', 'lend-title', 'yl-title'];
const PARTS = [...TITLES, 'learn-intro', 'manage-intro', 'applied-intro', 'lend-intro', 'yl-intro', 'learn-prediction-question', 'manage-prediction-question',
  'applied-prediction-question', 'lend-question', 'yl-prediction-question', 'learn-lesson-number', 'manage-number', 'applied-number', 'lend-number', 'yl-number',
  'learn-page-title', 'learn-page-subtitle', 'lending-page-title', 'lending-page-subtitle'];

export async function checkLessonPages({ evaluate, navigate, reload, click, fill, text, call, nextEvent, base }) {
  const settle = () => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
  const until = async (expression, what) => {
    for (let tries = 0; tries < 150; tries++) { if (await evaluate(expression)) return; await new Promise(resolve => setTimeout(resolve, 20)); }
    assert.fail('Timed out waiting for ' + what);
  };
  const address = () => evaluate('location.pathname + location.hash');
  const at = path => new URL(path, base).pathname;
  const clear = () => evaluate('localStorage.clear(); sessionStorage.clear()');
  const shown = id => evaluate(`document.getElementById('${id}').checkVisibility()`);
  const step = to => follow(evaluate, `(link => { link.href = '${to}'; document.body.append(link); link.click(); })(document.createElement('a'))`);
  await navigate(base);
  const saved = await evaluate('[Object.entries(localStorage), Object.entries(sessionStorage)]');
  try {
    await clear();
    await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    // A link from before the lessons had pages opens the lesson, which says what its page and its link say.
    for (const route of Object.keys(LEARNING_ROUTES)) {
      const own = lessonAddress(route);
      await navigate(base + route);
      assert.equal(await address(), at(own), route);
      if (route.includes('#applied=')) await until("document.getElementById('learn-applied').getAttribute('aria-busy') === 'false'", route + ' to open its record');
      const page = await evaluate(`(async () => {
        const file = new DOMParser().parseFromString(await (await fetch(location.pathname)).text(), 'text/html'), meta = name => file.querySelector('meta[property="' + name + '"]').content;
        const picture = await fetch(new URL(meta('og:image')).pathname);
        const parts = ${JSON.stringify(PARTS)}.map(id => [id, document.getElementById(id), file.getElementById(id)]).filter(([, live]) => live?.checkVisibility());
        return { parts: parts.map(([id, live, still]) => [id, live.textContent, still.textContent]), tab: [document.title, file.title], asks: meta('og:title'), picture: [picture.status, picture.headers.get('content-type')],
          current: [...document.querySelectorAll('.learn-sidebar [aria-current=step]')].map(link => link.getAttribute('href')), note: [...document.querySelectorAll('[id$=route-note]')].some(note => note.checkVisibility()) };
      })()`);
      for (const [id, live, still] of page.parts) assert.equal(still, live, own + ': #' + id);
      const title = page.parts.find(([id]) => TITLES.includes(id));
      assert.equal(title[1], own === 'impermanent-loss' ? 'Did I beat holding?' : page.asks, own + ' asks what its link asks.');
      assert.ok(page.parts.length >= 4, own + ': ' + page.parts.map(part => part[0]));
      assert.equal(page.tab[0], page.tab[1], own);
      assert.deepEqual([page.picture, page.current, page.note], [[200, 'image/png'], [own], false], own);
    }
    console.log('PASS: every older lesson link opens the lesson at its own address, and each page says in its file what it shows on screen, with its picture');

    // Learn leads to the last lesson, at the top of the course, and stays out of the way of Back.
    await clear(); await navigate(base + 'liquidity.html#inspect');
    await follow(evaluate, "document.querySelector('.site-nav a[href=\"learn.html\"]').click()");
    assert.deepEqual([await address(), await evaluate('scrollY')], [at('price-impact'), 0]);
    await follow(evaluate, 'history.back()');
    assert.equal(await address(), at('liquidity.html') + '#inspect', 'One step back leaves the lessons.');

    for (const [width, height] of [[1280, 800], [390, 844]]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
      await clear(); await navigate(base + 'price-impact');
      await click('learn-reveal'); await evaluate("document.querySelector('input[name=learn-application][value=deeper]').click()");
      await click('learn-check'); await settle();
      const done = await text('learn-progress-count');
      assert.equal(done, '1 of 7 done');
      await evaluate("document.getElementById('learn-next').scrollIntoView({ block: 'center', behavior: 'instant' })"); await settle();
      const left = await evaluate('Math.round(scrollY)');
      await follow(evaluate, "document.getElementById('learn-next').click()");
      assert.equal(await address(), at('pool-share'), 'Next opens the next lesson’s page.');
      assert.deepEqual([await evaluate('document.activeElement.id'), await text('learn-progress-count')], ['learn-lesson-title', '1 of 7 done']);
      const landed = await evaluate("({ title: document.getElementById('learn-lesson-title').getBoundingClientRect().top, header: document.querySelector('.topbar').getBoundingClientRect().bottom })");
      assert.ok(landed.title >= landed.header && landed.title < landed.header + 180, 'It opens at its title: ' + JSON.stringify(landed));
      // Say the next lesson is finished there. Back finds the first as it was left, and its menu up to date.
      await evaluate("localStorage.setItem('degenerator-learning-liquidity-v1', JSON.stringify((progress => ({ ...progress, completed: ['swap-impact', 'pool-share'] }))(JSON.parse(localStorage.getItem('degenerator-learning-liquidity-v1')))))");
      await follow(evaluate, 'history.back()'); await settle();
      assert.equal(await address(), at('price-impact'));
      assert.equal(await evaluate("document.querySelector('input[name=learn-application]:checked').value"), 'deeper', 'Back keeps the answer.');
      assert.ok(Math.abs(await evaluate('scrollY') - left) <= 3, 'Back returns to the same place: ' + await evaluate('scrollY') + ', left at ' + left);
      assert.equal(await text('learn-progress-count'), '2 of 7 done', 'Back shows what was finished since.');
      // Learn now leads to the lesson last opened, and a link that names no lesson says so there.
      await follow(evaluate, "document.querySelector('.product-nav a').click()");
      assert.deepEqual([await address(), await evaluate('scrollY')], [at('price-impact'), 0]);
      await navigate(base + 'learn.html#lesson=swap-impcat');
      assert.deepEqual([await evaluate('location.pathname'), await shown('learn-route-note')], [at('price-impact'), true]);
      // The menu's entry for the open lesson goes to its title and loads nothing.
      await navigate(base + 'pool-share'); await evaluate('window.checkStayed = true');
      await evaluate("document.querySelector('.learn-sidebar [aria-current=step]').click()"); await settle();
      assert.deepEqual([await evaluate('window.checkStayed'), await evaluate('document.activeElement.id')], [true, 'learn-lesson-title']);
    }
    console.log('PASS: Next, Back, Learn and the menu between lesson pages at 1280 and 390px, with answers, place and finished lessons kept');

    // A lesson that Back brings out of the browser's memory is the one last opened again, as one that loads afresh is.
    let kept = 0;
    for (const [first, second] of [
      ['pool-share', 'fee-tiers'], ['range-width', 'pool-share'], ['where-fees-go', 'pool-share'],
      ['borrowing', 'loop-price-fall'], ['loop-price-fall', 'health-factor'], ['wsteth-discount', 'borrowing'], ['yield-timing', 'pt-and-yt'],
    ]) {
      const bookmark = () => evaluate("localStorage.getItem('teren-learning-location-v1')");
      await clear(); await navigate(base + first); await evaluate('window.checkKept = true');
      assert.equal(await bookmark(), lessonRoute(first));
      await step(second);
      assert.equal(await bookmark(), lessonRoute(second));
      await follow(evaluate, 'history.back()'); await settle();
      assert.deepEqual([await address(), await bookmark()], [at(first), lessonRoute(first)], 'Home continues with the lesson Back led to.');
      if (await evaluate('window.checkKept === true')) kept++;
      await follow(evaluate, "document.querySelector('.site-nav a').click()"); assert.equal(await address(), at(first), 'Learn leads to the lesson Back led to.');
    }
    // The loop lab's Learn follows the loop lesson last opened. Say another was opened since; a longer way
    // back is no use here, as Chrome keeps 50 pages of history and first drops those nobody clicked in.
    await clear(); await navigate(base + 'lending.html#loops');
    await follow(evaluate, "document.getElementById('lending-nav-learn').click()");
    await evaluate("localStorage.setItem('teren-loop-learning-v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('teren-loop-learning-v1')), currentLesson: 'stress' }))");
    await follow(evaluate, 'history.back()'); await settle();
    assert.equal(await address(), at('lending.html') + '#loops');
    assert.equal(await evaluate("document.getElementById('lending-nav-learn').getAttribute('href')"), 'loop-price-fall');
    console.log('PASS: Learn and Home lead to the lesson Back returned to, in all seven chapters (' + kept + ' of 7 out of the browser’s memory)');

    // Out to the lab and back leads to the same lesson, for every lesson, and Home still continues with it.
    const mode = word => follow(evaluate, `[...document.querySelectorAll('.site-nav a')].find(link => link.textContent.trim() === '${word}').click()`);
    for (const own of LESSON_ADDRESSES) {
      await clear(); await navigate(base + own);
      await mode('Experiment'); await mode('Learn');
      assert.equal(await address(), at(own), 'Experiment, then Learn');
      assert.equal(await evaluate("localStorage.getItem('teren-learning-location-v1')"), lessonRoute(own));
    }
    // Each topic keeps its own place. A topic nobody has opened starts at its first lesson.
    await clear();
    for (const own of ['fee-tiers', 'yield-timing']) await navigate(base + own);
    for (const [lab, own] of [['liquidity.html', 'fee-tiers'], ['yield.html', 'yield-timing'], ['lending.html', 'supply-and-collateral']]) {
      await navigate(base + lab); await mode('Learn'); assert.equal(await address(), at(own), lab);
    }
    // A link that names no lesson leads to that place too, and says so there in every chapter.
    for (const [own, link, note] of [['break-even-fees', 'learn.html#lesson=unknown', 'learn'], ['fee-tiers', 'learn.html#lesson=unknown', 'learn'], ['what-a-position-holds', 'learn.html#applied=unknown', 'learn'], ['yield-timing', 'yield-learn.html#lesson=unknown', 'yl']]) {
      await clear(); await navigate(base + own);
      await navigate(base + own + '#main-content');
      assert.equal(await shown(note + '-route-note'), false, own + ': “Skip to content” is not such a link.');
      await navigate(base + link);
      assert.deepEqual([await evaluate('location.pathname'), await shown(note + '-route-note')], [at(own), true], own + ' ' + link);
    }
    console.log('PASS: Experiment, then Learn, returns to each of the 25 lessons, each topic keeps its own place, and a link that names no lesson says so there');

    // A setup in a link survives the way to a lesson and back, whatever a campaign or an app added to the address.
    for (const [page, hash, field, value] of [
      ['loan', loanHash({ ...LOAN_DEFAULTS, borrow: 1250 }), 'loan-borrow', '1250'], ['loop', loopHash({ ...LOOP_DEFAULTS, collateral: 7 }), 'loop-collateral', '7'], ['lst', lstHash({ ...LST_DEFAULTS, collateral: 7 }, 'build'), 'lst-collateral', '7'],
    ]) for (const [added, kept] of [['?utm_source=conference', ''], ['?from=lesson&fbclid=x', '?from=lesson']]) {
      await clear(); await navigate(base + 'lending.html' + added + hash);
      await mode('Learn'); await mode('Experiment');
      assert.deepEqual([await evaluate(`document.getElementById('${field}').value`), await evaluate('location.search + location.hash')], [value, kept + hash], page + ' ' + added);
    }
    console.log('PASS: a lending setup in a link with a campaign tag survives the way to its lesson and back');

    // From a lab to its lessons and back to the same setup, also by way of another lesson and a reload.
    for (const [lab, panel, field, value, first, second] of [
      ['lending.html#experiment', 'lending-experiment', 'loan-borrow', '4200', 'supply-and-collateral', 'borrowing'],
      ['lending.html#loops', 'lending-loops', 'loop-future', '1700', 'borrowing-loop', 'loop-price-fall'],
      ['lending.html#lst-loops', 'lending-lst', 'lst-days', '200', 'wsteth-discount', null],
    ]) {
      const experiment = () => follow(evaluate, "document.getElementById('lending-nav-experiment').click()"), now = () => evaluate(`document.getElementById('${field}').value`);
      await clear(); await navigate(base + lab); await fill(field, value); await settle();
      await follow(evaluate, "document.getElementById('lending-nav-learn').click()");
      assert.equal(await address(), at(first), lab);
      if (second) { await follow(evaluate, `document.querySelector('#lend-lesson-list a[href="${second}"]').click()`); assert.equal(await address(), at(second)); }
      await reload(); await experiment();
      assert.deepEqual([await shown(panel), await now()], [true, value], lab + ' returns with its setup');
      // Come from elsewhere, and the lesson leads to its own chapter's lab.
      await navigate(base); await step(first);
      const href = await evaluate("document.getElementById('lending-nav-experiment').getAttribute('href')");
      assert.equal(href, lab, 'Without a lab to go back to');
      await experiment();
      assert.deepEqual([await shown(panel), await now()], [true, value], 'The reader’s own setup is still there');
    }
    console.log('PASS: lending lessons lead back to the lab and setup the reader came from');

    // The line that says a page is opening waits, so that moving between lessons does not flash it.
    await call('Fetch.enable', { patterns: [{ urlPattern: '*learn-main*', requestStage: 'Request' }] });
    try {
      const held = nextEvent('Fetch.requestPaused');
      await call('Page.navigate', { url: base + 'pool-balances' });
      const request = await held, notice = () => evaluate("getComputedStyle(document.getElementById('app-startup')).visibility");
      const early = await evaluate("({ seen: getComputedStyle(document.getElementById('app-startup')).visibility, age: document.getElementById('app-startup').getAnimations()[0]?.currentTime ?? null })");
      if (early.age !== null && early.age < 400) assert.equal(early.seen, 'hidden');
      await new Promise(resolve => setTimeout(resolve, 700));
      assert.equal(await notice(), 'visible', 'A page that really is slow says it is opening.');
      await call('Fetch.continueRequest', { requestId: request.requestId });
      await until("document.getElementById('app-startup').dataset.state === 'ready'", 'the held page');
    } finally { await call('Fetch.disable'); }
    console.log('PASS: the opening notice appears only on a page that takes longer than a moment');
  } finally {
    await navigate(base);
    await evaluate(`(([local, session]) => { localStorage.clear(); sessionStorage.clear(); for (const [k, v] of local) localStorage.setItem(k, v); for (const [k, v] of session) sessionStorage.setItem(k, v); })(${JSON.stringify(saved)})`);
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  }
}
