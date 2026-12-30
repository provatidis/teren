import { lessonAddress } from '../../public/lib/lesson-pages.js';
import assert from 'node:assert/strict';

export async function checkProjectInformation({ evaluate, navigate, base }) {
  for (const page of ['', 'learn.html']) {
    await navigate(base + page);
    const links = await evaluate("Array.from(document.querySelectorAll('.site-footer a')).map(a => ({href:a.getAttribute('href'),target:a.target,rel:a.rel}))");
    assert.deepEqual(links.slice(0, 3).map(link => link.href), ['methods.html', 'https://github.com/provatidis/teren', 'about.html']);
    assert.ok(links.filter(link => !link.href.startsWith('mailto:')).every(link => link.target === '_blank' && link.rel.includes('noopener')));
    assert.ok(links[3].href.startsWith('mailto:hello@teren.sh'));
    assert.ok(links[4].href.startsWith('https://github.com/provatidis/teren/issues/new?'));
  }
  for (const [id, protocol] of [['swap-impact','v2'],['pool-share','v2'],['range-boundaries','v3']]) {
    await navigate(base+lessonAddress('learn.html#lesson='+id));
    // The lesson names its protocol in the note about its example.
    const model=await evaluate("document.querySelector('#learn-essential .learn-about-example p').textContent");
    assert.match(model,new RegExp('Uniswap '+protocol+'-style'));
    assert.doesNotMatch(model,/cp50-v1|cl-range-v1/);
  }
  for (const page of ['about.html', 'methods.html']) {
    await navigate(base + page);
    assert.equal(await evaluate("document.querySelectorAll('h1').length"), 1);
    // Plain pages: their one script only keeps the line being read when a phone is turned.
    assert.match(await evaluate("[...document.querySelectorAll('script')].map(script => new URL(script.src).pathname).join()"), /^[^,]*\/information-entry[^,/]*\.js$/);
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
  }
  assert.match(await evaluate('document.body.textContent'), /A file that passes these checks is not proof of what was on Ethereum/);
  assert.match(await evaluate('document.body.textContent'), /It does not test that range against the record/);
  await navigate(base + 'price-impact');
  await navigate(base + 'liquidity.html');
  assert.match(await evaluate("document.getElementById('lab-full-tab').textContent"),/v2-style/);
  assert.match(await evaluate("document.getElementById('lab-range-tab').textContent"),/v3-style/);
  await navigate(base+'price-impact');
  const levels = await evaluate("Array.from(document.querySelectorAll('h1,h2,h3')).filter(e=>e.getClientRects().length).map(e=>Number(e.tagName.slice(1)))");
  for (let index = 1; index < levels.length; index++) assert.ok(levels[index] <= levels[index - 1] + 1, 'Visible headings do not skip a level.');
  await navigate(base + 'liquidity.html');
  console.log('PASS: static About/Methods, evidence boundaries, feedback/source access, separate-tab preservation and lesson heading order');
}

export async function checkMobileTools({ evaluate, click, navigate, base, call }) {
  for (const width of [390, 320]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true });
    await navigate(base + 'liquidity.html#experiment');
    const shown = () => evaluate("[...document.querySelectorAll('.tool-menu a')].filter(a => a.checkVisibility()).map(a => a.innerText.replace(/\\s+/g, ' ').trim())");
    const expanded = () => evaluate("document.getElementById('more-tools-toggle').getAttribute('aria-expanded')");
    assert.equal(await expanded(), 'false');
    assert.deepEqual(await shown(), ['Full range v2-style', 'Price range v3-style']);
    await click('more-tools-toggle');
    assert.equal(await expanded(), 'true');
    assert.deepEqual(await shown(), ['Full range v2-style', 'Price range v3-style', 'Compare widths', 'Pool mechanics', 'Examples', 'Saved experiments', 'Historical cases']);
    await click('lab-range-tab');
    assert.equal(await expanded(), 'false');
    assert.equal(await evaluate("document.getElementById('lab-range-tab').getAttribute('aria-current')"), 'page');
    await click('nav-inspect');
    assert.deepEqual(await shown(), ['v2 pool', 'v3 position', 'Historical cases']);
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
    for (const page of ['about.html', 'methods.html']) {
      await navigate(base + page);
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
    }
  }
  // Methods: each entry in the contents, and each older link, lands on its own heading below the top bar.
  for (const width of [390, 320]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true });
    await navigate(base + 'methods.html');
    const entries = await evaluate("Array.from(document.querySelectorAll('.methods-contents a')).map(a => ({ id: a.hash.slice(1), name: a.textContent, height: a.getBoundingClientRect().height }))");
    assert.equal(entries.length, 13);
    assert.ok(entries.every(entry => entry.height >= 44), 'Each entry is a full touch target.');
    for (const { id, name } of [...entries, { id: 'models', name: 'Liquidity experiments' }]) {
      await navigate(base + 'methods.html#' + id);
      const landed = await evaluate(`(() => { const target = document.getElementById(${JSON.stringify(id)}), heading = target.matches('h3') ? target : target.querySelector('h2'); const box = heading.getBoundingClientRect(); return { name: heading.textContent, clear: box.top >= document.querySelector('.topbar').getBoundingClientRect().bottom && box.bottom <= innerHeight }; })()`);
      assert.deepEqual(landed, { name, clear: true }, id + ' at ' + width);
    }
  }
  await navigate(base + 'liquidity.html');
  console.log('PASS: compact mobile tools, changing workspace destinations, lab handoff and static information at 390px/320px');
}
