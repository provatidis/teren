import { lessonAddress } from '../../public/lib/lesson-pages.js';
import assert from 'node:assert/strict';
import { LEARNING_ROUTES } from '../../public/lib/entry-links.js';
import { checkSkippedYieldPrediction } from './yield-learning-checks.js';

export async function checkPredictions({ evaluate, click, text, navigate, reload, base, call }) {
  const keys = ['degenerator-learning-liquidity-v1', 'passiko-range-learning-v1',
    'passiko-applied-liquidity-v1', 'teren-lending-learning-v1', 'teren-loop-learning-v1', 'teren-lst-learning-v1', 'teren-yield-learning-v1'];
  const saved = await evaluate(`Object.fromEntries(${JSON.stringify(keys)}.map(key => [key, localStorage.getItem(key)]))`);
  const ready = () => evaluate(`new Promise((resolve, reject) => {
    const end = Date.now() + 5000;
    const check = () => {
      const applied = document.getElementById('learn-applied');
      if (!applied || applied.hidden || applied.getAttribute('aria-busy') === 'false') resolve();
      else if (Date.now() > end) reject(new Error('Historical record did not finish loading'));
      else setTimeout(check, 25);
    }; check();
  })`);
  // Every lesson asks one question after the figure.
  const nonvisual = {
    'range-boundaries': [null, 'path'], 'fee-tiers': [null, 'less'],
    'range-management': [null, 'far-ahead'], 'fees-over-time': [null, 'same'],
    'claim-tokens': [null, 'above'], 'period-vs-holding': [null, 'catches'],
    'final-challenge': [null, 'ahead'],
  };
  const done = id => ({ 'range-boundaries': 'Lesson 6 done.', 'final-challenge': 'Challenge done.', 'fee-tiers': 'Lesson 2 done.', 'range-management': 'Lesson 3 done.',
    'fees-over-time': 'Lesson 1 done.', 'claim-tokens': 'Lesson 2 done.', 'period-vs-holding': 'Lesson 3 done.' })[id];
  try {
    for (const width of [1440, 390]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width < 750 });
      await evaluate(`${JSON.stringify(keys)}.forEach(key => localStorage.removeItem(key))`);
      for (const route of Object.keys(LEARNING_ROUTES)) {
        if (route.startsWith('yield-learn.html')) {
          await navigate(base + lessonAddress(route));
          await checkSkippedYieldPrediction({ evaluate, call, reload, text });
          continue;
        }
        const id = route.split('=')[1];
        const prefix = route.startsWith('lending') ? 'lend' : route.includes('#manage=') ? 'manage' : route.includes('#applied=') ? 'applied' : 'learn';
        const result = prefix === 'learn' ? 'learn-results' : prefix + '-observe';
        const selector = `#${prefix}-prediction-field`;
        await navigate(base + lessonAddress(route)); await ready();
        assert.equal(await evaluate(`document.querySelector('${selector} input').checkVisibility()`), true, route + ': choices are visible immediately');
        assert.equal(await evaluate(`document.querySelector('${selector} input:checked') === null`), true);
        // The liquidity lessons have no setup box: the figure above the question carries the setup.
        const poolFirst = prefix === 'learn';
        const setup = await evaluate(`(() => {
          const field = document.querySelector('${selector}');
          const section = field.closest('article');
          const setup = [...section.querySelectorAll('${poolFirst ? '.foundation-pool, .scene-token-figure, .benchmark-figure' : '.learn-setup'}')].find(node => node.checkVisibility());
          return setup ? { text: setup.textContent, size: parseFloat(getComputedStyle(setup).fontSize),
            beforeQuestion: setup.getBoundingClientRect().bottom <= field.getBoundingClientRect().top } : null;
        })()`);
        assert.ok(setup?.text.length > 60, route + ': the prediction has a visible setup');
        if (poolFirst) assert.match(setup.text, id === 'swap-impact' ? /Ready to swap: 10 ETH → USDC[\s\S]*100\.00 ETH[\s\S]*200,000\.00 USDC[\s\S]*Starting pool price: \$2,000\.00 per ETH/
          : id === 'token-balances' ? /Your claim[\s\S]*ETH at \$2,000\.00[\s\S]*1\.2500 ETH[\s\S]*2,500\.00 USDC/
          : id === 'range-boundaries' ? /Your claim[\s\S]*ETH at \$2,000\.00[\s\S]*Lower \$1,800\.00[\s\S]*Upper \$2,200\.00[\s\S]*Inside your range[\s\S]*1\.1889 ETH[\s\S]*2,622\.10 USDC/
          : id === 'fee-break-even' ? /ETH at \$4,000\.00[\s\S]*Holding in your wallet[\s\S]*\$7,500\.00[\s\S]*Your claim in the pool[\s\S]*\$7,071\.07[\s\S]*Gap covered:[\s\S]*\$0\.00 of \$428\.93/
          : id === 'final-challenge' ? /ETH at \$2,000\.00[\s\S]*Holding in your wallet[\s\S]*\$5,000\.00[\s\S]*Your claim in the pool[\s\S]*1\.25 ETH \+ 2,500 USDC[\s\S]*Striped = fees/
          : id === 'loss-vs-profit' ? /ETH at \$2,000\.00[\s\S]*Holding in your wallet[\s\S]*\$5,000\.00[\s\S]*Your claim in the pool[\s\S]*1\.25 ETH \+ 2,500 USDC[\s\S]*your \$5,000\.00 start/
          : /Ready to add: 5 ETH \+ 10,000 USDC → pool[\s\S]*100\.00 ETH[\s\S]*200,000\.00 USDC[\s\S]*Pool price: \$2,000\.00 per ETH/);
        assert.ok((poolFirst || setup.size >= 15) && setup.beforeQuestion, route + ': readable setup precedes the question');
        if (id === 'build') assert.match(setup.text, /Borrow 5,000 USDC → buy ETH with all of it → supply/);
        assert.equal(await evaluate(`document.querySelector('${selector}').closest('.scene-prediction').textContent.includes('scored')`), false);
        assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
        assert.equal(await evaluate(`document.querySelector('${selector}').closest('.scene-prediction').querySelector('button').textContent`), 'Not sure — show me →');
        await evaluate(`document.querySelector('${selector}').closest('.scene-prediction').querySelector('button').focus()`);
        await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r', unmodifiedText: '\r' });
        await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
        assert.equal(await evaluate(`document.getElementById('${result}').hidden`), false, route + ': skip reveals the outcome');
        assert.equal(await evaluate(`document.querySelector('${selector} input:checked') === null`), true, 'Skipping must not invent a prediction');
        assert.doesNotMatch(await text(prefix + '-prediction-feedback'), /Your prediction matches|You expected:/);
        assert.equal(await evaluate(`document.querySelector('#${prefix}-prediction-feedback > strong').textContent`), 'What happens');
        assert.equal(await evaluate(`document.getElementById('${prefix}-prediction-feedback').dataset.state`), 'skipped');
        assert.equal(await evaluate(`document.querySelector('${selector}').closest('.scene-prediction').querySelector('button').textContent`), 'Show the outcome again ↓');
        assert.equal(await evaluate(`document.getElementById('${prefix}-continue').hidden`), true, 'Viewing alone does not complete a lesson');
        if (prefix === 'learn') {
          // The case is its own sentence above the one question: no extra label. The
          // challenge's case is the reader's own example, so it has no sentence and no empty box.
          if (route.endsWith('final-challenge')) assert.equal(await evaluate("document.querySelector('#learn-assessment-form .learn-application-setup').checkVisibility()"), false, route + ': no empty box above the question');
          else assert.ok((await text('learn-application-context')).trim().length > 20, route + ': the question states its case');
          assert.equal(await evaluate("document.querySelectorAll('#learn-assessment-form fieldset').length"), 1, route + ': one question follows the figure');
        } else {
          const label = await text(prefix + '-application-label');
          assert.ok(label.trim().length > 4, route + ': name the next situation');
          assert.doesNotMatch(label, /APPLY|THOUGHT EXPERIMENT|CHANGE THE SITUATION/);
        }
        if (prefix === 'manage' || prefix === 'applied') assert.equal(await evaluate(`document.querySelectorAll('#${prefix}-assessment-form fieldset').length`), 1, route + ': one question follows the figure');
        // Every lending lesson asks one question after the figure: the essentials, the loops and the wstETH lesson.
        if (prefix === 'lend') assert.equal(await evaluate("[...document.querySelectorAll('#lend-form fieldset')].filter(field => field.checkVisibility()).length"), 1, route + ': one question follows the figure');
        const evidenceFits = await evaluate(`Array.from(document.querySelectorAll('.learn-question-evidence')).filter(el => el.checkVisibility()).every(el => {
          const box = el.getBoundingClientRect();
          return box.left >= 0 && box.right <= innerWidth && !!document.getElementById(el.getAttribute('aria-labelledby'))?.textContent;
        })`);
        assert.equal(evidenceFits, true, route + ': question evidence fits and has an accessible heading');
        if (id === 'final-challenge') {
          // Its question opens once both goals are met, and stays when the reader starts again.
          assert.equal(await evaluate("document.getElementById('learn-assessment').checkVisibility()"), false, route + ': the question waits for both goals');
          await click('liquidity-task-example'); await click('liquidity-task-reset');
          assert.equal(await evaluate("document.getElementById('learn-assessment').checkVisibility()"), true, route);
        }
        if (nonvisual[id]) {
          for (const [group, value] of [['reason', nonvisual[id][0]], ['application', nonvisual[id][1]]]) {
            if (value) await evaluate(`document.querySelector('input[name="${prefix}-${group}"][value="${value}"]').click()`);
          }
          if (id === 'final-challenge') {
            await click('learn-check');
            assert.equal(await text('learn-feedback-title'),'Review your setup.','An answer is not judged until both goals are met.');
            assert.equal(await evaluate("document.getElementById('learn-applications-feedback')"),null);
            assert.equal(await evaluate("document.getElementById('learn-continue').hidden"),true);
            await click('liquidity-task-example');
          }
          await click(prefix + '-check');
          assert.equal(await text(prefix + '-feedback-title'), done(id));
        }
        await reload(); await ready();
        assert.equal(await evaluate(`document.getElementById('${result}').hidden`), false, route + ': skipped outcomes restore');
        assert.equal(await evaluate(`document.querySelector('${selector} input:checked') === null`), true);
        assert.equal(await evaluate(`document.querySelector('${selector}').closest('.scene-prediction').querySelector('button').textContent`), 'Show the outcome again ↓', route + ': restored controls distinguish returning from first reveal');
        if (nonvisual[id]) assert.equal(await text(prefix + '-feedback-title'), done(id), 'Skipped completion restores');
      }
    }
  } finally {
    await evaluate(`Object.entries(${JSON.stringify(saved)}).forEach(([key, value]) => value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value))`);
  }
  console.log('PASS: visible predictions across all lesson routes at desktop/mobile sizes, keyboard skip, no fabricated guesses and restored progress');
}
