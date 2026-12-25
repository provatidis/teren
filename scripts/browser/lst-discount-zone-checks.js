import assert from 'node:assert/strict';

const AMBER = 'rgb(57, 47, 40)';

// The wstETH market-discount slider is striped where the loan is eligible for liquidation, and each loop's status stands beside it.
// The lender's oracle is chosen right under the slider, because only one of the two follows the discount.
export async function checkLSTDiscountZone({ evaluate, click, fill, text, navigate, reload, base, call }) {
  await navigate(base + 'lending.html#lst-loops');
  const saved = await evaluate('Object.entries(localStorage)');
  const size = async (width, height) => {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
    // Past 750px the page puts its parts back in their wide places with the next frame. Measure after that.
    await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
  };
  const start = async (values = {}, comparing = false) => {
    await click('lst-reset'); await click('lst-view-hold');
    for (const [key, value] of Object.entries(values)) await fill('lst-' + key, String(value));
    if (comparing) await click('lst-compare-toggle');
  };
  const shows = id => evaluate(`document.getElementById('${id}').checkVisibility({ visibilityProperty: true })`);
  const lit = id => evaluate(`getComputedStyle(document.getElementById('${id}')).backgroundColor === '${AMBER}'`);
  const card = async part => [await text(part === 'side' ? 'lst-side-health' : part === 'setup' ? 'lst-carry-health' : 'lst-reference-carry-health'),
    await text('lst-' + (part === 'setup' ? 'carry' : part) + '-status'), await text('lst-' + (part === 'setup' ? 'carry' : part) + '-edge')];
  const stripes = async () => [await shows('lst-discount-zone'), await shows('lst-discount-zone-reference'), await shows('lst-zone-key')];
  const ABOVE = 'Above the liquidation boundary', ELIGIBLE = 'Eligible for liquidation', SAME = 'Same at any discount', KEY = 'Striped = eligible for liquidation.', IGNORES = 'The lender ignores the discount.';
  // Each choice: whether it is the lender's, and what it makes of one wstETH.
  const oracles = () => evaluate("['rate', 'market'].map(mode => { const button = document.getElementById('lst-oracle-' + mode); return (button.getAttribute('aria-pressed') === 'true' ? '* ' : '') + button.textContent; })");
  try {
    // The lab opens with an oracle that ignores this discount, so nothing is striped, and the card and the line under the slider say so.
    await size(402, 730); await navigate(base + 'lending.html#lst-loops'); await start({ 'discount-input': 50 });
    assert.deepEqual([await card('setup'), await stripes(), await lit('lst-carry-preview')], [['1.42', ABOVE, SAME], [false, false, true], false]);
    assert.deepEqual([await text('lst-zone-key'), await oracles()], [IGNORES, ['* Conversion rate 1.236 WETH', 'Market price 0.618 WETH']]);

    // With the market price the stripes start at the boundary the card names.
    await click('lst-oracle-market');
    assert.deepEqual([await text('lst-zone-key'), await stripes(), await oracles()], [KEY, [true, false, true], ['Conversion rate 1.236 WETH', '* Market price 0.618 WETH']]);
    await reload();
    assert.deepEqual([await oracles(), await evaluate("document.getElementById('lst-oracleMode').value")], [['Conversion rate 1.236 WETH', '* Market price 0.618 WETH'], 'market'], 'A reload keeps the choice');
    await fill('lst-discount-input', '29.6');
    assert.deepEqual([(await card('setup')).slice(1), await stripes(), await lit('lst-carry-preview')], [[ABOVE, 'Boundary: 29.65% discount'], [true, false, true], false]);
    await fill('lst-discount-input', '29.7');
    assert.deepEqual([(await card('setup')).slice(1), await stripes(), await lit('lst-carry-preview')], [[ELIGIBLE, 'Boundary: 29.65% discount'], [true, false, true], true]);
    assert.equal(await text('lst-zone-key'), KEY);
    await click('lst-oracle-rate');
    assert.deepEqual([await card('setup'), await stripes(), await lit('lst-carry-preview'), await text('lst-zone-key')], [['1.42', ABOVE, SAME], [false, false, true], false, IGNORES]);
    await click('lst-oracle-market');

    // Comparing: a line and a card for each loop, each with its own boundary, and a reload keeps them.
    await fill('lst-discount-input', '35'); await click('lst-compare-toggle');
    const both = async () => [await card('setup'), await card('reference'), await stripes(), await lit('lst-setup-side'), await lit('lst-reference-preview'), await text('lst-zone-key')];
    const apart = [['0.92', ELIGIBLE, 'Boundary: 29.65% discount'], ['1.23', ABOVE, 'Boundary: 47.24% discount'], [true, true, true], true, false, KEY + ' Top: your setup. Bottom: reference.'];
    assert.deepEqual(await both(), apart);
    await reload();
    assert.deepEqual(await both(), apart);
    await fill('lst-discount-input', '50');
    assert.deepEqual([(await card('reference'))[1], await lit('lst-reference-preview'), await shows('lst-preview-warning')], [ELIGIBLE, true, false], 'The cards say it, so the sentence under them does not repeat it');

    // A field to check: no stale state, stripe or amber, and the room stays, so the field does not move.
    const steady = async at => {
      for (const id of ['days-input', 'discount-input', 'borrowAPR']) {
        const seen = await evaluate(`(() => { const $ = id => document.getElementById('lst-' + id), field = $('${id}'), was = field.value, box = part => part.getBoundingClientRect(), top = () => Math.round(box(field).top - box($('hold')).top), first = top(), out = [];
          for (const value of ['', '-', was]) { field.value = value; field.dispatchEvent(new Event('input', { bubbles: true })); if (Math.abs(top() - first) > 1) out.push('"' + value + '" moved it ' + (top() - first)); } return out; })()`);
        assert.deepEqual(seen, [], id + ' ' + at);
      }
    };
    // With the other oracle neither loop can be striped, so the slider goes back to one plain line.
    const lines = () => evaluate("[...document.querySelectorAll('#lst-slide > .lst-slide-line')].filter(line => line.checkVisibility()).length");
    assert.equal(await lines(), 2);
    await click('lst-oracle-rate');
    assert.deepEqual([await lines(), await stripes(), await text('lst-zone-key'), (await card('reference')).slice(1)], [1, [false, false, true], IGNORES, [ABOVE, SAME]]);
    await click('lst-oracle-market');
    await steady('comparing on a phone');
    await fill('lst-days-input', '');
    assert.deepEqual(await oracles(), ['Conversion rate Check inputs', '* Market price Check inputs']);
    assert.deepEqual([await card('setup'), await card('reference'), await stripes(), await lit('lst-setup-side'), await lit('lst-reference-preview'), await text('lst-carry-value'), await text('lst-reference-carry-value')],
      [['Unavailable', '\u00a0', '\u00a0'], ['Unavailable', '\u00a0', '\u00a0'], [false, false, false], false, false, 'Check inputs', 'Check inputs']);
    await fill('lst-days-input', '365');
    assert.deepEqual([await stripes(), (await card('setup'))[1]], [[true, true, true], ELIGIBLE]);

    // A reference above the LTV limit has no line, status or boundary of its own.
    await fill('lst-reference-target', '50');
    assert.deepEqual([await shows('lst-reference-status'), await shows('lst-reference-edge'), await stripes(), await lit('lst-reference-preview')], [false, false, [true, false, true], false]);

    // Without a loan the discount changes nothing. Eligible through the rates alone, every discount is striped.
    await start({ targetExposure: 1, oracleMode: 'market', 'discount-input': 50 });
    assert.deepEqual([await card('setup'), await stripes()], [['No debt', 'No loan to liquidate', SAME], [false, false, false]]);
    await start({ targetExposure: 5, borrowAPR: 9, 'days-input': 1825 });
    assert.deepEqual([(await card('setup')).slice(1), await stripes(), await lit('lst-carry-preview')], [[ELIGIBLE, SAME], [true, false, true], true]);
    assert.ok(await evaluate("(() => { const zone = document.getElementById('lst-discount-zone'); return zone.getBoundingClientRect().width === zone.parentElement.getBoundingClientRect().width })()"), 'The whole slider is striped');

    // A wider page has the card under the slider. While comparing, the comparison's own cards say it.
    await size(1280, 800); await start({ oracleMode: 'market', 'discount-input': 35 });
    assert.deepEqual([await shows('lst-carry-preview'), await shows('lst-side-now'), await card('side'), await lit('lst-side-now'), await stripes()], [false, true, apart[0], true, [true, false, true]]);
    await steady('on a wide page');
    await size(402, 730); await steady('on a phone'); await size(1280, 800);
    await click('lst-compare-toggle');
    assert.deepEqual([await shows('lst-side-now'), await stripes()], [false, [true, true, true]]);

    // Every phone width, both sliders end to end, wider letters too: nothing moves or spills, the text stays readable,
    // and the thumb stands on the stripes exactly while that loop is eligible. At 1.8× the stripes appear only with time.
    // A conversion rate of 100 makes both prices long, and each stays on its line.
    await size(390, 844); await navigate(base + 'lending.html#lst-loops');
    await evaluate("window.wider = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, window.wider]; true");
    for (const [targetExposure, comparing, spacing, rate = 1.2] of [[3, false, 0], [3, false, 0.03], [3, true, 0], [3, true, 0.03], [1.8, false, 0], [3, false, 0, 100]]) {
      await size(390, 844); await start({ targetExposure, oracleMode: 'market', borrowAPR: 6, rate }, comparing);
      await evaluate(`window.wider.replaceSync('.lst-layout * { letter-spacing: ${spacing}em !important; }')`);
      for (const width of [240, 268, ...Array.from({ length: 19 }, (_, step) => 300 + step * 10), 750, 768, 1280]) {
        await size(width, 844);
        const seen = await evaluate(`(() => {
          const $ = id => document.getElementById('lst-' + id), box = element => element.getBoundingClientRect(), slider = $('discount'), phone = innerWidth <= 750;
          const cards = [...(phone ? ['carry-preview', 'reference-preview'] : ['side-now']), 'zone-key', 'oracle-label', 'oracle-rate', 'oracle-market', 'oracle-note'].map($).filter(part => part.checkVisibility());
          const parts = [$('days'), slider, $('discount-input'), $('stakingAPY'), ...cards, ...cards.flatMap(card => [...card.querySelectorAll('*')])].filter(part => part.checkVisibility() && part.localName !== 'b' && part.id !== 'lst-preview-warning');
          const moved = new Set(), spills = new Set(), wrong = new Set(); let first;
          const set = (part, value) => { part.value = value; part.dispatchEvent(new Event('input', { bubbles: true })); };
          for (const mode of ['rate', 'market']) for (const days of [0, 365, 1825]) { $('oracle-' + mode).click(); set($('days'), days);
            const edges = ['carry-edge', 'reference-edge'].map(id => Number($(id).textContent.match(/([\\d.]+)% discount/)?.[1])).filter(Number.isFinite);
            for (const value of [0, 20, ...edges.flatMap(edge => [edge - .3, edge + .3]), 50]) { set(slider, value);
              const at = mode + ', ' + days + ' days, ' + value + '%', places = parts.map(part => Math.round(box(part).top + scrollY)); first ??= places;
              places.forEach((top, index) => { if (Math.abs(top - first[index]) > 1) moved.add((parts[index].id || parts[index].className) + ' at ' + at); });
              for (const card of cards) for (const part of [card, ...card.querySelectorAll('*')]) if (part.checkVisibility() && part.textContent) { const range = document.createRange(); range.selectNodeContents(part); if (box(range).right > box(card).right + .5) spills.add(part.id || part.className); }
              const line = box(slider), pad = parseFloat(getComputedStyle(slider).paddingLeft), middle = discount => line.left + pad + 14 + (line.width - 2 * pad - 28) * discount / 50;
              for (const [zone, status] of [['discount-zone', 'carry-status'], ['discount-zone-reference', 'reference-status']]) {
                if (zone.endsWith('reference') && !${comparing}) continue;
                const eligible = $(status).textContent === 'Eligible for liquidation', edge = Number($(status.replace('status', 'edge')).textContent.match(/([\\d.]+)% discount/)?.[1]);
                if ((!$(zone).hidden && middle(value) >= box($(zone)).left) !== eligible) wrong.add(status + ' at ' + at);
                if (!$(zone).hidden && edge >= 0 && Math.abs(box($(zone)).left - middle(edge)) > .5) wrong.add(zone + ' starts at ' + at);
              } } }
          return { width: innerWidth, moved: [...moved].slice(0, 6), spills: [...spills], wrong: [...wrong].slice(0, 6), small: cards.flatMap(card => [card, ...card.querySelectorAll('*')]).filter(part => part.checkVisibility() && part.textContent && parseFloat(getComputedStyle(part).fontSize) < 12).map(part => part.id || part.className), slides: Math.max(0, document.documentElement.scrollWidth - innerWidth) };
        })()`);
        assert.deepEqual(seen, { width, moved: [], spills: [], wrong: [], small: [], slides: 0 }, targetExposure + '× ' + (comparing ? 'comparing' : 'alone') + ' at ' + width + 'px with ' + spacing + 'em wider letters and a conversion rate of ' + rate);
      }
    }
    console.log('PASS: the wstETH discount slider is striped where a loan is eligible for liquidation, with each loop’s status beside it and the choice of oracle under it');
  } finally {
    await evaluate(`localStorage.clear(); ${JSON.stringify(saved)}.forEach(([key, value]) => localStorage.setItem(key, value))`);
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  }
}
