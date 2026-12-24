import assert from 'node:assert/strict';

export async function checkSdaiCase({ evaluate, fill, navigate, reload, base, call, nextEvent }) {
  const route = 'yield-inspect.html';
  const stages = ['entry', 'size', 'results', 'evidence'];
  const current = () => evaluate('(' + JSON.stringify(stages) + ').filter(id => document.getElementById(id).checkVisibility())');
  async function go(stage) {
    const event = nextEvent('Page.navigatedWithinDocument');
    await evaluate('document.querySelector(\'nav a[href="#' + stage + '"]\').click()');
    await event;
    await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
    assert.deepEqual(await current(), [stage]);
  }
  try {
    await navigate(base);
    // Where the reader was on each page is not a draft or a lesson.
    const stored = () => evaluate("JSON.stringify([localStorage, sessionStorage].map(store => Object.entries(store).filter(([key]) => key !== 'teren-reading-position-v1').sort()))");
    const saved = await stored();
    const opened = nextEvent('Page.loadEventFired');
    await evaluate("document.querySelector('.home-tool[href=\"yield-inspect.html\"]').click()");
    await opened;
    assert.deepEqual(await current(), ['entry']);
    assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('.product-nav a'), link => link.textContent)"), ['Learn', 'Experiment', 'Inspect']);
    const entry = await evaluate("document.getElementById('entry').innerText");
    for (const premise of ['5%', '5.35%', '1,000']) assert.ok(entry.includes(premise));
    assert.doesNotMatch(entry, /183\.96|15%/);
    await go('size');
    assert.match(await evaluate("document.getElementById('size').innerText"), /201\.05/);
    assert.match(await evaluate("document.getElementById('size').innerText"), /At 100 DAI, all three choices fit\s+The simulated YT purchase bought the interest on about 22,713 DAI of principal/);
    await go('results');
    const results = await evaluate("document.getElementById('results').innerText");
    for (const amount of ['183.96', '100.83', '100.41']) assert.ok(results.includes(amount));
    // A reader who multiplies the numbers here reaches the table, and the table is read in words.
    assert.match(results, /By settlement, about 97 minutes after maturity, the deposit had earned 0\.8350%, equivalent to 10\.62% annualized\./);
    assert.match(results, /From 100 DAI, the PT buyer ended with 100\.41 DAI\. Holding sDAI ended at 100\.83: it kept earning the savings rate after the rise, and the PT buyer’s return was fixed at entry\. The YT buyer received 183\.96 DAI for the interest they bought up front\./);
    assert.match(results, /The same 100 DAI purchase of YT would have paid about 88\.53 DAI at scheduled maturity\./);
    // The lab link opens this month as an example, which leaves the reader's own draft alone. The hand-off check follows it.
    const labLink = await evaluate("document.getElementById('case-lab-link').getAttribute('href')");
    assert.match(labLink, /^yield\.html\?from=case&show=path&ask=later#yield=pendle-split-v1&ytPrice=0\.0044&days=30&firstApy=5&secondApy=15&switchDay=13&budget=100$/);
    assert.match(results, /Open this month in the lab →\s+This USDC example uses whole days and ends at maturity\. It takes 5% of YT interest as a fee\. The recorded DAI market took 3%\./);
    await go('evidence');
    const back = nextEvent('Page.navigatedWithinDocument');
    await evaluate('history.back()');
    await back;
    await reload();
    assert.deepEqual(await current(), ['results']);
    await navigate(base + route + '#evidence');
    assert.deepEqual(await current(), ['evidence']);
    const files = await evaluate("Array.from(document.querySelectorAll('#evidence a[href]'), a => a.href)");
    const zip = files.find(href => href.endsWith('.zip'));
    assert.ok(zip, 'The evidence archive is reachable from Inspect.');
    const response = await fetch(zip);
    assert.equal(response.status, 200);
    assert.equal(Buffer.from(await response.arrayBuffer()).readUInt32LE(0), 0x04034b50);
    assert.ok(files.some(href => href.includes('etherscan.io/tx/')));
    assert.match(await evaluate("document.getElementById('evidence').innerText"), /the redemption returned, in log 142\.[\s\S]*to the smallest unit, in logs 230 to 232\./);
    assert.equal(await stored(), saved, 'Inspecting a case does not replace a draft or lesson.');

    await navigate(base + 'liquidity.html#experiment');
    await fill('scenario-future', '3467');
    const inspect = nextEvent('Page.navigatedWithinDocument');
    await evaluate("document.getElementById('nav-inspect').click()");
    await inspect;
    assert.equal(await evaluate("document.getElementById('topic-yield').getAttribute('href')"), route);
    const toYield = nextEvent('Page.loadEventFired');
    await evaluate("document.getElementById('topic-yield').click()");
    await toYield;
    assert.equal(await evaluate("document.querySelector('.topic-nav a[href^=\"liquidity.html\"]').getAttribute('href')"), 'liquidity.html#inspect');
    const toLiquidity = nextEvent('Page.loadEventFired');
    await evaluate("document.querySelector('.topic-nav a[href^=\"liquidity.html\"]').click()");
    await toLiquidity;
    assert.equal(await evaluate("document.getElementById('scenario-future').value"), '3467');
    await evaluate("document.getElementById('scenario-reset').click()");
    for (const width of [390, 320]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true });
      // The address that names the first stage opens at the top, with the case's title on screen, as the others do.
      await navigate(base); await navigate(base + route + '#entry');
      await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
      assert.deepEqual([await evaluate('Math.round(scrollY)'), await evaluate("(r => r.top >= 0 && r.bottom <= innerHeight)(document.querySelector('.case-intro h1').getBoundingClientRect())")], [0, true], '#entry at ' + width);
      await navigate(base + route);
      for (const stage of stages) {
        if (stage !== 'entry') await go(stage);
        assert.ok(await evaluate('document.documentElement.scrollWidth <= ' + width), stage + ' fits ' + width + 'px');
      }
    }
    console.log('PASS: sDAI entry, size limit, settlement outcomes, direct links, navigation history, evidence download and mobile stages');
  } finally {
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
    await navigate(base);
  }
}
