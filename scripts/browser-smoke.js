import { checkLPEconomics } from './browser/lp-economics-checks.js';
import { checkHomeProgress } from './browser/home-progress-checks.js';
import { checkHomeExamples } from './browser/home-example-checks.js';
import { checkOneFall } from './browser/one-fall-checks.js';
import { checkExtraTen } from './browser/extra-ten-checks.js';
import { checkLessonStart } from './browser/lesson-start-checks.js';
import { checkLessonPages } from './browser/lesson-pages-checks.js';
import { checkProgressReset } from './browser/progress-reset-checks.js';
import { checkMotion } from './browser/motion-checks.js';
import { checkLoanInterest } from './browser/loan-interest-checks.js';
import { checkLoanBoard, checkLoopBoard, checkLSTBoard } from './browser/loan-board-checks.js';
import { checkLoanAfter } from './browser/loan-after-checks.js';
import { checkLoopPrice } from './browser/loop-price-checks.js';
import { checkLoopPair } from './browser/loop-pair-checks.js';
import { checkLendingLessonHandoffs } from './browser/lending-lesson-handoff-checks.js';
import { checkLendingArrivals } from './browser/lending-arrival-checks.js';
import { checkLendingCards } from './browser/lending-card-checks.js';
import { checkOtherTabProgress, checkOtherTabOpening } from './browser/other-tab-checks.js';
import { checkLendingShareLinks } from './browser/lending-share-checks.js';
import { checkFeeFlow } from './browser/fee-flow-checks.js';
import { checkLSTLoops } from './browser/lst-loop-checks.js';
import { checkLSTDiscountLesson } from './browser/lst-discount-lesson-checks.js';
import { checkLSTTargets } from './browser/lst-target-checks.js';
import { checkLSTComparison } from './browser/lst-comparison-checks.js';
import { checkLSTDiscountZone } from './browser/lst-discount-zone-checks.js';
import { checkWeekReplay, checkMobileWeekReplay } from './browser/week-replay-checks.js';
import { checkMatchedComparison } from './browser/matched-comparison-checks.js';
import { checkWidthComparison } from './browser/width-comparison-checks.js';
import { checkExperiencedExperiments } from './browser/experienced-experiment-checks.js';
import { checkFeeContext } from './browser/fee-context-checks.js';
import { checkPredictions } from './browser/prediction-checks.js';
import { checkLessonFeedback } from './browser/lesson-feedback-checks.js';
import { checkVisualLessonPilots } from './browser/visual-lesson-checks.js';
import { checkFoundationLessons } from './browser/foundation-lesson-checks.js';
import { checkSandboxLessons } from './browser/sandbox-lesson-checks.js';
import { checkLabLessons } from './browser/lab-lesson-checks.js';
import { checkLaterLessonHandoffs } from './browser/later-lesson-handoff-checks.js';
import { checkFoundationMotion, checkRangePicks } from './browser/watchable-change-checks.js';
import { checkPoolFirstLesson } from './browser/pool-first-checks.js';
import { checkLendingScenes } from './browser/lending-scene-checks.js';
import { checkLoanConditionLesson } from './browser/loan-condition-checks.js';
import { checkLoanResponseLesson } from './browser/loan-response-checks.js';
import { checkLoopStressLesson } from './browser/loop-stress-checks.js';
import { checkSteadyLessons } from './browser/steady-lesson-checks.js';
import { checkReviewPolish } from './browser/review-polish-checks.js';
import { checkOwnSetups } from './browser/own-setup-checks.js';
import { checkComparisonLessons } from './browser/comparison-lesson-checks.js';
import { checkBenchmarkLesson } from './browser/benchmark-lesson-checks.js';
import { checkFeeLesson } from './browser/fee-lesson-checks.js';
import { checkRangeLesson } from './browser/range-lesson-checks.js';
import { checkBorrowingLoops } from './browser/borrowing-loop-checks.js';
import { checkProjectInformation, checkMobileTools } from './browser/clarity-checks.js';
import { checkLending } from './browser/lending-checks.js';
import { checkLoanConsequences } from './browser/loan-consequence-checks.js';
import { checkLabRisk } from './browser/lab-risk-checks.js';
import { checkManagementLearning, checkMobileManagementLearning } from './browser/management-learning-checks.js';
import { checkLessonConsistency, checkMobileLessonConsistency } from './browser/lesson-consistency-checks.js';
import { checkAppliedLearning, checkMobileAppliedLearning } from './browser/applied-learning-checks.js';
import { checkMobileInspect } from './browser/inspect-checks.js';
import { checkExperimentFlow } from './browser/flow-checks.js';
import { checkPolish } from './browser/polish-checks.js';
import { checkControls } from './browser/control-checks.js';
import { checkSliderTouch } from './browser/slider-touch-checks.js';
import { checkZoomedPhone } from './browser/zoomed-phone-checks.js';
import { checkLargerText } from './browser/larger-text-checks.js';
import { checkWholeAmounts } from './browser/whole-amount-checks.js';
import { checkFirefoxHelp } from './browser/firefox-checks.js';
import { checkSafariHelp } from './browser/safari-checks.js';
import { checkReplay, checkMobileReplay } from './browser/replay-checks.js';
import { checkNavigation, checkMobileNavigation } from './browser/navigation-checks.js';
import { checkWorkspaces } from './browser/workspace-checks.js';
import { checkToolMenu } from './browser/tool-menu-checks.js';
import { checkExamples } from './browser/example-checks.js';
import { checkLearning, checkMobileLearning } from './browser/learning-checks.js';
import { checkLearningApplications } from './browser/learning-application-checks.js';
import { checkPositions, checkMobilePositions } from './browser/position-checks.js';
import { checkSavedExperiments, checkMobileSavedExperiments } from './browser/saved-experiment-checks.js';
import { checkSavedComparison } from './browser/saved-comparison-checks.js';
import { checkSavedList } from './browser/saved-list-checks.js';
// Optional real-browser smoke test, using Chromium's DevTools protocol and Node built-ins.
import assert from 'node:assert/strict';
import { checkEntry } from './browser/entry-checks.js';
import { checkSdaiCase } from './browser/sdai-case-checks.js';
import { checkSplitYield } from './browser/split-yield-checks.js';
import { checkEqualRates } from './browser/equal-rates-checks.js';
import { checkPhoneStarts } from './browser/phone-start-checks.js';
import { checkTurnedLabs } from './browser/turned-lab-checks.js';
import { checkHoldingBand } from './browser/holding-band-checks.js';
import { checkSetupBoxes } from './browser/setup-box-checks.js';
import { checkYieldHandoffs } from './browser/yield-handoff-checks.js';
import { checkYieldLearning } from './browser/yield-learning-checks.js';
import { checkStartup } from './browser/startup-checks.js';
import { checkFailedReadings, checkLateRecords, checkSnapshotMessages } from './browser/late-record-checks.js';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const profile = await mkdtemp(join(tmpdir(), 'teren-browser-'));
const children = [];
let socket;
let sequence = 0;
const pending = new Map();
const errors = [];
const loadingFrames = new Set();

function start(command, args, options, pattern) {
  const child = spawn(command, args, options);
  children.push(child);
  return new Promise((resolve, reject) => {
    let output = '';
    // Chrome has needed more than 15 seconds to start on GitHub's machines.
    const timer = setTimeout(() => reject(new Error(`Startup timed out: ${command}\n${output}`)), 60000);
    const read = (chunk) => {
      output += chunk;
      const match = output.match(pattern);
      if (match) { clearTimeout(timer); resolve(match[1]); }
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.once('error', (error) => { clearTimeout(timer); reject(error); });
    child.once('exit', (code) => { clearTimeout(timer); reject(new Error(`${command} exited ${code}\n${output}`)); });
  });
}

function call(method, params = {}) {
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      const context = method === 'Runtime.evaluate' ? '\n' + params.expression?.slice(0, 250) : '';
      reject(new Error(`DevTools timed out: ${method}${context}`));
    }, 15000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || 'Browser evaluation failed');
  return result.result.value;
}

const text = (id) => evaluate(`document.getElementById(${JSON.stringify(id)}).textContent`);
const click = (id) => evaluate(`document.getElementById(${JSON.stringify(id)}).click()`);
const fill = (id, value) => evaluate(`(() => { const el = document.getElementById(${JSON.stringify(id)}); el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event('input', { bubbles: true })); })()`);

async function waitForStartup() {
  await call('Page.bringToFront');
  const deadline = Date.now() + 10000;
  const inspect = () => evaluate(`(() => {
    const notice = document.getElementById('app-startup');
    return { url: location.href, loaded: document.readyState !== 'loading',
      state: notice?.dataset.state || 'ready', message: notice?.textContent };
  })()`);
  // A saved setup can redirect between topics after the first document loads.
  // Poll outside that document so replacing it cannot destroy the readiness wait.
  while (Date.now() < deadline) {
    try {
      const page = await inspect();
      if (page.state === 'failed') throw new Error(page.message);
      if (page.loaded && page.state === 'ready' && !loadingFrames.size) {
        await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
        const settled = await inspect();
        if (settled.url === page.url && settled.loaded && settled.state === 'ready' && !loadingFrames.size) return;
      }
    } catch (error) {
      if (!/Execution context was destroyed|Cannot find context with specified id|Inspected target navigated or closed/.test(error.message)) throw error;
    }
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  throw new Error('Page did not finish starting after navigation.');
}

async function reload({ startup = true } = {}) {
  const loaded = new Promise((resolve, reject) => {
    const timer = setTimeout(() => { socket.removeEventListener('message', listener); reject(new Error('Reload timed out')); }, 15000);
    const listener = ({ data }) => {
      if (JSON.parse(data).method !== 'Page.loadEventFired') return;
      clearTimeout(timer);
      socket.removeEventListener('message', listener);
      resolve();
    };
    socket.addEventListener('message', listener);
  });
  await call('Page.reload');
  await loaded;
  if (startup) await waitForStartup();
}

function nextEvent(method, { startup = true } = {}) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { socket.removeEventListener('message', listener); reject(new Error(`Event timed out: ${method}`)); }, 15000);
    const listener = ({ data }) => {
      const message = JSON.parse(data);
      if (message.method !== method) return;
      clearTimeout(timer);
      socket.removeEventListener('message', listener);
      if (method === 'Page.loadEventFired' && startup) {
        waitForStartup().then(() => resolve(message.params), reject);
      } else resolve(message.params);
    };
    socket.addEventListener('message', listener);
  });
}

async function navigate(url, { startup = true, revisit = false } = {}) {
  // The liquidity labs open with the reader's last setup. A check starts from a first visit,
  // so what an earlier check typed cannot decide its result. One about coming back asks for it.
  if (!revisit) await evaluate("try { localStorage.removeItem('teren-liquidity-draft-v1'); } catch { /* No storage on a blank page. */ }");
  // Reopen the link as a new document; changing just a fragment is not a page load.
  for (const destination of ['about:blank', url]) {
    const loaded = nextEvent('Page.loadEventFired', { startup });
    await call('Page.navigate', { url: destination });
    await loaded;
  }
  if (startup) await waitForStartup();
  // Lesson entry focuses its heading on the next animation frame. Let that
  // initial focus and measured header offsets finish before interacting or
  // positioning a touch target; otherwise they can undo the test's scroll.
  await call('Page.bringToFront');
  await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
}

try {
  let base = process.env.TEST_BASE_URL;
  // A build publishes each script and each linked stylesheet once, under its hashed name.
  // Source files are served as written. Null means the build does not publish that path.
  let builtAssets;
  const published = async (root, path) => {
    if (builtAssets === undefined) { const response = await fetch(root + 'build-manifest.json'); builtAssets = response.ok ? (await response.json()).assets : null; }
    return !builtAssets || !/\.(?:js|css)$/.test(path) ? path : builtAssets[path] ?? null;
  };
  if (!base) {
    const port = await start(process.execPath, ['server.js'], { cwd: project, env: { ...process.env, PORT: '0', HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'pipe'] }, /listening on port (\d+)/);
    base = `http://127.0.0.1:${port}/`;
    const missing = await fetch(base + 'missing');
    assert.equal(missing.status, 404);
    assert.ok((await missing.text()).includes('Page not found'));
    assert.equal((await fetch(base + 'favicon.svg')).status, 200);
    assert.equal((await fetch(base + await published(base, 'styles/errors.css'))).status, 200);
    const missingHead = await fetch(base + 'missing', { method: 'HEAD' });
    assert.equal(missingHead.status, 404);
    assert.equal(await missingHead.text(), '');
    assert.equal((await fetch(base, { method: 'POST' })).status, 405);
    assert.equal((await fetch(base + '%2e%2e%2fpackage.json')).status, 403);
    console.log('PASS: missing resources, methods, and directory isolation');
  }
  if (!base.endsWith('/')) base += '/';
  for (const path of ['', 'main.js', 'amm.js', 'storage.js', 'ui/sandbox.js', 'ui/full-range.js', 'ui/pools.js', 'ui/range.js', 'ui/lab-navigation.js', 'styles/foundation.css', 'styles/full-range.css', 'styles/pools.css', 'styles/range.css', 'styles/components.css', 'styles/positions.css', 'ui/positions.js', 'ui/snapshot-navigation.js', 'data/uniswap-v3.js', 'data/position-snapshot.js', 'models/tick-math.js', 'examples/uniswap-v3-mainnet-37.json', 'models/cl-range-v1.js', 'lib/range-links.js', 'lib/range-card.js', 'models/cp50-v1.js', 'data/uniswap-v2.js', 'data/snapshot.js', 'lib/result-card.js', 'examples/uniswap-v2-mainnet.json', 'styles.css', 'favicon.svg', 'favicon.ico', 'site.webmanifest', 'assets/apple-touch-icon.png', 'assets/icon-192.png', 'assets/icon-512.png', 'assets/social-preview.png', '404.html', 'styles/errors.css']) {
    const name = await published(base, path);
    if (name !== null) assert.equal((await fetch(base + name)).status, 200, path);
    else assert.equal((await fetch(base + path)).status, 404, path + ' is inside a bundle and not published on its own.');
  }
  if (builtAssets) for (const path of ['main.js', 'styles.css']) assert.equal((await fetch(base + path)).status, 404, 'A build publishes ' + path + ' under its hashed name only.');
  for (const [path, type] of [['favicon.svg','image/svg+xml'], ['favicon.ico','image/'], ['assets/social-preview.png','image/png'], ['assets/labs/liquidity.png','image/png'], ['site.webmanifest','application/manifest+json']]) assert.ok((await fetch(base + path)).headers.get('content-type').startsWith(type));
  console.log('PASS: HTTP assets, identity images, manifest types and branded 404');

  const devtools = await start(process.env.CHROMIUM_BIN || 'chromium', ['--headless', '--no-sandbox', '--disable-dev-shm-usage',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'pipe', 'pipe'] }, /DevTools listening on (ws:\/\/[^\s]+)/);
  const endpoint = new URL(devtools);
  const pageResponse = await fetch(`http://${endpoint.host}/json/new?about:blank`, { method: 'PUT' });
  assert.equal(pageResponse.status, 200, 'Chromium created a test page');
  const page = await pageResponse.json();
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await once(socket, 'open');
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Page.frameStartedLoading') loadingFrames.add(message.params.frameId);
    if (['Page.frameStoppedLoading', 'Page.frameDetached'].includes(message.method)) loadingFrames.delete(message.params.frameId);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
    const task = pending.get(message.id);
    if (task) {
      clearTimeout(task.timer);
      pending.delete(message.id);
      if (message.error) task.reject(new Error(message.error.message));
      else task.resolve(message.result);
    }
  });
  await call('Runtime.enable');
  await call('Page.enable');
  await call('Page.bringToFront');
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  async function runChecks() {
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'lending-links') {
    await checkLendingLessonHandoffs({ evaluate, navigate, reload, fill, click, text, call, base });
    await checkLendingShareLinks({ evaluate, click, fill, navigate, base });
    await checkLendingArrivals({ evaluate, navigate, reload, fill, click, text, call, base });
    await checkLendingCards({ evaluate, navigate, reload, click, text, call, base });
    await checkOtherTabProgress({ evaluate, navigate, click, base });
    await checkOtherTabOpening({ evaluate, navigate, click, fill, call, base });
    assert.deepEqual(errors, [], 'No uncaught errors in Lending lesson handoffs or copied links');
    if (process.env.BROWSER_CHECKS === 'lending-links') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'late-records') {
    await checkLateRecords({ evaluate, navigate, reload, call, base });
    await checkFailedReadings({ evaluate, navigate, call, base });
    assert.deepEqual(errors, [], 'No uncaught errors while records arrive late');
    if (process.env.BROWSER_CHECKS === 'late-records') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'snapshot-messages') {
    await checkSnapshotMessages({ evaluate, navigate, call, base });
    assert.deepEqual(errors, [], 'No uncaught errors behind the snapshot messages');
    if (process.env.BROWSER_CHECKS === 'snapshot-messages') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'lst-lesson') {
    await checkLSTDiscountLesson({ evaluate, click, fill, text, navigate, reload, base, call, nextEvent });
    assert.deepEqual(errors, [], 'No uncaught errors in the correlated-loop lesson');
    if (process.env.BROWSER_CHECKS === 'lst-lesson') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'yield-inspect') {
    await checkSdaiCase({ evaluate, fill, navigate, reload, base, call, nextEvent });
    assert.deepEqual(errors, [], 'No uncaught errors in the historical yield case');
    if (process.env.BROWSER_CHECKS === 'yield-inspect') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'yield-learning') {
    await checkYieldLearning({ evaluate, click, text, navigate, reload, base, call, nextEvent });
    assert.deepEqual(errors, [], 'No uncaught errors in the yield lessons');
    if (process.env.BROWSER_CHECKS === 'yield-learning') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'yield') {
    await checkSplitYield({ evaluate, click, fill, text, navigate, reload, base, call, nextEvent });
    await checkYieldHandoffs({ evaluate, click, fill, text, navigate, reload, base, call, nextEvent });
    await checkEqualRates({ evaluate, click, fill, text, navigate, base, call });
    assert.deepEqual(errors, [], 'No uncaught errors in the yield experiment');
    if (process.env.BROWSER_CHECKS === 'yield') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'home-progress') {
    await checkHomeProgress({ evaluate, navigate, base, call });
    await checkMotion({ evaluate, navigate, base, call });
    assert.deepEqual(errors, [], 'No uncaught errors in Home progress or motion');
    if (process.env.BROWSER_CHECKS === 'home-progress') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'home-examples') {
    await checkHomeExamples({ evaluate, navigate, text, call, fill, nextEvent, reload, base });
    assert.deepEqual(errors, [], 'No uncaught errors in Home’s live examples');
    if (process.env.BROWSER_CHECKS === 'home-examples') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'one-fall') {
    await checkOneFall({ evaluate, navigate, text, call, fill, nextEvent, base });
    assert.deepEqual(errors, [], 'No uncaught errors in One fall, four positions');
    if (process.env.BROWSER_CHECKS === 'one-fall') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'extra-ten') {
    await checkExtraTen({ evaluate, navigate, text, call, fill, nextEvent, base });
    assert.deepEqual(errors, [], 'No uncaught errors in The extra $10');
    if (process.env.BROWSER_CHECKS === 'extra-ten') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'lesson-start') {
    await checkLessonStart({ evaluate, navigate, call, base });
    assert.deepEqual(errors, [], 'No uncaught errors at the start of the lesson pages');
    if (process.env.BROWSER_CHECKS === 'lesson-start') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'tool-menu') {
    await checkToolMenu({ evaluate, navigate, call, click, fill, text, base });
    if (process.env.BROWSER_CHECKS === 'tool-menu') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'lesson-pages') {
    await checkLessonPages({ evaluate, navigate, reload, click, fill, text, call, nextEvent, base });
    assert.deepEqual(errors, [], 'No uncaught errors on the way from one lesson page to the next');
    if (process.env.BROWSER_CHECKS === 'lesson-pages') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'phone-starts') {
    await checkPhoneStarts({ evaluate, navigate, click, fill, text, call, base });
    assert.deepEqual(errors, [], 'No uncaught errors where Home and the labs open on a phone');
    if (process.env.BROWSER_CHECKS === 'phone-starts') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'turned-labs') {
    await checkTurnedLabs({ evaluate, navigate, call, base });
    assert.deepEqual(errors, [], 'No uncaught errors while a phone is turned in a lab');
    if (process.env.BROWSER_CHECKS === 'turned-labs') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'holding-band') {
    await checkHoldingBand({ evaluate, navigate, click, fill, text, call, base });
    assert.deepEqual(errors, [], 'No uncaught errors while the liquidity labs mark their prices');
    if (process.env.BROWSER_CHECKS === 'holding-band') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'setup-box') {
    await checkSetupBoxes({ evaluate, navigate, call, base });
    assert.deepEqual(errors, [], 'No uncaught errors while the setups say what waits below');
    if (process.env.BROWSER_CHECKS === 'setup-box') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'slider-touch') {
    await checkSliderTouch({ evaluate, navigate, call, base });
    assert.deepEqual(errors, [], 'No uncaught errors while sliders are touched');
    if (process.env.BROWSER_CHECKS === 'slider-touch') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'controls') {
    await checkControls({ evaluate, navigate, call, base });
    assert.deepEqual(errors, [], 'No uncaught errors while measuring the shared controls');
    if (process.env.BROWSER_CHECKS === 'controls') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'zoomed') {
    await checkZoomedPhone({ evaluate, navigate, call, base });
    assert.deepEqual(errors, [], 'No uncaught errors on a zoomed page');
    if (process.env.BROWSER_CHECKS === 'zoomed') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'larger-text') {
    await checkLargerText({ evaluate, navigate, call, base });
    assert.deepEqual(errors, [], 'No uncaught errors with larger text');
    if (process.env.BROWSER_CHECKS === 'larger-text') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'amounts') {
    await checkWholeAmounts({ evaluate, navigate, call, base });
    assert.deepEqual(errors, [], 'No uncaught errors while the amounts are measured');
    if (process.env.BROWSER_CHECKS === 'amounts') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'firefox') {
    await checkFirefoxHelp({ evaluate, navigate, call, base });
    assert.deepEqual(errors, [], 'No uncaught errors while the arrow keys move the sliders');
    if (process.env.BROWSER_CHECKS === 'firefox') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'safari') {
    await checkSafariHelp({ evaluate, navigate, click, call, base });
    assert.deepEqual(errors, [], 'No uncaught errors while a phone is turned');
    if (process.env.BROWSER_CHECKS === 'safari') return;
  }
  if (!process.env.BROWSER_CHECKS || process.env.BROWSER_CHECKS === 'startup') {
    await checkStartup({ evaluate, click, fill, text, navigate, base, call, nextEvent, waitForStartup });
    assert.deepEqual(errors, [], 'Startup failures are handled without uncaught errors');
    if (process.env.BROWSER_CHECKS === 'startup') {
      await checkReviewPolish({ evaluate, click, fill, text, navigate, reload, base, call });
      assert.deepEqual(errors, [], 'Normal lesson entry and reload remain intact');
      return;
    }
  }
  if (process.env.BROWSER_CHECKS === 'own-setups') {
    await checkOwnSetups({ evaluate, click, fill, text, navigate, reload, base, call, nextEvent });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (process.env.BROWSER_CHECKS === 'recorded-lessons') {
    await navigate(base + 'liquidity.html');
    await checkAppliedLearning({ evaluate, click, fill, text, navigate, reload, base, call, nextEvent });
    await checkMobileAppliedLearning({ evaluate, click, fill, text, navigate, base, call });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (process.env.BROWSER_CHECKS === 'range-lessons') {
    await navigate(base + 'liquidity.html');
    await checkManagementLearning({ evaluate, click, text, navigate, reload, base });
    await checkMobileManagementLearning({ evaluate, click, text, navigate, base, call });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (process.env.BROWSER_CHECKS === 'learning-tasks') {
    await checkComparisonLessons({ evaluate, click, fill, text, navigate, reload, base, call });
    await checkLearningApplications({ evaluate, click, fill, text, navigate, reload, base, call });
    await checkFeeContext({ evaluate, click, fill, text, navigate, base, call, nextEvent });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (process.env.BROWSER_CHECKS === 'lp-costs') {
    await call('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: profile, eventsEnabled: true });
    await checkLPEconomics({ evaluate, click, fill, text, navigate, reload, base, call, downloadFile, nextEvent });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (process.env.BROWSER_CHECKS === 'loan-interest') {
    await call('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: profile, eventsEnabled: true });
    await checkLoanInterest({ evaluate, click, fill, text, navigate, reload, base, call, downloadFile });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (process.env.BROWSER_CHECKS === 'loan') {
    await checkLending({ evaluate, click, fill, text, navigate, base, call, nextEvent });
    await checkLoanConsequences({ evaluate, click, fill, text, navigate, base, call });
    await checkLoanBoard({ evaluate, click, fill, text, navigate, base, call });
    await checkLoanAfter({ evaluate, click, fill, text, navigate, base, call });
    return;
  }
  if (process.env.BROWSER_CHECKS === 'loops') {
    await navigate(base + 'lending.html');
    await checkBorrowingLoops({ evaluate, click, fill, text, navigate, base, call });
    await checkLoopBoard({ evaluate, click, fill, text, navigate, base, call });
    await checkLoopPrice({ evaluate, click, fill, text, navigate, reload, base, call });
    await checkLoopPair({ evaluate, click, fill, text, navigate, reload, base, call });
    await checkLSTBoard({ evaluate, click, navigate, base, call });
    await checkLSTDiscountZone({ evaluate, click, fill, text, navigate, reload, base, call });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (process.env.BROWSER_CHECKS === 'risk') {
    await checkLabRisk({ evaluate, click, fill, text, navigate, reload, base, call });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (process.env.BROWSER_CHECKS === 'loan-scenes') {
    await checkLoanConditionLesson({ evaluate, click, fill, text, navigate, reload, base, call });
    await checkLoanResponseLesson({ evaluate, click, fill, text, navigate, reload, base, call });
    await checkLoopStressLesson({ evaluate, click, fill, text, navigate, reload, base, call });
    await checkSteadyLessons({ evaluate, click, navigate, base, call });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (process.env.BROWSER_CHECKS === 'sandbox') {
    await checkSandboxLessons({ evaluate, click, fill, text, navigate, reload, base, call });
    await checkLabLessons({ evaluate, click, fill, text, navigate, reload, base, call });
    await checkLaterLessonHandoffs({ evaluate, click, fill, text, navigate, reload, base, call });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (process.env.BROWSER_CHECKS === 'watch') {
    await navigate(base + 'learn.html');
    await checkFoundationLessons({ evaluate, click, fill, text, navigate, reload, base, call });
    await checkFoundationMotion({ evaluate, navigate, base, call });
    await checkRangePicks({ evaluate, navigate, base, call });
    await checkPoolFirstLesson({ evaluate, navigate, base, call });
    await checkBenchmarkLesson({ evaluate, click, fill, text, navigate, reload, base, call });
    await checkFeeLesson({ evaluate, click, fill, text, navigate, reload, base, call });
    await checkRangeLesson({ evaluate, click, fill, text, navigate, reload, base, call });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (process.env.BROWSER_CHECKS === 'scenes') {
    await navigate(base + 'lending.html');
    await checkBorrowingLoops({ evaluate, click, fill, text, navigate, base, call });
    await checkVisualLessonPilots({ evaluate, click, fill, text, navigate, reload, base, call });
    await checkLessonFeedback({ evaluate, click, fill, text, navigate, reload, base, call });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (process.env.BROWSER_CHECKS === 'reset') {
    await checkProgressReset({ evaluate, navigate, reload, base, call, nextEvent });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (process.env.BROWSER_CHECKS === 'predictions') {
    await navigate(base + 'learn.html');
    await checkPredictions({ evaluate, click, text, navigate, reload, base, call });
    await checkLessonFeedback({ evaluate, click, fill, text, navigate, reload, base, call });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (['lst', 'lst-targets'].includes(process.env.BROWSER_CHECKS)) {
    await call('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: profile, eventsEnabled: true });
    if (process.env.BROWSER_CHECKS === 'lst') await checkLSTLoops({ evaluate, click, fill, text, navigate, reload, base, call });
    await checkLSTTargets({ evaluate, click, fill, text, navigate, reload, base, call, downloadFile });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (process.env.BROWSER_CHECKS === 'lst-comparison') {
    await call('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: profile, eventsEnabled: true });
    await checkLSTComparison({ evaluate, click, fill, text, navigate, reload, base, call, downloadFile });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (process.env.BROWSER_CHECKS === 'saved-list') {
    await checkSavedList({ evaluate, click, fill, text, navigate, base, call });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (process.env.BROWSER_CHECKS === 'saved-comparison') {
    await checkSavedComparison({ evaluate, click, text, navigate, base, call });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (process.env.BROWSER_CHECKS === 'fees') {
    await checkWidthComparison({ evaluate, click, fill, text, navigate, reload, base, call });
    await checkFeeFlow({ evaluate, click, fill, text, navigate, reload, base, call });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (process.env.BROWSER_CHECKS === 'width') {
    await checkWidthComparison({ evaluate, click, fill, text, navigate, reload, base, call });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (process.env.BROWSER_CHECKS === 'replay') {
    await call('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: profile, eventsEnabled: true });
    await checkReplay({ evaluate, click, fill, text, navigate, base, downloadFile, call });
    await checkWeekReplay({ evaluate, click, fill, text, navigate, base, downloadFile, call });
    await checkMobileReplay({ evaluate, click, fill, text, navigate, base, call });
    await checkMobileWeekReplay({ evaluate, click, text, navigate, base, call });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  if (process.env.BROWSER_CHECKS === 'matched') {
    await call('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: profile, eventsEnabled: true });
    await checkMatchedComparison({ evaluate, click, fill, text, navigate, base, call, nextEvent, downloadFile });
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    return;
  }
  await checkEntry({ navigate, evaluate, text, fill, click, nextEvent, call, base });
  const initialLoad = nextEvent('Page.loadEventFired');
  await call('Page.navigate', { url: base + 'liquidity.html' });
  await initialLoad;
  await evaluate(`new Promise((resolve, reject) => { const deadline = Date.now() + 10000; const check = () => { if (document.getElementById('swap-output')?.textContent === '1,974.32') resolve(true); else if (Date.now() > deadline) reject(new Error('App did not initialize')); else setTimeout(check, 50); }; check(); })`);
  const initialHash = await evaluate('location.hash');
  await evaluate("document.querySelector('.skip-link').focus()");
  assert.equal(await evaluate("document.querySelector('.skip-link').getBoundingClientRect().top >= 0"), true);
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter' });
  await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter' });
  assert.equal(await evaluate('document.activeElement.id'), 'main-content');
  assert.equal(await evaluate('location.hash'), initialHash, 'Skipping preserves shared scenario fragments.');
  assert.equal(await text('portfolio'), '$40,000.00');
  assert.equal(await evaluate("document.querySelector('.brand').href"), base, 'Home link returns to topic selection inside the project path');
  assert.equal(await text('scenario-hold-value'), '$5,625.00');
  assert.equal(await text('scenario-lp-value'), '$5,590.17');
  assert.equal(await text('scenario-break-even'), '$34.83');
  assert.equal(await text('scenario-lp-eth'), '1.118034 ETH');
  await fill('scenario-future', '4000'); await fill('scenario-fees', '100');
  assert.equal(await text('scenario-hold-value'), '$7,500.00');
  assert.equal(await text('scenario-lp-value'), '$7,171.07');
  assert.equal(await text('scenario-break-even'), '$428.93');
  assert.equal(await text('scenario-lp-eth'), '0.883883 ETH');
  await evaluate("document.querySelector('[data-price-multiple=\"1\"]').click()");
  assert.equal(await text('scenario-lp-value'), '$5,100.00');
  assert.equal(await text('scenario-hold-value'), '$5,000.00');
  await fill('scenario-fees', '');
  assert.equal(await text('scenario-lp-value'), '$5,000.00');
  await fill('scenario-investment', '-1');
  assert.equal(await evaluate("document.getElementById('scenario-share').disabled"), true);
  assert.equal(await evaluate("document.getElementById('scenario-results').hidden"), true);
  assert.equal(await evaluate("document.getElementById('scenario-comparison-card').hidden"), true);
  await click('scenario-reset');
  assert.deepEqual(await evaluate("['scenario-future', 'scenario-fees'].map(id => document.getElementById(id).value)"), ['2500', '0'], 'Resetting returns to the opening numbers.');
  await fill('scenario-fees', '100');
  await evaluate("document.querySelector('#scenario-comparisons tr:first-child button').click()");
  assert.equal(await text('scenario-hold-value'), '$3,750.00');
  assert.equal(await text('scenario-lp-value'), '$3,635.53');
  await click('scenario-reset');
  const chart = await evaluate("document.getElementById('scenario-lp-path').getAttribute('d')");
  await fill('scenario-future', '3000');
  assert.equal(await text('scenario-hold-value'), '$6,250.00');
  assert.equal(await evaluate("document.querySelectorAll('#scenario-comparisons tr').length"), 4);
  await fill('scenario-fees', '250');
  assert.notEqual(await evaluate("document.getElementById('scenario-lp-path').getAttribute('d')"), chart);
  await evaluate("Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (value) => { window.copiedScenarioLink = value; } } });");
  await click('scenario-share');
  const sharedURL = await evaluate("document.getElementById('scenario-share-url').value");
  assert.equal(await evaluate('window.copiedScenarioLink'), sharedURL);
  assert.ok(sharedURL.includes('scenario=cp50-v2'));
  assert.ok(!sharedURL.includes('wallet'));
  assert.match(await text('scenario-share-status'), /copied/);

  await call('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: profile, eventsEnabled: true });
  const exported = nextEvent('Browser.downloadWillBegin');
  const completed = new Promise((resolve, reject) => {
    const timer = setTimeout(() => { socket.removeEventListener('message', listener); reject(new Error('CSV download timed out')); }, 15000);
    const listener = ({ data }) => {
      const message = JSON.parse(data);
      if (message.method !== 'Browser.downloadProgress' || message.params.state !== 'completed') return;
      clearTimeout(timer);
      socket.removeEventListener('message', listener);
      resolve();
    };
    socket.addEventListener('message', listener);
  });
  await click('scenario-export');
  const download = await exported;
  await completed;
  assert.equal(download.suggestedFilename, 'teren-liquidity-scenarios-cp50-v2.csv');
  const csv = await readFile(join(profile, download.suggestedFilename), 'utf8');
  assert.ok(csv.startsWith('model,investment_usd,'));
  assert.ok(csv.includes('cp50-v2,5000,2000,3000,250,'));
  console.log('PASS: scenario reference values, presets, comparisons, validation, chart updates, share copy, and CSV download');
  await evaluate("document.querySelector('[data-experiment=double]').click()");
  assert.equal(await evaluate("document.getElementById('scenario-fees').value"), '0');
  assert.equal(await text('scenario-lp-value'), '$7,071.07');
  await evaluate("document.querySelector('[data-experiment=half]').click()");
  assert.equal(await text('scenario-hold-value'), '$3,750.00');
  await evaluate("document.querySelector('[data-experiment=break-even]').click()");
  assert.match(await text('scenario-verdict'), /differ by less than half a cent/);
  await click('pool-example');
  await evaluate("new Promise((resolve, reject) => { const deadline = Date.now() + 10000; const check = () => { if (!document.getElementById('pool-result').hidden) resolve(); else if (Date.now() > deadline) reject(new Error('Snapshot did not load')); else setTimeout(check, 50); }; check(); })");
  assert.match(await text('pool-evidence'), /Recorded example/);
  const snapshotPrice = await text('pool-price');
  await click('pool-apply');
  assert.match(await text('scenario-origin'), /Ethereum block/);
  assert.equal(await evaluate("document.getElementById('scenario-fees').value"), '0');

  async function downloadFile(id) {
    const begun = nextEvent('Browser.downloadWillBegin');
    const finished = new Promise((resolve, reject) => {
      const timer = setTimeout(() => { socket.removeEventListener('message', listener); reject(new Error('Download timed out: ' + id)); }, 15000);
      const listener = ({ data }) => {
        const message = JSON.parse(data);
        if (message.method !== 'Browser.downloadProgress' || message.params.state !== 'completed') return;
        clearTimeout(timer); socket.removeEventListener('message', listener); resolve();
      };
      socket.addEventListener('message', listener);
    });
    await click(id);
    const info = await begun;
    await finished;
    return join(profile, info.suggestedFilename);
  }
  const snapshotPath = await downloadFile('pool-export');
  const exportedSnapshot = JSON.parse(await readFile(snapshotPath, 'utf8'));
  assert.equal(exportedSnapshot.chainId, 1);
  assert.ok(exportedSnapshot.block.hash.startsWith('0x'));
  await click('scenario-image');
  await evaluate("new Promise((resolve, reject) => { const deadline = Date.now() + 10000; const check = () => { if (!document.getElementById('scenario-card-preview').hidden) resolve(); else if (Date.now() > deadline) reject(new Error('Card did not render')); else setTimeout(check, 50); }; check(); })");
  const card = await readFile(await downloadFile('scenario-image-download'));
  assert.equal(card.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(card.readUInt32BE(16), 1200);
  assert.equal(card.readUInt32BE(20), 820);
  await fill('scenario-fees', '5');
  assert.equal(await evaluate("document.getElementById('scenario-card-preview').hidden"), true);
  await reload();
  assert.equal(await text('pool-price'), snapshotPrice);
  assert.match(await text('pool-evidence'), /not been rechecked/);
  const doc = await call('DOM.getDocument');
  const fileInput = await call('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#pool-file' });
  const badFile = join(profile, 'bad-snapshot.json');
  await writeFile(badFile, JSON.stringify({ ...exportedSnapshot, version: 99 }));
  await call('DOM.setFileInputFiles', { nodeId: fileInput.nodeId, files: [badFile] });
  await evaluate("new Promise((resolve, reject) => { const deadline = Date.now() + 10000; const check = () => { if (document.getElementById('pool-example-status').textContent.includes('snapshot version is not supported')) resolve(); else if (Date.now() > deadline) reject(new Error('Invalid file was not rejected')); else setTimeout(check, 50); }; check(); })");
  assert.equal(await text('pool-price'), snapshotPrice);
  await call('DOM.setFileInputFiles', { nodeId: fileInput.nodeId, files: [snapshotPath] });
  await evaluate("new Promise((resolve, reject) => { const deadline = Date.now() + 10000; const check = () => { if (document.getElementById('pool-example-status').textContent.includes('Snapshot saved')) resolve(); else if (Date.now() > deadline) reject(new Error('Saved file did not restore')); else setTimeout(check, 50); }; check(); })");
  assert.equal(await text('pool-price'), snapshotPrice);
  await click('scenario-reset');
  await fill('scenario-future', '3000');
  await fill('scenario-fees', '250');
  console.log('PASS: guided experiments, recorded snapshot, explicit price application, JSON export/import, reload, invalid files and PNG download');

  await click('swap-button');
  assert.equal(await text('eth-reserve'), '101.0000');
  assert.equal(await text('activity-count'), '1 action');
  assert.ok((await text('activity')).includes('Swap complete'));
  await navigate(sharedURL);
  const restoredHash = await evaluate('location.hash');
  await evaluate("document.querySelector('.skip-link').focus()");
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter' });
  await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter' });
  assert.equal(await evaluate('location.hash'), restoredHash, 'A shared link survives skip navigation.');
  assert.equal(await evaluate("document.getElementById('scenario-future').value"), '3000', await evaluate("location.hash + ' ' + document.getElementById('scenario-link-status').textContent"));
  assert.equal(await evaluate("document.getElementById('scenario-fees').value"), '250');
  assert.equal(await text('scenario-hold-value'), '$6,250.00');
  assert.equal(await text('eth-reserve'), '101.0000');
  assert.equal(await text('activity-count'), '1 action');
  await evaluate("new Promise((resolve) => { addEventListener('hashchange', () => resolve(), { once: true }); location.hash = '#scenario=cp50-v1&investment=5000&start=2000&future=2000&fees=0'; })");
  assert.equal(await text('scenario-hold-value'), '$5,000.00');
  assert.equal(await text('scenario-lp-value'), '$5,000.00');
  await evaluate("Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('Clipboard denied'); } } });");
  await click('scenario-share');
  assert.equal(await evaluate("document.getElementById('scenario-share-wrap').hidden"), false);
  assert.match(await text('scenario-share-status'), /Copy the link/);
  await navigate(base + 'liquidity.html#scenario=cp50-v99&investment=5000&start=2000&future=4000&fees=100');
  assert.match(await text('scenario-link-status'), /unsupported/);
  assert.equal(await text('scenario-hold-value'), '$5,625.00');
  assert.equal(await text('eth-reserve'), '101.0000');
  await navigate(base + 'liquidity.html');
  console.log('PASS: shared links restore assumptions without overwriting saved balances; clipboard fallback and invalid links');

  await fill('scenario-future', '3000');
  await fill('scenario-fees', '250');
  await click('lab-range-tab');
  assert.equal(await evaluate("document.getElementById('range-lab').hidden"), false);
  assert.equal(await evaluate("document.getElementById('lp-lab').hidden"), true);
  assert.notEqual(await text('cl-value'), '—', 'The range lab initializes even after opening a full-range link');
  await evaluate("document.getElementById('lab-full-tab').focus()");
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
  await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  assert.equal(await evaluate("document.getElementById('lab-full-tab').getAttribute('aria-current')"), 'page');
  assert.equal(await evaluate("document.activeElement.id"), 'lab-full-tab');
  await evaluate("document.getElementById('lab-range-tab').focus()");
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
  await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  assert.equal(await evaluate("document.getElementById('lab-range-tab').getAttribute('aria-current')"), 'page');

  for (const [id, value] of [['cl-investment', '5000'], ['cl-start', '4'], ['cl-lower', '1'], ['cl-upper', '9'], ['cl-future', '9'], ['cl-fees', '0'], ['cl-full-fees', '0']]) await fill(id, value);
  assert.equal(await text('cl-hold-value'), '$7,500.00');
  assert.equal(await text('cl-value'), '$6,000.00');
  assert.equal(await text('cl-full-value'), '$7,500.00');
  assert.equal(await text('cl-full-hold'), '$8,125.00');
  assert.equal(await text('cl-state'), 'At the upper edge');
  assert.equal(await text('cl-il'), '−20.00%');
  assert.equal(await text('cl-initial-eth-share'), '40.0% ETH');
  assert.equal(await text('cl-initial-usdc-share'), '60.0% USDC');
  assert.equal(await text('cl-final-eth-share'), '0.0% ETH');
  assert.equal(await text('cl-final-usdc-share'), '100.0% USDC');
  assert.equal(await evaluate("document.querySelector('.cl-allocation-bar').getBoundingClientRect().height"), 12);
  assert.ok(await evaluate("Math.abs(document.getElementById('cl-initial-allocation-eth').getBoundingClientRect().width / document.querySelector('.cl-allocation-bar').getBoundingClientRect().width - 0.4) < 1e-6"), 'The rendered allocation matches the starting value share.');
  assert.equal(await evaluate("document.getElementById('cl-final-allocation-eth').getBoundingClientRect().width"), 0);
  await evaluate("document.querySelector('[data-range-price=lower]').click()");
  assert.equal(await text('cl-state'), 'At the lower edge');
  assert.equal(await text('cl-asset-state'), 'All ETH');
  assert.equal(await text('cl-final-eth-share'), '100.0% ETH');
  assert.equal(await text('cl-final-usdc-share'), '0.0% USDC');
  assert.equal(await evaluate("document.getElementById('cl-final-allocation-eth').getAttribute('width')"), '100%');
  assert.equal(await text('cl-value'), '$2,000.00');
  await evaluate("document.querySelector('[data-range-price=below]').click()");
  assert.equal(await text('cl-state'), 'Below range');
  await evaluate("document.querySelector('[data-range-price=above]').click()");
  assert.equal(await text('cl-state'), 'Above range');
  assert.equal(await text('cl-asset-state'), 'All USDC');
  await fill('cl-future', '9');
  await click('cl-match-fees');
  assert.match(await text('cl-verdict'), /differ by less than half a cent/);
  assert.ok(Math.abs(await evaluate("Number(document.getElementById('cl-fees').value)") - 1500) < 1e-8);
  await fill('cl-fees', '100');
  await fill('cl-full-fees', '300');
  assert.equal(await text('cl-value'), '$6,100.00');
  assert.equal(await text('cl-full-value'), '$7,800.00');
  assert.equal(await text('cl-il'), '−20.00%');
  await fill('cl-upper', '0');
  assert.equal(await evaluate("document.getElementById('cl-share').disabled"), true);
  assert.equal(await evaluate("document.getElementById('cl-invalid').hidden"), false);
  assert.equal(await evaluate("document.querySelector('#cl-invalid .body-copy').textContent"), 'Check the highlighted input message. Results and sharing will return when all inputs are valid.');
  await fill('cl-upper', '9');
  await fill('cl-lower', '9');
  assert.match(await text('cl-error'), /upper price/);
  await fill('cl-lower', '1');
  const sliderDomain = await evaluate("({ min: document.getElementById('cl-explorer').min, max: document.getElementById('cl-explorer').max })");
  await fill('cl-explorer', '6.25');
  assert.equal(await evaluate("document.getElementById('cl-future').value"), '6.25');
  assert.deepEqual(await evaluate("({ min: document.getElementById('cl-explorer').min, max: document.getElementById('cl-explorer').max })"), sliderDomain);
  assert.equal(await text('cl-state'), 'In range');
  assert.equal(await text('cl-value'), '$5,850.00');
  await click('lab-full-tab');
  assert.equal(await evaluate("document.getElementById('scenario-future').value"), '3000');
  assert.equal(await evaluate("document.getElementById('scenario-fees').value"), '250');
  await click('lab-range-tab');
  assert.equal(await evaluate("document.getElementById('cl-future').value"), '6.25');
  await evaluate("Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (value) => { window.copiedRangeLink = value; } } });");
  await click('cl-share');
  const rangeSharedURL = await evaluate("document.getElementById('cl-share-url').value");
  assert.equal(await evaluate("window.copiedRangeLink"), rangeSharedURL);
  assert.ok(rangeSharedURL.includes('scenario=cl-range-v2') && rangeSharedURL.includes('lower=1') && rangeSharedURL.includes('upper=9') && rangeSharedURL.includes('fullfees=300'));
  const rangeCSVPath = await downloadFile('cl-export');
  const [rangeHeaders, ...rangeRows] = (await readFile(rangeCSVPath, 'utf8')).trim().split('\r\n').map((row) => row.split(','));
  const exportedRow = rangeRows.find((row) => row[rangeHeaders.indexOf('future_eth_price_usd')] === '6.25');
  const rangeData = Object.fromEntries(rangeHeaders.map((key, i) => [key, exportedRow[i]]));
  assert.equal(rangeData.model, 'cl-range-v2');
  assert.ok(Math.abs(Number(rangeData.hold_range_initial_tokens_usd) - 6125) < 1e-8);
  assert.ok(Math.abs(Number(rangeData.range_lp_after_fees_and_costs_usd) - 5850) < 1e-8);
  assert.ok(Math.abs(Number(rangeData.full_range_own_50_50_hold_usd) - 6406.25) < 1e-8);
  await click('cl-image');
  await evaluate("new Promise((resolve, reject) => { const deadline = Date.now() + 10000; const check = () => { if (!document.getElementById('cl-card-preview').hidden) resolve(); else if (Date.now() > deadline) reject(new Error('Range card did not render')); else setTimeout(check, 50); }; check(); })");
  const rangePNG = await readFile(await downloadFile('cl-image-download'));
  assert.equal(rangePNG.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(rangePNG.readUInt32BE(16), 1200);
  assert.equal(rangePNG.readUInt32BE(20), 1000);
  await fill('cl-future', '6');
  assert.equal(await evaluate("document.getElementById('cl-card-preview').hidden"), true);
  await click('pool-apply-range');
  assert.equal(await evaluate("document.getElementById('lab-range-tab').getAttribute('aria-current')"), 'page');
  assert.match(await text('cl-origin'), /Uniswap v2/);
  assert.equal(await evaluate("document.getElementById('cl-fees').value"), '0');
  assert.equal(await evaluate("document.getElementById('cl-full-fees').value"), '0');
  await navigate(rangeSharedURL);
  assert.equal(await evaluate("document.getElementById('range-lab').hidden"), false);
  assert.equal(await evaluate("document.getElementById('cl-future').value"), '6.25');
  assert.equal(await text('cl-value'), '$5,850.00');
  assert.equal(await text('cl-full-value'), '$6,550.00');
  assert.ok(!(await text('scenario-link-status')).includes('unsupported'));
  assert.equal(await text('eth-reserve'), '101.0000');
  assert.equal(await text('activity-count'), '1 action');
  await evaluate("Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('denied'); } } });");
  await click('cl-share');
  assert.match(await text('cl-share-status'), /Copy the link/);
  await navigate(base + 'liquidity.html#scenario=cl-range-v1&investment=5000&start=2000&future=2100&lower=1800&upper=2200&fees=0');
  assert.match(await text('cl-link-status'), /missing/);
  assert.equal(await evaluate("document.getElementById('cl-future').value"), '2500', 'A broken link leaves the opening numbers.');
  await navigate(base + 'liquidity.html');
  console.log('PASS: range reference math, exact edges, slider stability, independent fees, validation, keyboard tabs, preserved setups, CSV/PNG downloads, snapshot seeding and shared range restoration');
  await checkPositions({ base, call, evaluate, click, fill, text, reload, navigate, downloadFile, profile });
  await checkExamples({ evaluate, click, fill, text, navigate, base });
  await checkSavedExperiments({ evaluate, click, fill, text, navigate, reload, downloadFile, call, base, profile });
  await checkWorkspaces({ evaluate, click, fill, text, navigate, base, downloadFile });
  await checkReplay({ evaluate, click, fill, text, navigate, base, downloadFile, call });
  await checkWeekReplay({ evaluate, click, fill, text, navigate, base, downloadFile, call });
  await checkNavigation({ evaluate, click, fill, navigate, base, nextEvent, call });

  const swappedPortfolio = await text('portfolio');
  await reload();
  assert.equal(await text('eth-reserve'), '101.0000');
  assert.equal(await text('portfolio'), swappedPortfolio);
  assert.equal(await text('activity-count'), '1 action');
  assert.ok((await text('activity')).includes('Swap complete'));
  await click('reverse');
  assert.equal(await text('output-token'), 'ETH');
  await click('swap-button');
  assert.equal(await text('activity-count'), '2 actions');
  await fill('swap-amount', '999999');
  assert.equal(await evaluate("document.getElementById('swap-button').disabled"), true);
  assert.match(await text('swap-error'), /funds/);
  assert.equal(await evaluate("document.getElementById('swap-reset').hidden"), false);
  await fill('swap-amount', '-1');
  assert.match(await text('swap-error'), /positive/);
  assert.equal(await evaluate("document.getElementById('swap-reset').hidden"), true);
  console.log('PASS: swap, reversed swap, activity log, and input validation');

  // Spending a whole balance leaves the form on an amount the wallet no longer has. The reset
  // offered beside that message is the heading's reset, and it keeps the reader on their tab.
  const resetLabel = await text('reset');
  await fill('swap-amount', await evaluate("String(JSON.parse(localStorage.getItem('defi-sandbox-v1')).state.wallet.usdc)"));
  assert.equal(await evaluate("document.getElementById('swap-reset').hidden"), true);
  await click('swap-button');
  assert.deepEqual([await text('swap-error'), await text('swap-reset'), await evaluate("document.getElementById('swap-reset').hidden")], ['Not enough left to repeat this swap.', resetLabel, false]);
  // The form says the swap was made, in the activity list's own words, so the message under it is not read as a failed order.
  const made = await text('swap-done');
  const receiveLabel = () => text('swap-output-label');
  assert.equal(await receiveLabel(), 'Next swap (estimated)', 'Beside a receipt, the estimate says it is for the next swap.');
  assert.match(made, /^Swap complete: [\d,]+\.\d\d USDC → \d+\.\d{6} ETH$/);
  assert.equal(made, 'Swap complete: ' + await evaluate("document.querySelector('#activity li .muted').textContent"));
  await click('lp-tab');
  assert.deepEqual([await text('lp-error'), await text('lp-reset'), await evaluate("document.getElementById('lp-reset').hidden")], ['Not enough virtual funds for both tokens.', resetLabel, false]);
  await click('lp-reset');
  assert.deepEqual(await evaluate("[document.getElementById('lp-panel').hidden, document.getElementById('lp-reset').hidden, document.getElementById('lp-error').textContent, document.getElementById('deposit-button').disabled, document.getElementById('activity-count').textContent, document.getElementById('portfolio').textContent, localStorage.getItem('defi-sandbox-v1')]"),
    [false, true, '', false, '0 actions', '$40,000.00', null]);
  assert.equal(await text('swap-done'), '', 'A reset clears the line about the last swap.');
  assert.equal(await receiveLabel(), 'You receive (estimated)');
  await click('swap-tab'); await click('swap-button');
  assert.equal(await text('swap-done'), 'Swap complete: 1.000000 ETH → 1,974.32 USDC');
  assert.equal(await receiveLabel(), 'Next swap (estimated)');
  await fill('swap-amount', '11');
  assert.equal(await text('swap-done'), '', 'Editing the form clears it: the form now quotes another trade.');
  assert.equal(await receiveLabel(), 'You receive (estimated)');
  await click('swap-reset');
  assert.deepEqual(await evaluate("[document.getElementById('swap-panel').hidden, document.getElementById('swap-reset').hidden, document.getElementById('swap-amount').value, document.getElementById('swap-button').disabled]"), [false, true, '1', false]);
  console.log('PASS: an empty wallet offers the sandbox reset beside its message, on either tab');

  await click('reset');
  await click('lp-tab');
  assert.equal(await evaluate("document.getElementById('lp-panel').hidden"), false);
  await click('deposit-button');
  assert.equal(await text('share'), '0.99%');
  assert.equal(await text('eth-reserve'), '101.0000');
  const lpBalance = await text('lp-balance');
  await reload();
  assert.equal(await text('share'), '0.99%');
  assert.equal(await text('lp-balance'), lpBalance);
  await click('lp-tab');
  await click('withdraw');
  assert.equal(await text('share'), '0.00%');
  assert.equal(await text('portfolio'), '$40,000.00');
  assert.equal(await text('eth-reserve'), '100.0000');
  assert.equal(await evaluate("document.getElementById('withdraw').disabled"), true);
  await reload();
  assert.equal(await text('share'), '0.00%');
  assert.equal(await text('portfolio'), '$40,000.00');
  assert.equal(await text('activity-count'), '2 actions');
  console.log('PASS: liquidity deposit and withdrawal through the interface');

  await fill('price-ratio', '1');
  assert.equal(await text('loss'), '0.00%');
  await fill('price-ratio', '4');
  assert.equal(await text('loss'), '−20.00%');
  await click('reset');
  assert.equal(await text('loss'), '−5.72%');
  assert.equal(await text('activity-count'), '0 actions');
  assert.equal(await text('portfolio'), '$40,000.00');
  assert.equal(await evaluate("localStorage.getItem('defi-sandbox-v1')"), null);
  await reload();
  assert.equal(await text('activity-count'), '0 actions');
  assert.equal(await text('portfolio'), '$40,000.00');
  console.log('PASS: balances, LP ownership, and activity survive reload; reset stays cleared');

  await evaluate("localStorage.setItem('defi-sandbox-v1', '{broken')");
  await reload();
  assert.equal(await text('portfolio'), '$40,000.00');
  assert.match(await text('storage-status'), /invalid/);
  assert.equal(await evaluate("localStorage.getItem('defi-sandbox-v1')"), null);
  const blockedStorageScript = await call('Page.addScriptToEvaluateOnNewDocument', { source: "Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Storage blocked', 'SecurityError'); } });" });
  await reload();
  assert.match(await text('storage-status'), /unavailable/);
  await click('swap-button');
  assert.equal(await text('eth-reserve'), '101.0000');
  assert.equal(await text('activity-count'), '1 action');
  await click('reset');
  assert.equal(await text('portfolio'), '$40,000.00');
  await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: blockedStorageScript.identifier });
  await reload();
  const quotaScript = await call('Page.addScriptToEvaluateOnNewDocument', { source: "Storage.prototype.setItem = function () { throw new DOMException('Storage full', 'QuotaExceededError'); };" });
  await reload();
  await click('swap-button');
  assert.equal(await text('eth-reserve'), '101.0000');
  assert.match(await text('storage-status'), /unavailable/);
  await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: quotaScript.identifier });
  await reload();
  assert.equal(await text('portfolio'), '$40,000.00');
  console.log('PASS: damaged data, blocked storage, and full storage do not break the app');
  assert.equal(await evaluate('document.documentElement.scrollWidth <= window.innerWidth'), true);
  await fill('scenario-future', '1000'); await fill('scenario-fees', '100');
  assert.equal(await text('scenario-hold-value'), '$3,750.00');
  assert.equal(await text('scenario-lp-value'), '$3,635.53');
  await click('scenario-reset');
  console.log('PASS: impermanent-loss scenarios, reset, and desktop layout');

  await checkLearning({ evaluate, click, fill, text, navigate, reload, base, downloadFile });
  await checkAppliedLearning({ evaluate, click, fill, text, navigate, reload, base, call, nextEvent });
  await checkManagementLearning({ evaluate, click, text, navigate, reload, base });
  await checkProjectInformation({ evaluate, navigate, base });
  await checkLessonConsistency({ evaluate, click, fill, text, navigate, base, call, nextEvent });

  if (process.env.SCREENSHOT_PATH) {
    const screenshot = await call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    await writeFile(process.env.SCREENSHOT_PATH, Buffer.from(screenshot.data, 'base64'));
  }
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  assert.equal(await evaluate('document.documentElement.scrollWidth <= window.innerWidth'), true);
  await fill('scenario-future', '1000');
  assert.equal(await text('scenario-hold-value'), '$3,750.00');
  await click('scenario-share');
  assert.ok((await evaluate("document.getElementById('scenario-share-url').value")).includes('future=1000'));
  assert.equal(await evaluate('document.documentElement.scrollWidth <= window.innerWidth'), true);
  await click('scenario-reset');
  await click('swap-button');
  assert.equal(await text('activity-count'), '1 action');
  await click('lab-range-tab');
  assert.equal(await evaluate("document.getElementById('cl-setup-details').open"), false);
  assert.equal(await evaluate('document.documentElement.scrollWidth <= window.innerWidth'), true);
  await click('cl-setup-summary');
  assert.equal(await evaluate("document.getElementById('cl-setup-details').open"), true);
  await evaluate("Array.from(document.querySelectorAll('[data-range-width]')).find(button => button.dataset.rangeWidth === '0.05').click()");
  assert.equal(await evaluate("document.getElementById('cl-lower').value"), '1900');
  await click('cl-close-setup');
  assert.equal(await evaluate("document.getElementById('cl-setup-details').open"), false);
  await evaluate("document.querySelector('[data-range-price=above]').click()");
  assert.equal(await text('cl-state'), 'Above range');
  assert.equal(await text('cl-asset-state'), 'All USDC');
  await click('cl-share');
  assert.ok((await evaluate("document.getElementById('cl-share-url').value")).includes('lower=1900'));
  assert.equal(await evaluate('document.documentElement.scrollWidth <= window.innerWidth'), true);
  await click('cl-reset');
  await click('lab-full-tab');
  console.log('PASS: mobile range setup disclosure, price checkpoints, sharing and lab switching');
  await checkMobilePositions({ evaluate, click, fill, text });
  await checkMobileLearning({ evaluate, click, fill, text, navigate, base });
  await checkMobileLessonConsistency({ evaluate, click, fill, text, navigate, base, call });
  await checkMobileManagementLearning({ evaluate, click, text, navigate, base, call });
  await checkMobileTools({ evaluate, click, navigate, base, call });
  await checkMobileAppliedLearning({ evaluate, click, fill, text, navigate, base, call });
  await checkMobileSavedExperiments({ evaluate, click, fill, text, navigate, base, call });
  await checkSavedList({ evaluate, click, fill, text, navigate, base, call });
  await checkSavedComparison({ evaluate, click, text, navigate, base, call });
  await call('Emulation.setDeviceMetricsOverride', { width: 320, height: 740, deviceScaleFactor: 1, mobile: true });
  await navigate(base + 'liquidity.html#example=position-fees');
  await evaluate("new Promise((resolve,reject)=>{const until=Date.now()+10000;const check=()=>{if(document.getElementById('position-fees').open&&document.getElementById('position-lab').getAttribute('aria-busy')==='false')resolve();else if(Date.now()>until)reject(new Error('Narrow fee example did not open'));else setTimeout(check,20)};check()})");
  assert.equal(await text('position-collectable-value'), '$5.67');
  await evaluate("document.querySelector('#position-fee-math > summary').click()");
  assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'), true);
  console.log('PASS: 320px navigation, pool statistics and expanded fee calculation without page overflow');
  await navigate(base + 'liquidity.html#saved-experiments');
  await evaluate("document.querySelectorAll('[data-compare-id]').forEach(input=>input.click())");await click('experiments-compare');
  assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
  await evaluate("document.querySelector('#experiments-list button').click()");await click('scenario-save');
  assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
  assert.equal(await evaluate("(()=>{const rect=document.getElementById('experiment-dialog').getBoundingClientRect();return rect.left>=0&&rect.right<=innerWidth;})()"),true);
  await click('experiment-save-cancel');
  console.log('PASS: 320px saved comparison and modal bounds without page overflow');
  await navigate(base + 'liquidity.html#historical-case');
  await evaluate("new Promise((resolve,reject)=>{const until=Date.now()+10000;const check=()=>{if(!document.getElementById('period-result').hidden)resolve();else if(Date.now()>until)reject(new Error(document.getElementById('period-status').textContent));else setTimeout(check,20)};check()})");
  assert.equal(await text('period-fees'),'$2.36');assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
  await fill('period-checkpoint','0');assert.equal(await text('period-lp'),await text('period-hold'));
  console.log('PASS: 320px historical case, checkpoint scrubbing and initial holding equality');
  await checkMobileNavigation({ evaluate, click, navigate, base, call });
  await checkMobileReplay({ evaluate, click, fill, text, navigate, base, call });
  await checkMobileWeekReplay({ evaluate, click, text, navigate, base, call });
  await checkPolish({ evaluate, navigate, call, base });
  await checkExperimentFlow({ evaluate, click, fill, text, navigate, base, call });
  await checkMobileInspect({ evaluate, call, click, fill, navigate, nextEvent, base });
  await checkLending({ evaluate, click, fill, text, navigate, base, call, nextEvent });
  await checkLoanConsequences({ evaluate, click, fill, text, navigate, base, call });
  await checkLoanBoard({ evaluate, click, fill, text, navigate, base, call });
  await checkLoanAfter({ evaluate, click, fill, text, navigate, base, call });
  await checkLoopBoard({ evaluate, click, fill, text, navigate, base, call });
  await checkLoopPrice({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkLoopPair({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkLSTBoard({ evaluate, click, navigate, base, call });
  await checkLSTDiscountZone({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkLoanInterest({ evaluate, click, fill, text, navigate, reload, base, call, downloadFile });
  await checkLPEconomics({ evaluate, click, fill, text, navigate, reload, base, call, downloadFile, nextEvent });
  await checkLabRisk({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkBorrowingLoops({ evaluate, click, fill, text, navigate, base, call });
  await checkLSTLoops({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkLSTTargets({ evaluate, click, fill, text, navigate, reload, base, call, downloadFile });
  await checkLSTComparison({ evaluate, click, fill, text, navigate, reload, base, call, downloadFile });
  await checkVisualLessonPilots({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkFoundationLessons({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkFoundationMotion({ evaluate, navigate, base, call });
  await checkRangePicks({ evaluate, navigate, base, call });
  await checkPoolFirstLesson({ evaluate, navigate, base, call });
  await checkLendingScenes({ evaluate, click, text, navigate, reload, base, call });
  await checkLoanConditionLesson({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkLoanResponseLesson({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkLoopStressLesson({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkSteadyLessons({ evaluate, click, navigate, base, call });
  await checkReviewPolish({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkBenchmarkLesson({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkFeeLesson({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkRangeLesson({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkComparisonLessons({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkLearningApplications({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkFeeContext({ evaluate, click, fill, text, navigate, base, call, nextEvent });
  await checkPredictions({ evaluate, click, text, navigate, reload, base, call });
  await checkLessonFeedback({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkProgressReset({ evaluate, navigate, reload, base, call, nextEvent });
  await checkExperiencedExperiments({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkMatchedComparison({ evaluate, click, fill, text, navigate, base, call, nextEvent, downloadFile });
  await checkWidthComparison({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkFeeFlow({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkSandboxLessons({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkLabLessons({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkLaterLessonHandoffs({ evaluate, click, fill, text, navigate, reload, base, call });
  await checkOwnSetups({ evaluate, click, fill, text, navigate, reload, base, call, nextEvent });
  assert.deepEqual(errors, [], 'No uncaught browser errors');
  console.log('PASS: mobile layout and interaction; no uncaught browser errors');
  }
  await runChecks();
} catch (error) {
  if (socket?.readyState === WebSocket.OPEN) {
    try {
      const state = await call('Runtime.evaluate', { expression: 'JSON.stringify({url:location.href,visibility:document.visibilityState,ready:document.readyState,focus:document.activeElement?.id})', returnByValue: true });
      console.error('Failure context:', state.result?.value, errors);
    } catch { /* Preserve the original failure if the renderer is unavailable. */ }
  }
  throw error;
} finally {
  socket?.close();
  for (const task of pending.values()) clearTimeout(task.timer);
  for (const child of children.reverse()) {
    if (child.exitCode === null && child.signalCode === null) {
      const stopped = once(child, 'exit');
      child.kill('SIGTERM');
      const force = setTimeout(() => child.kill('SIGKILL'), 3000);
      await stopped;
      clearTimeout(force);
    }
    // A helper of the browser can outlive it and hold its output, which would keep this run from ending.
    child.stdout?.destroy(); child.stderr?.destroy();
  }
  await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}
