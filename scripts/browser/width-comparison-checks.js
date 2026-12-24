import assert from 'node:assert/strict';
import { calculateWidthComparison, DEFAULT_WIDTHS } from '../../public/models/range-width.js';
import { widthHash } from '../../public/lib/width-links.js';
import { fontWidth } from './font-width.js';
import { dragRangeToMax } from './touch-range.js';

const settle = evaluate => evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');

// The slider and both ranges' results fit on one screen, their rows stay level and still, and the inputs open where there is room.
async function checkSharedScreen({ evaluate, navigate, call, base }) {
  const size = (width, height) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
  const open = async () => { await navigate(base + 'about.html'); await navigate(base + 'liquidity.html' + widthHash(DEFAULT_WIDTHS)); await settle(evaluate); };
  const inputs = () => evaluate("(box=>({open:box.open,named:box.querySelector('summary').checkVisibility()}))(document.getElementById('width-inputs'))");
  // A wider font needs a phone as much larger to show the same words.
  const wider = await fontWidth(evaluate);
  for (const [plainWidth, plainHeight, plainLanding] of [[360, 640, 640], [375, 667, 640], [390, 664, 640], [402, 730, 640], [768, 1024, 700], [1024, 768, 560], [1440, 790, 560]]) {
    const [width, height, landing] = plainWidth < 1000 ? [plainWidth, plainHeight, plainLanding].map(value => Math.ceil(value * wider)) : [plainWidth, plainHeight, plainLanding];
    await size(width, height); await open();
    const at = width + 'x' + height + ': ';
    assert.deepEqual(await inputs(), width > 1000 ? { open: true, named: false } : { open: false, named: true }, at + 'inputs');
    // Part of the header scrolls away, as it has for anyone using the slider.
    const landed = await evaluate("document.getElementById('width-price-slider').getBoundingClientRect().top");
    await evaluate("document.getElementById('width-price-slider').scrollIntoView({ block: 'center', behavior: 'instant' })"); await settle(evaluate);
    const seen = await evaluate(`(() => {
      const slider = document.getElementById('width-price-slider'), box = element => element.getBoundingClientRect();
      const row = (range, index) => document.querySelector('.width-result[data-range=' + range + '] dl > div:nth-child(' + index + ')');
      const places = new Set(), last = innerWidth <= 750 ? 3 : 2; let uneven = 0, reach = 0;
      for (let step = 0; step <= 40; step++) {
        slider.value = step * 25; slider.dispatchEvent(new Event('input', { bubbles: true }));
        places.add(Math.round(box(slider).top));
        for (const index of [1, 2, 3]) uneven = Math.max(uneven, Math.abs(box(row('a', index)).top - box(row('b', index)).top));
        reach = Math.max(reach, box(row('b', last)).bottom - box(slider).top);
      }
      return { places: places.size, uneven, reach, room: innerHeight - box(document.querySelector('.topbar')).bottom };
    })()`);
    assert.ok(landed <= landing, at + 'the slider lands at ' + landed);
    assert.equal(seen.places, 1, at + 'the slider moved while it was dragged');
    assert.ok(seen.uneven < 1, at + 'the two results are ' + seen.uneven + 'px out of line');
    assert.ok(seen.reach <= seen.room, at + 'from the slider to the last result takes ' + seen.reach + 'px of ' + seen.room);
  }
  // On a phone no line of the results moves while the price does, also with a large or a small capital.
  for (const plainWidth of [320, 390]) {
    await size(Math.ceil(plainWidth * wider), 700); await open();
    const moved = await evaluate(`(() => {
      const $ = id => document.getElementById(id), slider = $('width-price-slider'), moved = [];
      const set = (field, value) => { field.value = value; field.dispatchEvent(new Event('input', { bubbles: true })); };
      const lines = () => [...document.querySelectorAll('.width-result :is(h3, p, dt, dd, button), #width-current')].map(line => Math.round(line.getBoundingClientRect().top - slider.getBoundingClientRect().top)).join();
      for (const [capital, a, b] of [[5000, 20, 100], [5000, 1, 200], [100, 20, 100], [1000000, 20, 100]]) {
        set($('width-capital'), capital); set($('width-a'), a); set($('width-b'), b); set(slider, 500);
        const first = lines();
        for (let step = 0; step <= 1000; step += 20) { set(slider, step); if (lines() !== first) moved.push([capital, a, b, step]); }
      }
      return moved.slice(0, 6);
    })()`);
    assert.deepEqual(moved, [], plainWidth + 'px: a line of the results moved while the price was dragged');
    await evaluate("document.getElementById('width-reset').click()");
  }
  // The range edges and the holding value follow the results on a phone, and go back beside the slider on a wider screen.
  const order = () => evaluate("[...document.querySelectorAll('#width-price-slider, .width-edges, #width-holding, #width-cards, #width-takeaway')].map(part => part.id || 'edges').join(' ')");
  const PHONE = 'width-price-slider width-cards width-holding edges width-takeaway', WIDE = 'width-price-slider edges width-holding width-cards width-takeaway';
  await size(402, 730); await open(); assert.equal(await order(), PHONE);
  await size(1100, 800); await settle(evaluate); assert.equal(await order(), WIDE);
  await size(402, 730); await settle(evaluate); assert.equal(await order(), PHONE);
  await evaluate("document.getElementById('width-fees-view').click()"); await size(1100, 800); await settle(evaluate);
  await evaluate("document.getElementById('width-balances-view').click()"); assert.equal(await order(), WIDE);
  // Turning the screen opens or closes the inputs, but never closes them under someone typing or over a wrong entry.
  await size(402, 730); await open();
  await size(1100, 800); await settle(evaluate); assert.equal((await inputs()).open, true, 'Inputs open on a computer.');
  await size(402, 730); await settle(evaluate); assert.equal((await inputs()).open, false, 'Inputs close again on a phone.');
  await evaluate("document.getElementById('width-inputs').open=true;document.getElementById('width-a').focus()");
  await size(1100, 800); await settle(evaluate); await size(402, 730); await settle(evaluate);
  assert.equal((await inputs()).open, true, 'The field being typed in stays open.');
  await evaluate("(field=>{field.blur();field.value='0';field.dispatchEvent(new Event('input',{bubbles:true}))})(document.getElementById('width-a'))");
  await size(1100, 800); await settle(evaluate); await size(402, 730); await settle(evaluate);
  assert.equal((await inputs()).open, true, 'A wrong entry stays in view.');
}

export async function checkWidthComparison({ evaluate, click, fill, text, navigate, reload, base, call }) {
  await navigate(base + 'liquidity.html#compare-widths');
  const ownKeys = ['teren-width-comparison-v1', 'teren-experiment-location-v1'];
  const retained = await evaluate(`${JSON.stringify(ownKeys)}.map(key=>[key,localStorage.getItem(key)])`);
  const unrelated = await evaluate("['degenerator-learning-v1','degenerator-experiments-v1','teren-loop-learning-v1'].map(key=>localStorage.getItem(key))");
  try {
    await click('width-reset');
    assert.equal(await evaluate("document.getElementById('width-workspace').hidden"), false);
    assert.equal(await evaluate("document.getElementById('nav-experiment').getAttribute('aria-current')"), 'page');
    assert.match(await text('width-holding'), /\$5,500.00/);
    assert.match(await text('width-takeaway'), /A is narrower/);
    await fill('width-b', '20');
    assert.match(await text('width-takeaway'), /widths are equal/);
    await fill('width-a', '100');
    assert.match(await text('width-takeaway'), /B is narrower/);
    const validDraft = await evaluate("localStorage.getItem('teren-width-comparison-v1')");
    await fill('width-a', '0');
    assert.equal(await evaluate("document.getElementById('width-results').hidden&&document.getElementById('width-share').disabled"), true);
    assert.equal(await evaluate("document.getElementById('width-a').getAttribute('aria-invalid')"), 'true');
    assert.equal(await text('width-a-error'), 'Range A width must be between 1 and 400.');
    assert.equal(await text('width-error'), '', 'An identified field error is not repeated by the model alert.');
    assert.equal(await text('width-inputs-overview'), 'Check the highlighted inputs');
    assert.equal(await text('width-setup-label'), '$5,000.00 each · ETH $2,000.00', 'Valid starting inputs remain informative.');
    assert.equal(await evaluate("localStorage.getItem('teren-width-comparison-v1')"), validDraft);
    await fill('width-capital', '10000000000');
    assert.equal(await text('width-capital-error'), 'Capital per position must be between 1 and 1,000,000,000.');
    assert.equal(await text('width-error'), '');
    assert.equal(await text('width-setup-label'), 'Check capital and starting price');
    assert.equal(await evaluate("localStorage.getItem('teren-width-comparison-v1')"), validDraft);
    await fill('width-capital', '6000');
    assert.equal(await text('width-setup-label'), '$6,000.00 each · ETH $2,000.00', 'The starting summary follows repaired inputs even while another field is invalid.');
    assert.equal(await text('width-inputs-overview'), 'Check the highlighted inputs');
    await fill('width-capital', '5000');
    await fill('width-a', '12.345'); await fill('width-price', '2345.6789');
    assert.equal(await text('width-inputs-overview'), 'A 12.35% · B 20.00% · $5,000.00 each');
    assert.equal(await evaluate("document.getElementById('width-capital-error').hidden&&document.getElementById('width-a-error').hidden"), true);
    await evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new Error('Clipboard unavailable')}}})");
    await click('width-share');
    const shared = await evaluate("document.getElementById('width-share-url').value");
    assert.equal(await evaluate('document.activeElement.id'), 'width-share-url');
    await navigate(base);
    assert.equal(await evaluate("document.getElementById('home-experiment').href"), shared);
    await navigate(shared);
    assert.equal(await evaluate("document.getElementById('width-a').value"), '12.345');
    assert.equal(await evaluate("document.getElementById('width-price').value"), '2345.6789');
    await reload();
    assert.equal(await evaluate("document.getElementById('width-price').value"), '2345.6789');

    const expected = calculateWidthComparison({ ...DEFAULT_WIDTHS, widthA: 12.345, widthB: 20, futurePrice: 2345.6789 });
    for (const range of expected.ranges) {
      await navigate(shared);
      await evaluate(`document.querySelector('[data-width-apply="${range.id}"]').click()`); await settle(evaluate);
      assert.equal(await evaluate('location.hash'), '#range-lab');
      for (const [id, value] of [['cl-lower', range.lowerPrice], ['cl-upper', range.upperPrice], ['cl-future', range.futurePrice], ['cl-fees', 0]]) {
        assert.equal(Number(await evaluate(`document.getElementById('${id}').value`)), value);
      }
      const history = await call('Page.getNavigationHistory');
      await call('Page.navigateToHistoryEntry', { entryId: history.entries[history.currentIndex - 1].id }); await settle(evaluate);
      assert.equal(await evaluate("document.getElementById('width-workspace').hidden"), false);
      assert.equal(await evaluate("document.getElementById('width-a').value"), '12.345');
    }
    await navigate(base + 'liquidity.html' + widthHash(DEFAULT_WIDTHS) + '&a=10');
    assert.match(await text('width-notice'), /repeated inputs.*default setup/);
    await navigate(base + 'liquidity.html#compare-widths');
    await evaluate("localStorage.setItem('teren-width-comparison-v1','{broken')"); await reload();
    assert.match(await text('width-notice'), /previous local comparison could not be read/);
    assert.equal(await evaluate("localStorage.getItem('teren-width-comparison-v1')"), '{broken');
    await click('width-reset');
    await evaluate("document.getElementById('width-price-slider').focus()");
    for (const [key, code] of [['Home', 36], ['End', 35]]) {
      await call('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code });
      await call('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code });
      assert.equal(await evaluate("document.getElementById('width-price-slider').value"), await evaluate("document.getElementById('width-price-slider')." + (key === 'Home' ? 'min' : 'max')));
    }
    assert.deepEqual(await evaluate("['degenerator-learning-v1','degenerator-experiments-v1','teren-loop-learning-v1'].map(key=>localStorage.getItem(key))"), unrelated);
    console.log('PASS: controlled widths, common basket, equal/reversed comparisons, invalid inputs, precise links, Home resume, isolated handoffs and draft recovery');

    for (const width of [390, 320]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true });
      await navigate(base + 'liquidity.html' + widthHash(DEFAULT_WIDTHS));
      await dragRangeToMax({ evaluate, call, fill }, 'width-price-slider');
      assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'), true);
      const cards = await evaluate("Array.from(document.querySelectorAll('.width-result')).map(el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right}})");
      assert.ok(cards[1].top === cards[0].top && cards[1].left >= cards[0].right && cards.every(card => card.left >= 0 && card.right <= width),
        'Both outcomes stand side by side, without overlap or clipping.');
      await evaluate("document.querySelector('.width-edges summary').click();document.querySelector('#width-chart-details summary').click()"); await settle(evaluate);
      assert.ok(await evaluate("Array.from(document.querySelectorAll('#width-price-shortcuts button')).every(button=>button.getBoundingClientRect().height>=44)"));
      assert.ok(await evaluate("Array.from(document.querySelectorAll('#width-gap-chart .chart-label')).every(label=>parseFloat(getComputedStyle(label).fontSize)*label.ownerSVGElement.getBoundingClientRect().width/600>=11.9)"));
      assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'), true);
      await evaluate("document.querySelector('[data-width-price=\"a-lower\"]').click()");
      assert.match(await text('width-cards'), /At the lower edge/);
      const phoneDraft = await evaluate("localStorage.getItem('teren-width-comparison-v1')");
      for (const [id, value] of [['width-capital', '10000000000'], ['width-start', '']]) {
        await fill(id, value);
        assert.equal(await text('width-error'), '');
        assert.equal(await text('width-inputs-overview'), 'Check the highlighted inputs');
        assert.equal(await text('width-setup-label'), 'Check capital and starting price');
        assert.equal(await evaluate("document.getElementById('width-results').hidden&&document.getElementById('width-share').disabled"), true);
        assert.equal(await evaluate("localStorage.getItem('teren-width-comparison-v1')"), phoneDraft);
        assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'), true);
        assert.equal(await evaluate(`document.getElementById('${id}-error').scrollWidth<=document.getElementById('${id}-error').clientWidth`), true);
        await fill(id, id === 'width-capital' ? '5000' : '2000');
      }
      assert.equal(await text('width-inputs-overview'), 'A 20.00% · B 100.00% · $5,000.00 each');
      assert.equal(await evaluate("document.getElementById('width-results').hidden||document.getElementById('width-share').disabled"), false);
      await click('nav-inspect'); await settle(evaluate);
      assert.equal(await evaluate("document.getElementById('width-workspace').hidden"), true);
      await click('nav-experiment'); await settle(evaluate);
      assert.equal(await evaluate('location.hash'), '#experiment');
    }
    await checkSharedScreen({ evaluate, navigate, call, base });
    console.log('PASS: width comparison at 390px/320px, stable native touch dragging, keyboard endpoints, readable charts and primary navigation');
  } finally {
    await evaluate(`${JSON.stringify(retained)}.forEach(([key,value])=>value===null?localStorage.removeItem(key):localStorage.setItem(key,value))`);
    await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  }
}
