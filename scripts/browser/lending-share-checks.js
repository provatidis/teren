import assert from 'node:assert/strict';
import { loanHash } from '../../public/lib/lending-links.js';
import { loopHash } from '../../public/lib/loop-links.js';
import { lstHash } from '../../public/lib/lst-links.js';
import { LOAN_DEFAULTS } from '../../public/models/collateral-loan-v2.js';
import { LOOP_DEFAULTS } from '../../public/models/borrowing-loop-v1.js';
import { LST_DEFAULTS } from '../../public/models/lst-loop-v2.js';

export async function checkLendingShareLinks({ evaluate, click, fill, navigate, base }) {
  const page = new URL('lending.html', base).href;
  const referral = '?utm_source=conference&ref=example';
  const lesson = referral + '&from=lesson&show=liquidation';
  const liquidation = { repayPercent: 40, bonusPercent: 7 };
  const cases = [
    { lab: 'loan', daysField: 'loan-days', hash: days => loanHash({ ...LOAN_DEFAULTS, days, borrow: 4300 }, liquidation) },
    { lab: 'loop', daysField: 'loop-days', hash: days => loopHash({ ...LOOP_DEFAULTS, days }, 3, 40, liquidation) },
    { lab: 'lst', daysField: 'lst-days-input', hash: days => lstHash({ ...LST_DEFAULTS, days }, 'hold', { targetExposure: 2 }) },
  ];
  await navigate(page);
  const snapshot = () => evaluate(`[
    ...['teren-experiment-location-v1', 'teren-lst-loop-draft-v1', 'teren-lending-draft-v1', 'teren-liquidation-draft-v1', 'teren-loop-draft-v1'].map(key => ['localStorage', key, localStorage.getItem(key)])
  ]`);
  const saved = await snapshot();
  const bookmark = () => evaluate("JSON.parse(localStorage.getItem('teren-experiment-location-v1')).hash");
  const value = id => evaluate(`document.getElementById('${id}').value`);
  try {
    for (const { lab, daysField, hash } of cases) {
      const bare = page + { loan: '#experiment', loop: '#loops', lst: '#lst-loops' }[lab];
      await navigate(bare);
      await click(lab + '-reset');
      if (lab === 'lst') await click('lst-view-hold');
      await fill(daysField, '60');
      const personal = await snapshot();
      await navigate(page + referral + hash(21));
      assert.equal(await value(daysField), '21', lab + ' opens the linked setup');
      if (lab === 'lst') {
        await click('lst-view-exit');
        assert.match(await evaluate('location.hash'), /&view=exit&/);
        await click('lst-view-hold');
      }
      assert.deepEqual(await snapshot(), personal, lab + ' leaves personal drafts and Home untouched while viewing a link');
      if (lab === 'loan') {
        for (const field of ['loan-budget', 'liquidation-bonusPercent']) {
          await fill(field, '');
          assert.deepEqual(await snapshot(), personal, 'An unfinished edit keeps the personal loan and its own event assumptions together.');
          await navigate(page + referral + hash(21));
        }
      }
      await navigate(bare);
      assert.equal(await value(daysField), '60', lab + ' opens with the last edit on a later visit');
      await navigate(page + referral + hash(21));
      await fill(daysField, '37');
      assert.equal(await bookmark(), hash(37), lab + ' saves the edited link for Home');
      const edited = await snapshot();
      const expected = page + hash(37);
      await evaluate(`Object.defineProperty(navigator, 'clipboard', {
        configurable: true, value: { writeText: async href => { window.copiedLendingSetup = href; } }
      })`);
      await click(lab + '-share');
      assert.equal(await evaluate('window.copiedLendingSetup'), expected, lab + ' copies only the page and edited scenario');
      assert.equal(await evaluate('location.search'), referral);
      await navigate(page + lesson + hash(21));
      await fill(daysField, '42');
      assert.deepEqual(await snapshot(), edited, lab + ' lesson edits stay in their own tab');
      await evaluate(`Object.defineProperty(navigator, 'clipboard', {
        configurable: true, value: { writeText: async () => { throw new Error('Clipboard unavailable'); } }
      })`);
      await click(lab + '-share');
      const fallback = await evaluate(`document.getElementById('${lab}-share-url').value`);
      assert.equal(await evaluate('document.activeElement.id'), lab + '-share-url');
      assert.equal(fallback, page + hash(42), lab + ' offers a clean edited link for manual copying');
      // The landing place left the address on arrival. Referral tags and the lesson marker are still there after sharing.
      assert.equal(await evaluate('location.search'), referral + '&from=lesson', 'Sharing leaves the current tab in its original context');
      await navigate(fallback);
      assert.equal(await value(daysField), '42');
      assert.deepEqual(await snapshot(), edited, lab + ' opening the copied link preserves the working setup');
      await navigate(bare);
      assert.equal(await value(daysField), '37');
      if (lab === 'lst') {
        await click('lst-view-exit');
        assert.equal(await bookmark(), hash(37).replace('view=hold', 'view=exit'), 'Home remembers the current setup’s stage.');
      }
    }
  } finally {
    await evaluate(`${JSON.stringify(saved)}.forEach(([storage, key, value]) => {
      if (value === null) window[storage].removeItem(key); else window[storage].setItem(key, value);
    })`);
  }
  console.log('PASS: the three lending labs keep personal drafts and Home through passive links and lesson edits, save intentional edits and copy clean links');
}
