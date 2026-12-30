import { follow } from './follow.js';
import assert from 'node:assert/strict';
import { LESSON_ADDRESSES, lessonRoute } from '../../public/lib/lesson-pages.js';

// Two frames for the page to act, then until a recorded case has loaded: the lesson takes its place only then.
const settle = evaluate => evaluate(`new Promise(resolve => {
  const frames = then => requestAnimationFrame(() => requestAnimationFrame(then));
  const loaded = () => document.querySelector('#learn-applied[aria-busy="true"]:not([hidden])') ? requestAnimationFrame(loaded) : frames(resolve);
  frames(loaded);
})`);
const SAVES = 'Progress saves in this browser.', NO_SAVING = 'Saving is unavailable. You can keep learning in this tab.';
const LIQUIDITY = 'Explore Uniswap v2-style full-range pools and Uniswap v3-style price ranges with interactive examples.';
const YIELD = 'Follow the principal and interest on one deposit, from the split to a sale.';

// What a reader meets above a lesson. On a phone one row names the lesson and opens the list,
// and what a wide screen shows above the lessons waits inside that list.
export async function checkLessonStart({ evaluate, navigate, call, base }) {
  const size = (width, height = 844) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 751 });
  const open = async route => { await navigate(base + route); await settle(evaluate); };
  // Every piece of text a reader can see in one place, in order, up to the lesson's title when one is named.
  const seen = (where, until = null) => evaluate(`(() => {
    const end = ${JSON.stringify(until)} && document.getElementById(${JSON.stringify(until)}), found = [];
    const walk = document.createTreeWalker(document.querySelector(${JSON.stringify(where)}), NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      if (end?.contains(walk.currentNode)) break;
      const said = walk.currentNode.textContent.replace(/\\s+/g, ' ').trim();
      if (said && walk.currentNode.parentElement.checkVisibility()) found.push(said);
    }
    return found;
  })()`);
  const place = (course, title) => evaluate(`(() => {
    const at = element => element.getBoundingClientRect(), list = document.getElementById('${course}'), title = document.getElementById('${title}');
    return { open: list.open, bar: at(list).top, barHeight: at(list.querySelector('summary')).height, title: at(title).top, titleGap: at(title).top - at(list).bottom,
      header: at(document.querySelector('.topbar')).bottom, scroll: scrollY, focus: document.activeElement.id, wide: document.documentElement.scrollWidth > innerWidth };
  })()`);
  const tap = async (selector, press = send => send()) => {
    const at = await evaluate(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    await press(async () => { for (const type of ['mousePressed', 'mouseReleased']) await call('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: 1 }); });
    await settle(evaluate);
  };
  // The same tap on a link to another lesson, which opens that lesson's page.
  const go = selector => tap(selector, send => follow(async action => action === 'tap' ? send() : evaluate(action), 'tap'));
  const landed = async (course, title, what) => {
    const now = await place(course, title);
    assert.equal(now.open, false, what + ' closes the list.');
    assert.equal(now.focus, title, what);
    assert.ok(now.bar >= now.header && now.bar <= now.header + 24, what + ' lands with the lesson’s row just below the header: ' + JSON.stringify(now));
    assert.ok(now.title <= now.header + 130, what + ' lands with its title near the top: ' + JSON.stringify(now));
  };

  await navigate(base);
  const saved = await evaluate('[Object.entries(localStorage), Object.entries(sessionStorage)]');
  try {
    for (const [width, height] of [[390, 844], [320, 700], [750, 900]]) {
      await size(width, height);
      for (const [route, course, title, above] of [
        ['learn.html', 'learn-course', 'learn-lesson-title', ['Liquidity essentials', LIQUIDITY, 'LESSON 1 OF 7', 'All lessons', '⌄']],
        ['lending-learn.html', 'lend-course', 'lend-title', ['Lending essentials', 'Supply, borrow, change conditions and compare responses.', 'LESSON 1 OF 4', 'All lessons', '⌄', 'Hypothetical example']],
        ['yield-learn.html', 'yl-course', 'yl-title', ['Yield trading essentials', YIELD, 'LESSON 1 OF 4', 'All lessons', '⌄']],
      ]) {
        await evaluate('localStorage.clear(); sessionStorage.clear()');
        await open(route);
        assert.deepEqual(await seen('#app-content', title), above, route + ' at ' + width);
        const start = await place(course, title);
        assert.deepEqual([start.scroll, start.open, start.wide], [0, false, false], route + ' at ' + width);
        assert.ok(start.title < height * 2 / 3, route + ' shows its first lesson on the first screen at ' + width + ': ' + start.title);
        assert.ok(start.barHeight >= 44, 'The row that opens the list is easy to tap.');
      }
    }

    // Each chapter says which lesson this is and what kind of example it uses, once.
    await size(390);
    for (const [route, course, title, row] of [
      ['break-even-fees', 'learn-course', 'learn-lesson-title', ['LESSON 5 OF 7', 'All lessons', '⌄']],
      ['fee-tiers', 'learn-course', 'manage-title', ['LESSON 2 OF 3', 'All lessons', '⌄', 'Hypothetical situation · Uniswap v3-style']],
      ['what-a-position-holds', 'learn-course', 'applied-title', ['LESSON 2 OF 3', 'All lessons', '⌄', 'Checked historical record · Uniswap v3']],
      ['borrowing', 'lend-course', 'lend-title', ['LESSON 2 OF 4', 'All lessons', '⌄', 'Hypothetical example']],
      ['loop-price-fall', 'lend-course', 'lend-title', ['LESSON 2 OF 3', 'All lessons', '⌄', 'Hypothetical example']],
      ['wsteth-discount', 'lend-course', 'lend-title', ['LESSON 1 OF 1', 'All lessons', '⌄', 'Optional advanced lesson · Hypothetical example']],
      ['why-buy-pt-or-yt', 'yl-course', 'yl-title', ['LESSON 2 OF 4', 'All lessons', '⌄']],
    ]) {
      await open(route);
      assert.deepEqual((await seen('#app-content', title)).slice(2), row, route);
      await landed(course, title, route);
    }

    // The list holds what left the page, and closes on the way to a lesson.
    await open('break-even-fees'); await tap('#learn-course summary');
    assert.deepEqual((await seen('#learn-course')).slice(0, 9), ['LESSON 5 OF 7', 'All lessons', '⌄', 'Essentials', 'Range choices', 'Real positions', SAVES, 'Liquidity essentials', '0 of 7 done']);
    assert.ok(await evaluate("[...document.querySelectorAll('.learn-entry-links a')].every((a, i, all) => a.getBoundingClientRect().height >= 44 && a.getBoundingClientRect().top === all[0].getBoundingClientRect().top)"), 'The three chapters share one row of touch targets.');
    await go('.learn-entry-links a[href="where-fees-go"]'); await landed('learn-course', 'applied-title', 'Real positions, from the list');
    await tap('#learn-course summary'); await tap('.learn-entry-links a[href="where-fees-go"]'); await landed('learn-course', 'applied-title', 'The chapter already open');
    await tap('#learn-course summary'); await go('.learn-entry-links a[href="price-impact"]'); await landed('learn-course', 'learn-lesson-title', 'Essentials, from the list');
    await open('lending-learn.html'); await tap('#lend-course summary');
    assert.deepEqual((await seen('#lend-course')).slice(1, 7), ['All lessons', '⌄', '0 of 1 done', SAVES, '1 · Lending essentials', '2 · Borrowing loops']);
    await go('#lend-chapter-loops'); await landed('lend-course', 'lend-title', 'Borrowing loops, from the list');
    await tap('#lend-course summary');
    assert.equal((await seen('#lend-course'))[3], '0 of 3 done');
    await open('pt-and-yt'); await tap('#yl-course summary');
    assert.deepEqual((await seen('#yl-course')).slice(0, 5), ['LESSON 1 OF 4', 'All lessons', '⌄', '0 of 4 done', SAVES]);

    // A link that opens no lesson still says so above the row.
    await open('learn.html#lesson=unknown');
    assert.match((await seen('#app-content', 'learn-course'))[2], /^That lesson link could not be opened\./);

    // Turning the phone sideways brings the parts back above the lessons, and turning it again puts them away.
    await open('learn.html'); await size(844, 390); await settle(evaluate);
    assert.deepEqual((await seen('#app-content', 'learn-lesson-title')).slice(0, 10), ['LEARN BY DOING', 'Liquidity essentials', LIQUIDITY, 'Start lesson 1 ↓', 'Essentials', 'Range choices', 'Real positions', 'Open any lesson', SAVES, 'All lessons']);
    await size(390); await settle(evaluate);
    assert.deepEqual((await seen('#app-content', 'learn-lesson-title')).slice(1, 5), [LIQUIDITY, 'LESSON 1 OF 7', 'All lessons', '⌄']);

    // A turned page matches one opened that way: the list open beside a lesson and folded above it, the open
    // lesson in sight in it, and the recorded case's chart on the canvas for that width.
    const stand = () => evaluate(`(() => {
      const course = document.querySelector('.learn-course'), sidebar = course.closest('.learn-sidebar').getBoundingClientRect(), here = course.querySelector('[aria-current=step]'), row = here.getBoundingClientRect();
      const chart = document.getElementById('applied-chart');
      return { open: course.open, inSight: here.checkVisibility() && row.top >= sidebar.top - 1 && row.bottom <= sidebar.bottom + 1, chart: chart && [chart.getAttribute('viewBox'), Math.round(chart.getBoundingClientRect().height)], focus: document.activeElement.id };
    })()`);
    // The top line on the screen, once the page has stood still, and where it stands below the header after a turn.
    const note = () => evaluate(`new Promise(done => setTimeout(() => {
      const edge = document.querySelector('.topbar').getBoundingClientRect().bottom, below = line => line.getBoundingClientRect().top - edge;
      window.lineRead = [...document.querySelectorAll('.learn-lesson:not([hidden]) :is(h2, h3, p, li, legend, label, figcaption, dt, dd, th, td, svg[role="img"], strong, output, summary, button)')].filter(line => line.checkVisibility() && line.getBoundingClientRect().height && below(line) >= 0).sort((a, b) => below(a) - below(b))[0];
      window.lineStood = below(lineRead); done();
    }, 250))`);
    const kept = async what => {
      const now = await evaluate(`({ stood: lineStood, stands: lineRead.getBoundingClientRect().top - document.querySelector('.topbar').getBoundingClientRect().bottom, ended: scrollY >= document.documentElement.scrollHeight - innerHeight - 2, seen: innerHeight })`);
      // A line far down a tall screen comes into view on a low one, and the end of the page can stop a line short of its place.
      const place = Math.min(now.stood, now.seen / 2);
      assert.ok(Math.abs(now.stands - place) <= 3 || (now.stood > now.seen / 3 && now.stands >= 0 && now.stands < now.seen) || (now.ended && now.stands > now.stood && now.stands < now.seen), what + ': the line being read moved: ' + JSON.stringify(now));
    };
    for (const [route, title] of [['fee-tiers', 'manage-title'], ['position-vs-holding', 'applied-title'], ['break-even-fees', 'learn-lesson-title'], ['health-factor', 'lend-title'], ['yield-timing', 'yl-title']]) {
      if (!lessonRoute(route)) throw new Error('No such lesson: ' + route);
      const opened = {};
      for (const [way, width, height] of [['upright', 390, 844], ['sideways', 844, 390]]) { await size(width, height); await open(route); opened[way] = [await seen('#app-content', title), await stand()]; }
      assert.deepEqual([opened.upright[1].open, opened.sideways[1].open], [false, true], route);
      // Still sideways, and part way into the lesson.
      await evaluate(`scrollTo({ top: scrollY + 400, behavior: 'instant' })`); await note();
      await size(390, 844); await settle(evaluate);
      const upright = await stand();
      assert.deepEqual([await seen('#app-content', title), upright.open, upright.chart], [opened.upright[0], false, opened.upright[1].chart], route + ' turned upright');
      await kept(route + ' turned upright'); await note();
      await size(844, 390); await settle(evaluate);
      const sideways = await stand();
      assert.deepEqual([await seen('#app-content', title), sideways.open, sideways.inSight, sideways.chart], [opened.sideways[0], true, true, opened.sideways[1].chart], route + ' turned sideways');
      await kept(route + ' turned sideways');
    }
    // The line being read stays where it was, near the start of a lesson and deep inside one, on a large phone,
    // on one that keeps the phone arrangement both ways and on a tablet, which keeps the wide one. In one lesson a table can fill the screen.
    const LARGE = [[844, 390], [390, 844]], USUAL = [[750, 334], [402, 670]], TABLET = [[1180, 697], [820, 1057]], both = ([sideways, upright]) => [[sideways, upright], [upright, sideways]];
    for (const [route, depths, phones] of [['wsteth-discount', [150, 500, 700], [LARGE, USUAL]], ['fee-tiers', [150, 500, 700], [LARGE, USUAL, TABLET]], ['pt-and-yt', [150, 500, 700], [LARGE]], ['supply-and-collateral', [150, 500, 700], [LARGE, USUAL, TABLET]], ['repay-or-add-collateral', [1100], [LARGE, USUAL]]]) for (const depth of depths) for (const [from, to] of phones.flatMap(both)) {
      await size(...from); await open(route);
      await evaluate(`scrollTo({ top: scrollY + ${depth}, behavior: 'instant' })`); await note();
      await size(...to); await settle(evaluate); await kept(`${route}, ${depth}px in, turned to ${to[0]}px`);
    }
    // Safari goes to the top of the page as a phone is turned upright, where the header is at its tallest.
    for (const [route, depth] of [['pt-and-yt', 300], ['wsteth-discount', 500]]) {
      await size(844, 390); await open(route);
      await evaluate(`scrollTo({ top: scrollY + ${depth}, behavior: 'instant' }); matchMedia('(max-width: 750px)').addEventListener('change', () => scrollTo({ top: 0, behavior: 'instant' }), { once: true })`); await note();
      await size(390, 844); await settle(evaluate); await kept(`${route}, sent to the top by a turn`);
    }
    // Every lesson opened on a short screen, a phone on its side or a low laptop window, is in sight in its list.
    for (const [width, height] of [[844, 390], [1280, 600]]) {
      await size(width, height); const hidden = [];
      for (const address of LESSON_ADDRESSES) { await open(address); if (!(await stand()).inSight) hidden.push(address); }
      assert.deepEqual(hidden, [], `Lessons the list leaves out of sight at ${width} by ${height}`);
    }
    // The keyboard's place on a lesson goes to the row when the list folds, and stays when it does not.
    await size(844, 390); await open('fee-tiers'); await evaluate("document.querySelector('#learn-course [aria-current=step]').focus()");
    await size(390); await settle(evaluate);
    assert.ok(await evaluate("document.activeElement.matches('#learn-course > summary')"), 'The row takes the keyboard’s place from a lesson folded away.');
    await evaluate("document.querySelector('#learn-course > summary').click(); document.querySelector('#learn-course [aria-current=step]').focus()");
    await size(844, 390); await settle(evaluate);
    assert.ok(await evaluate("document.activeElement.matches('#learn-course [aria-current=step]')"), 'A lesson still listed keeps the keyboard’s place.');

    // The liquidity list shows the chapter you are in, marks it, and leaves the other two to their links.
    for (const [route, row, chapter, other] of [
      ['concentrated-liquidity', 'LESSON 6 OF 7', ['Essentials', 'Liquidity essentials', '0 of 7 done', '#learn-lesson-list', 7], ['Choosing and managing a range', 'Two real liquidity positions']],
      ['out-of-range', 'LESSON 3 OF 3', ['Range choices', 'Choosing and managing a range', '0 of 3 done', '#manage-lesson-list', 3], ['Liquidity essentials', 'Two real liquidity positions']],
      ['position-vs-holding', 'LESSON 3 OF 3', ['Real positions', 'Two real liquidity positions', '0 of 3 done', '#applied-lesson-list', 3], ['Liquidity essentials', 'Choosing and managing a range']],
    ]) {
      const [name, heading, done, list, lessons] = chapter;
      for (const [width, height] of [[390, 844], [320, 700]]) {
        await size(width, height); await open(route); await tap('#learn-course summary');
        const shown = await seen('#learn-course');
        assert.deepEqual(shown.slice(0, 9), [row, 'All lessons', '⌄', 'Essentials', 'Range choices', 'Real positions', SAVES, heading, done], route + ' at ' + width);
        for (const text of other) assert.ok(!shown.includes(text), route + ' leaves out “' + text + '”.');
        const menu = await evaluate(`(() => { const at = e => e.getBoundingClientRect(), course = document.getElementById('learn-course'), items = [...course.querySelectorAll('ol a')].filter(a => a.checkVisibility()), here = course.querySelector('ol a[aria-current=step]');
          return { items: items.length, inList: items.every(a => a.closest('${list}')), here: at(here).bottom - at(course).top, marked: [...course.querySelectorAll('.learn-entry-links a')].filter(a => a.getAttribute('aria-current') === 'true').map(a => a.textContent),
            bold: [...course.querySelectorAll('.learn-entry-links a')].filter(a => getComputedStyle(a).fontWeight >= 700).map(a => a.textContent), wide: document.documentElement.scrollWidth > innerWidth }; })()`);
        assert.deepEqual([menu.items, menu.inList, menu.marked, menu.bold, menu.wide], [lessons, true, [name], [name], false], route + ' at ' + width);
        if (lessons === 3) assert.ok(menu.here < height - 84, 'The open lesson is on the first screen of the list at ' + width + ': ' + menu.here);
      }
    }
    // Moving on to another chapter moves the list with it.
    await size(390); await open('where-fees-go'); await tap('#learn-course summary'); await go('.learn-entry-links a[href="range-width"]');
    await tap('#learn-course summary');
    assert.deepEqual((await seen('#learn-course')).slice(7, 9), ['Choosing and managing a range', '0 of 3 done']);

    // Wider than a phone, the start is as it was.
    for (const width of [751, 1280]) {
      await size(width, 900); await evaluate('localStorage.clear(); sessionStorage.clear()');
      for (const [route, title, first, last] of [
        ['learn.html', 'learn-lesson-title', ['LEARN BY DOING', 'Liquidity essentials', LIQUIDITY, 'Start lesson 1 ↓', 'Essentials', 'Range choices', 'Real positions', 'Open any lesson', SAVES, 'All lessons', '⌄', 'Liquidity essentials', '0 of 7 done'], ['LESSON 1 OF 7', 'Swaps & price impact']],
        ['range-width', 'manage-title', ['LEARN BY DOING'], ['LESSON 1 OF 3', 'Hypothetical situation', 'Uniswap v3-style']],
        ['where-fees-go', 'applied-title', ['LEARN BY DOING'], ['LESSON 1 OF 3', 'Checked historical record', 'Uniswap v3 · Recorded case']],
        ['lending-learn.html', 'lend-title', ['LEARN BY DOING · LENDING', 'Lending essentials', 'Supply, borrow, change conditions and compare responses.', 'Four lessons · Open any lesson', SAVES, 'All lessons', '⌄', '1 · Lending essentials'], ['LESSON 1 OF 4', 'Hypothetical example']],
        ['yield-learn.html', 'yl-title', ['LEARN BY DOING', 'Yield trading essentials', YIELD, 'Four lessons · Open any lesson', SAVES, 'All lessons', '0 of 4 done', '⌄', '1'], ['LESSON 1 OF 4']],
      ]) {
        await open(route);
        const above = await seen('#app-content', title);
        assert.deepEqual([above.slice(0, first.length), above.slice(-last.length)], [first, last], route + ' at ' + width);
        // Beside the lesson there is room for every chapter.
        if (route.startsWith('learn.html')) for (const heading of ['Liquidity essentials', 'Choosing and managing a range', 'Two real liquidity positions']) assert.ok((await seen('#learn-course')).includes(heading), heading + ' at ' + width);
      }
    }

    // A reader whose progress is not being saved is told on the page, not inside a closed list.
    const full = await call('Page.addScriptToEvaluateOnNewDocument', { source: "Storage.prototype.setItem = function () { throw new DOMException('Storage full', 'QuotaExceededError'); };" });
    try {
      await size(390);
      for (const [route, course] of [['learn.html', 'learn-course'], ['range-width', 'learn-course'], ['where-fees-go', 'learn-course'], ['lending-learn.html', 'lend-course'], ['yield-learn.html', 'yl-course']]) {
        await open(route);
        // Yield saves only once the reader acts.
        if (course === 'yl-course') { await evaluate("document.querySelector('#yl-prediction-field input').click()"); await settle(evaluate); }
        assert.equal((await seen('#app-content', course)).at(-1), NO_SAVING, route);
        assert.ok(!(await seen('#' + course)).includes(SAVES), route);
      }
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: full.identifier }); }
  } finally {
    await navigate(base);
    await evaluate(`(([local, session]) => { localStorage.clear(); sessionStorage.clear(); for (const [k, v] of local) localStorage.setItem(k, v); for (const [k, v] of session) sessionStorage.setItem(k, v); })(${JSON.stringify(saved)})`);
    await size(1280, 900);
  }
  console.log('PASS: the start of every lesson page on a phone (one row that names the lesson and opens the list, what waits inside it, landings, turning the phone, a saving warning on the page), and unchanged from 751px');
}
