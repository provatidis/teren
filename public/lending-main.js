import { initSavedExperiments } from './ui/saved-experiments.js';
import { initPageAccess } from './ui/page-access.js';
import { initMotion } from './ui/motion.js';
import { initLending } from './ui/lending.js';
import { markMoreSettings } from './lib/more-settings.js';
import { initBorrowingLoops } from './ui/borrowing-loops.js';
import { initLoopLiquidation } from './ui/loop-liquidation.js';
import { initLSTLoops } from './ui/lst-loops.js';
import { initLendingArrival } from './ui/lending-arrival.js';
import { readLSTHash } from './lib/lst-links.js';
import { readLoopHash } from './lib/loop-links.js';
import { lessonAddress, lessonFromLink } from './lib/lesson-pages.js';
import { readLoopProgress } from './data/loop-state.js';
import { saveLendingReturn } from './data/lending-return.js';
import { initNumberFields } from './lib/number-field.js';
import { keepLabPlace } from './lib/reading-place.js';

initNumberFields();
initPageAccess();
initMotion();
// A lesson's link says where to land and whose question to show. Read it once, before the labs draw.
const arrival = initLendingArrival();
const loanLab = initLending({ arrival });
const loopLab = initBorrowingLoops({ initLiquidation: initLoopLiquidation, arrival });
for (const card of document.querySelectorAll('.loan-layout > :first-child, .loop-layout > :first-child')) markMoreSettings(card);
const lstLab = initLSTLoops({ arrival });
const LABS = {
  loan: { title: 'Lending lab', tab: 'Lending lab', evidence: 'AAVE V3-STYLE · HYPOTHETICAL',
    subtitle: 'Supply ETH, borrow USDC, then change price or time.',
    learn: () => 'lending-learn.html', start: 'lending-learn.html', startText: 'Learn →', startLabel: 'Learn about lending' },
  loops: { title: 'Borrowing loops', tab: 'Borrowing-loop lab', evidence: 'AAVE V3-STYLE · HYPOTHETICAL',
    subtitle: 'Follow borrowed money into more ETH. Test price, interest and unwinding.',
    learn: () => lessonAddress('lending.html#loop-lesson=' + readLoopProgress().progress.currentLesson),
    start: lessonAddress('lending.html#loop-lesson=build'), startText: 'Learn →', startLabel: 'Learn about borrowing loops' },
  lst: { title: 'wstETH loops', tab: 'wstETH loops', evidence: 'CORRELATED ASSETS · HYPOTHETICAL',
    subtitle: 'Build a wstETH/WETH loop. Test its carry, collateral value and exit.',
    learn: () => lessonAddress('lending.html#lst-lesson=discount'),
    start: lessonAddress('lending.html#lst-lesson=discount'), startText: 'Explore a wstETH discount →', startLabel: 'Explore a wstETH discount step by step' },
};
let open = null;

function route(scroll = false) {
  const savedLibrary = location.hash === '#saved-experiments';
  // The three labs share Saved. Each history entry remembers the lab it was opened from.
  const recorded = history.state?.terenLendingView;
  open = savedLibrary ? (Object.hasOwn(LABS, recorded ?? '') ? recorded : open ?? 'loan')
    : location.hash === '#lst-loops' || readLSTHash(location.hash).status !== 'none' ? 'lst'
    : location.hash === '#loops' || readLoopHash(location.hash).status !== 'none' ? 'loops' : 'loan';
  history.replaceState({ ...history.state, terenLendingView: open }, '');
  const lab = LABS[open];
  document.body.dataset.lendingView = open;
  document.getElementById('lending-experiment').hidden = open !== 'loan';
  document.getElementById('lending-loops').hidden = open !== 'loops';
  document.getElementById('lending-lst').hidden = open !== 'lst';
  for (const name of ['loan', 'loops', 'lst']) document.getElementById('lending-tool-' + name).setAttribute('aria-current', name === open ? 'page' : 'false');
  document.getElementById('lending-nav-experiment').href = open === 'lst' ? '#lst-loops' : open === 'loops' ? '#loops' : '#experiment';
  document.getElementById('lending-nav-learn').href = lab.learn();
  document.getElementById('lending-page-title').textContent = lab.title;
  document.getElementById('lending-page-subtitle').textContent = lab.subtitle;
  document.getElementById('lending-evidence').textContent = lab.evidence;
  const start = document.getElementById('lending-start');
  start.href = lab.start; start.textContent = lab.startText; start.setAttribute('aria-label', lab.startLabel);
  document.getElementById('lending-route-note').hidden = !/^#(?:(?:lst|loop)-)?lesson=/.test(location.hash);
  document.title = lab.tab + ' · Teren';
  if (scroll && !savedLibrary) {
    document.getElementById('lending-page-title').focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}
window.addEventListener('hashchange', () => {
  const lesson = lessonFromLink('lending.html', location.hash);
  if (lesson || location.hash === '#learn') location.replace(lesson ? lessonAddress(lesson) : 'lending-learn.html');
  else route(true);
});
// Back can show this page as it was left, with another loop lesson opened since.
window.addEventListener('pageshow', event => { if (event.persisted) document.getElementById('lending-nav-learn').href = LABS[open].learn(); });
// A lesson's Experiment leads back here, to this lab and the setup its address names.
window.addEventListener('pagehide', () => saveLendingReturn(open, location.search, location.hash));
document.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === '_blank') return;
  const url = new URL(link.href);
  if (url.origin === location.origin && url.pathname === location.pathname && url.hash === location.hash
    && ['#experiment', '#loops', '#lst-loops'].includes(url.hash)) { event.preventDefault(); route(true); }
});
route();

initSavedExperiments({ labs: { 'collateral-loan-v1': loanLab, 'collateral-loan-v2': loanLab, 'borrowing-loop-v1': loopLab, 'lst-loop-v1': lstLab, 'lst-loop-v2': lstLab }, onOpen: () => route(true) });
keepLabPlace();
