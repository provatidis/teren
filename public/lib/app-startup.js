import { saveReadingPosition, takeReadingPosition } from '../data/reading-position.js';

// Keep the static fallback usable even when this module cannot be fetched.
// Inert content keeps its layout for native scroll restoration during loading.
// Only a fully initialized page may reveal and enable it.
//
// That native restoration only reaches as far as the placeholder page is tall.
// A reader further down a lesson lands somewhere else after a reload, so the
// page also saves the position on the way out and, on a reload or a step
// through history, returns to it once the real page is in place.
const address = () => location.pathname + location.search + location.hash;
let returned = false;
// Whether this page was loaded again and has taken its reader back to where they were.
export const returnedToPlace = () => returned;
function restoreReadingPosition() {
  const kind = performance.getEntriesByType('navigation')[0]?.type;
  const top = takeReadingPosition(address());
  let returning = top !== null && ['reload', 'back_forward'].includes(kind);
  // Left again before it got there, the page still means the same place.
  addEventListener('pagehide', () => saveReadingPosition(address(), returning ? top : scrollY));
  if (!returning) return;
  returned = true;
  const settle = (frames, then) => requestAnimationFrame(() => frames > 1 ? settle(frames - 1, then) : then());
  // After the page's own first frames.
  settle(2, () => returnTo(top, () => { returning = false; }));
}

// Two things can come between. A recorded lesson reads its record after it has opened, and is one
// screen tall until then. And iPhone Safari can jump to the top just after the page got there.
// So the page goes on until it has stayed at the reader's place for a moment, or cannot reach it.
// The reader's first touch, key, click or turn of the wheel ends it at once.
const GROWING = 10000, STAYING = 400, INPUTS = ['pointerdown', 'touchstart', 'wheel', 'keydown', 'click'];
function returnTo(top, there) {
  const opened = performance.now();
  let at = scrollY, height = 0, arrived = null, taken = false;
  const take = () => { taken = true; };
  for (const input of INPUTS) addEventListener(input, take, { passive: true, capture: true });
  const step = () => {
    const now = performance.now();
    const { scrollHeight } = document.documentElement;
    const reachable = Math.max(0, Math.min(top, scrollHeight - innerHeight));
    // As a page grows, the browser moves it a little to keep the words in view where they are.
    if (scrollHeight !== height) { height = scrollHeight; at = scrollY; }
    if (!taken) {
      // Any other place is one the browser or the page chose since. If the browser already got there, leave it alone.
      if (Math.abs(scrollY - reachable) > 2 && (scrollY <= 0 || Math.abs(scrollY - at) <= 2)) scrollTo({ top: reachable, behavior: 'instant' });
      if (Math.abs(scrollY - reachable) <= 2) at = scrollY;
      if (reachable >= top - 2) { there(); if (document.readyState === 'complete') arrived ??= now; }
      if (now - opened < GROWING && (arrived === null || now - arrived < STAYING)) { requestAnimationFrame(step); return; }
    }
    for (const input of INPUTS) removeEventListener(input, take, { capture: true });
    there();
  };
  step();
}

// Safari starts a module while the stylesheet before it is still loading. The page would
// then measure its header without any style, and a link into a lesson would land under it.
// A stylesheet that fails must not keep the page closed, so the end of loading is the limit.
export function stylesReady() {
  const waiting = [...document.querySelectorAll('link[rel=stylesheet]')].filter(link => !link.sheet);
  if (!waiting.length || document.readyState === 'complete') return;
  return Promise.race([
    new Promise(resolve => addEventListener('load', resolve, { once: true })),
    Promise.all(waiting.map(link => new Promise(resolve => {
      link.addEventListener('load', resolve, { once: true });
      link.addEventListener('error', resolve, { once: true });
    }))),
  ]);
}

export async function startPage(load) {
  const notice = document.getElementById('app-startup');
  const content = document.getElementById('app-content');
  const reload = document.getElementById('app-reload');
  reload.hidden = false;
  reload.addEventListener('click', () => location.reload());

  try {
    await stylesReady();
    await load();
    if (content) {
      content.hidden = false;
      content.inert = false;
    }
    notice.dataset.state = 'ready';
    notice.hidden = true;
    restoreReadingPosition();
  } catch (error) {
    if (content) content.hidden = true;
    notice.dataset.state = 'failed';
    document.getElementById('app-startup-title').textContent = 'This page couldn’t finish opening.';
    document.getElementById('app-startup-message').textContent = content
      ? 'The interactive tools are unavailable. Reload this page to try again.'
      : 'Saved shortcuts are unavailable. You can still open the labs and lessons, or reload this page to try again.';
    console.error('Teren could not start this page.', error);
  }
}
