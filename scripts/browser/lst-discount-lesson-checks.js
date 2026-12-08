import assert from 'node:assert/strict';
import { readLSTHash } from '../../public/lib/lst-links.js';

export async function checkLSTDiscountLesson({ evaluate, click, fill, text, navigate, reload, base, call, nextEvent }) {
  const lesson = 'lending.html#lst-lesson=discount';
  const stage = () => evaluate("document.getElementById('lst-lesson-scene').dataset.stage");
  const visible = id => evaluate(`document.getElementById(${JSON.stringify(id)}).checkVisibility()`);
  const link = () => evaluate("document.getElementById('lend-explore').href");
  const balances = () => evaluate(`['sale', 'debt', 'health'].map(name => {
    const amount = document.querySelector('#lst-lesson-scene [data-metric="' + name + '"] strong');
    return Number.parseFloat(amount.textContent.replaceAll(',', ''));
  })`);
  const personal = () => evaluate("[localStorage.getItem('teren-lst-loop-draft-v1'), localStorage.getItem('teren-experiment-location-v1')]");
  async function follow(id) {
    const changed = nextEvent('Page.navigatedWithinDocument');
    await click(id);
    await changed;
  }
  async function choose(group, value) {
    await evaluate(`document.querySelector('input[name="lend-${group}"][value="${value}"]').click()`);
  }
  async function checkLedger(id, afterCollateral, afterEquity) {
    const actual = await evaluate(`Object.fromEntries(Array.from(
      document.querySelectorAll('#${id} [data-balance]'),
      row => [row.dataset.balance, Array.from(row.querySelectorAll('td'), cell => parseFloat(cell.textContent))]
    ))`);
    const expected = { collateral: [4, afterCollateral], debt: [3.75, 1.875], equity: [0.75, afterEquity] };
    for (const [balance, pair] of Object.entries(expected)) {
      assert.equal(actual[balance]?.length, 2, balance + ' is shown before and after the event');
      pair.forEach((value, i) => {
        assert.ok(Math.abs(actual[balance][i] - value) < 0.0001, id + ' ' + balance + ': ' + actual[balance]);
      });
    }
  }

  async function exploreLiquidation(width, marketInput) {
    const disclosure = 'lst-liquidation-walkthrough';
    assert.equal(await visible('lend-continue'), true, 'Completion is available without opening the optional event');
    assert.equal(await evaluate(`document.getElementById('${disclosure}').open`), false);
    await evaluate(`document.querySelector('#${disclosure} > summary').click()`);
    assert.equal(await visible('lst-liquidation-ledger'), true);
    const transfers = await evaluate(`Array.from(document.querySelectorAll('#${disclosure} .liquidation-transfers dt'),
      label => [label.textContent, label.nextElementSibling.textContent])`);
    assert.equal(await evaluate(`document.querySelector('#${disclosure} > summary + p').textContent`), 'A liquidator repays 50% of your debt for a 3% bonus. The market and this lender both value each wstETH at 1.125 WETH.');
    assert.match(transfers[0][0], /liquidator.*pays.*lender/i);
    assert.equal(transfers[0][1], '1.875 WETH');
    assert.match(transfers[1][0], /liquidator.*collateral/i);
    assert.equal(transfers[1][1], '1.7167 wstETH');
    await checkLedger('lst-liquidation-ledger', 2.2833333333, 0.69375);

    // The zero-bonus case is one sentence. The panel asks nothing and shows one table.
    assert.equal(await evaluate(`document.querySelectorAll('#${disclosure} fieldset, #${disclosure} input, #${disclosure} button').length`), 0, 'The optional panel has no question of its own');
    assert.equal(await evaluate(`document.querySelectorAll('#${disclosure} table').length`), 1);
    const note = await evaluate(`Array.from(document.querySelectorAll('#${disclosure} > p')).at(-1).textContent`);
    assert.match(note, /The other 0\.05625 WETH is the liquidator’s bonus, and it is what the liquidation costs you\. With no bonus, the collateral taken would be worth exactly the debt it clears, and your position would still be worth 0\.75 WETH after debt\.$/);
    assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'));

    const links = [];
    assert.equal(await evaluate(`document.querySelectorAll('#${disclosure} a').length`), 1, 'One lab link: the bonus is changed in the lab');
    for (const [id, bonus] of [['lst-liquidation-lab', 3]]) {
      assert.equal(await visible(id), true);
      assert.equal(await text(id), 'Try a 3% bonus in the lab ↗');
      const href = await evaluate(`document.getElementById('${id}').href`);
      const url = new URL(href);
      assert.equal(url.searchParams.get('from'), 'lesson');
      assert.equal(url.searchParams.get('show'), 'liquidation');
      assert.equal(url.searchParams.get('ask'), 'bonus', 'The link brings the lesson’s question about the bonus');
      assert.equal(await evaluate(`document.getElementById('${id}').target`), '_blank');
      const shared = readLSTHash(url.hash);
      assert.equal(shared.view, 'hold');
      assert.deepEqual(shared.input, { ...marketInput, repayPercent: 50, bonus });
      links.push({ href, bonus });
    }
    return links;
  }

  await navigate(base + 'lending.html#lst-loops');
  const keys = ['teren-lst-loop-draft-v1', 'teren-experiment-location-v1', 'teren-lst-learning-v1', 'teren-learning-location-v1'];
  const saved = await evaluate(`${JSON.stringify(keys)}.map(k => [k, localStorage.getItem(k)])`);
  const chapter = await evaluate("sessionStorage.getItem('teren-lending-chapter-v1')");
  try {
    for (const width of [1440, 390, 320]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: width < 750 });
      await evaluate("localStorage.removeItem('teren-lst-learning-v1')");
      await navigate(base + 'lending.html#lst-loops');
      await click('lst-view-build');
      await fill('lst-targetExposure', '2.5');
      const original = await personal();
      const learn = width < 750 ? 'lending-nav-learn' : 'lending-start';
      assert.equal(await visible(learn), true);
      await follow(learn);
      assert.equal(await evaluate('location.hash'), '#lst-lesson=discount');
      assert.equal(await stage(), 'start');
      const [startSale, startDebt, startHealth] = await balances();
      assert.ok(startSale > startDebt && startDebt > 0 && startHealth > 1);
      assert.equal(await visible('lend-assessment'), false);

      await evaluate("document.querySelector('#lst-lesson-scene .scene-prediction-show, #lend-money-flow .scene-prediction-show').click()");
      assert.equal(await stage(), 'discount');
      const [sale, debt, health] = await balances();
      assert.ok(sale < startSale);
      assert.equal(debt, startDebt);
      assert.equal(health, startHealth);
      const conversionHref = await link();
      assert.equal(new URL(conversionHref).searchParams.get('from'), 'lesson');
      assert.equal(await evaluate("document.getElementById('lend-explore').target"), '_blank');

      // One prediction, then one question after the figure. No “why” question.
      assert.equal(await text('lend-check-title'), 'Apply the idea');
      assert.deepEqual(await evaluate("[document.querySelectorAll('#lend-form fieldset').length, document.querySelectorAll('input[name=lend-reason]').length]"), [1, 0]);
      assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('input[name=lend-prediction]'), input => input.value)"), ['health-only', 'sale-only', 'both'], 'One, the other, then both: listed as written');
      assert.match(await text('lend-prediction-feedback'), /^What happens\s*The WETH you would keep\. Buyers now offer 4\.5 WETH for the four wstETH, down from 5, and you still owe 3\.75\. You would keep 0\.75 WETH instead of 1\.25\. Your health factor stays at 1\.10, because the lender still counts 1\.25 WETH per wstETH\.$/);
      assert.equal(await text('lend-takeaway'), 'The discount applies to all four wstETH, and the debt does not shrink. So 10% off the price takes 40% of what you would keep. A 25% discount would leave you with zero WETH after repaying. Your health factor would still read 1.10.');
      assert.equal(await text('lend-application-question'), 'What can a discount do at the second lender that it cannot do at the first?');
      assert.equal(await visible('lend-answer-evidence'), false, 'The lab link waits for an answer');
      assert.equal(await evaluate("document.querySelector('[data-lst-lesson-stage=market]').checkVisibility()"), false, 'The second lender’s view waits for an answer');
      // A wrong answer is explained beside it. The lesson is not done, and the optional event stays closed away.
      await choose('application', 'offer');
      await click('lend-check');
      assert.match(await text('lend-application-choices-feedback'), /^Not quite — here’s why\.\s*Buyers offer 1\.125 WETH per wstETH whichever lender holds it: 4\.5 WETH for the four\..*from 1\.10 to 0\.99, and below 1 the loan can be liquidated\.$/);
      assert.equal(await visible('lend-feedback'), false);
      assert.equal(await visible('lst-lesson-followup'), false);
      assert.equal(await visible('lend-continue'), false);
      assert.deepEqual(await evaluate("[document.querySelector('#lend-answer-evidence h4').textContent, document.querySelector('#lend-answer-evidence .learn-question-note').textContent, document.querySelector('#lend-answer-evidence .learn-explore').textContent]"),
        ['See it in the lab', 'Opens this loan at the market-price lender.', 'Open the market-price loan in the lab ↗']);
      await choose('application', 'boundary');
      assert.equal(await visible('lend-answer-evidence'), false, 'A changed answer clears the panel until it is checked');
      await click('lend-check');
      assert.match(await text('lend-application-choices-feedback'), /^That’s right\.\s*The second lender’s count follows buyers down, so a discount lowers its health factor\. This 10% discount is already enough: the health factor falls from 1\.10 to 0\.99, and below 1 the loan can be liquidated\. Buyers still offer the same 4\.5 WETH for the four wstETH\.$/);
      assert.equal(await text('lend-feedback-title'), 'Lesson 1 done.');
      assert.equal(await text('lend-feedback-copy'), 'You followed one discount through two prices. Which one a lender reads decides whether a discount can get your loan liquidated.');
      assert.equal(await evaluate('document.activeElement.id'), 'lend-application-choices-feedback', 'The reader stays with the answer and its explanation');
      assert.equal(await visible('lst-lesson-followup'), true);
      const labHref = await evaluate("document.querySelector('#lend-answer-evidence .learn-explore').href");
      await evaluate("document.querySelector('[data-lst-lesson-stage=market]').click()");
      assert.match(await evaluate("document.querySelector('#lst-lesson-figure .discount-status').textContent"), /^Below 1 the loan can be liquidated\. These balances are before any liquidation\.$/);
      const [sameSale, sameDebt, marketHealth] = await balances();
      assert.deepEqual([sameSale, sameDebt], [sale, debt]);
      assert.ok(marketHealth < 1);
      assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'));

      const marketHref = await link();
      assert.equal(readLSTHash(new URL(labHref).hash).input.oracleMode, 'market', 'The answer’s lab link opens the market-price loan');
      assert.deepEqual(readLSTHash(new URL(labHref).hash), readLSTHash(new URL(marketHref).hash));
      const conversion = readLSTHash(new URL(conversionHref).hash);
      const market = readLSTHash(new URL(marketHref).hash);
      assert.equal(conversion.status, 'ready');
      assert.equal(market.status, 'ready');
      assert.equal(conversion.view, 'hold');
      assert.equal(market.view, 'hold');
      assert.equal(conversion.input.oracleMode, 'rate');
      assert.deepEqual(market.input, { ...conversion.input, oracleMode: 'market' });
      const liquidationLinks = await exploreLiquidation(width, market.input);
      for (const [href, expectedHealth] of [[conversionHref, health], [marketHref, marketHealth]]) {
        await navigate(href);
        assert.equal(await visible('lst-hold'), true);
        assert.equal(await evaluate("document.getElementById('lst-liquidation').open"), false, 'Ordinary experiment handoffs open the position overview');
        assert.equal(Number.parseFloat(await text('lst-health')), expectedHealth);
        assert.equal(Number.parseFloat(await text('lst-debt')), debt);
        await reload();
        assert.deepEqual(await personal(), original, 'Opening or reloading a lesson example preserves the working LST draft and Home resume link');
      }
      for (const { href, bonus } of liquidationLinks) {
        await navigate(href);
        assert.equal(await visible('lst-hold'), true);
        assert.equal(await evaluate("document.getElementById('lst-liquidation').open"), true);
        assert.equal(await evaluate('document.activeElement.id'), 'lst-lesson-prompt', 'The page lands on the lesson’s question, above the panel’s two fields');
        assert.equal(await visible('lst-liquidation-results'), true);
        assert.equal(await evaluate("document.getElementById('lst-bonus').value"), String(bonus));
        assert.equal(await evaluate("document.getElementById('lst-repayPercent').value"), '50');
        const lab = await evaluate(`Object.fromEntries(Array.from(
          document.querySelectorAll('#lst-liquidation-results dt'),
          label => [label.textContent, label.nextElementSibling.textContent]
        ))`);
        assert.equal(lab['WETH repaid by the liquidator'], '1.875 WETH');
        assert.equal(lab['WETH debt remaining'], '1.875 WETH');
        assert.equal(lab['wstETH removed'], bonus ? '1.7167 wstETH' : '1.6667 wstETH');
        assert.equal(lab['Bonus at oracle valuation'], bonus ? '0.05625 WETH' : '0 WETH');
        assert.equal(lab['Net market value after this event'], bonus ? '0.69375 WETH' : '0.75 WETH');
        // The panel's last sentence: set the bonus to zero in the lab and the position is worth what it was.
        await fill('lst-bonus', '0');
        const plain = await evaluate(`Object.fromEntries(Array.from(
          document.querySelectorAll('#lst-liquidation-results dt'),
          label => [label.textContent, label.nextElementSibling.textContent]
        ))`);
        assert.deepEqual([plain['wstETH removed'], plain['Bonus at oracle valuation'], plain['Net market value after this event']], ['1.6667 wstETH', '0 WETH', '0.75 WETH']);
        await reload();
        assert.deepEqual(await personal(), original);
      }
      await navigate(base + lesson);
      assert.equal(await visible('lend-continue'), true, 'Completed advanced lesson restores');
      await follow('lending-nav-experiment');
      assert.equal(await evaluate("document.getElementById('lst-targetExposure').value"), '2.5');
    }
  } finally {
    await evaluate(`${JSON.stringify(saved)}.forEach(([k,v]) => v === null ? localStorage.removeItem(k) : localStorage.setItem(k,v))`);
    await evaluate(chapter === null ? "sessionStorage.removeItem('teren-lending-chapter-v1')" : `sessionStorage.setItem('teren-lending-chapter-v1',${JSON.stringify(chapter)})`);
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  }
  console.log('PASS: LST lesson distinguishes market proceeds, debt and oracle health; both exact scenarios and the original working lab survive desktop and phone handoffs');
  console.log('PASS: one prediction and one question; optional partial liquidation with before/after balances, its zero-bonus sentence and one exact lab handoff at 1440, 390 and 320px');
}
