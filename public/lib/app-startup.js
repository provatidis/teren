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
function restoreReadingPosition() {
  const kind = performance.getEntriesByType('navigation')[0]?.type;
  const top = takeReadingPosition(address());
  addEventListener('pagehide', () => saveReadingPosition(address(), scrollY));
  if (top === null || !['reload', 'back_forward'].includes(kind)) return;
  const settle = (frames, then) => requestAnimationFrame(() => frames > 1 ? settle(frames - 1, then) : then());
  // After the page's own first frames. If the browser already got there, leave it alone.
  settle(2, () => {
    const reachable = Math.min(top, document.documentElement.scrollHeight - innerHeight);
    const arrive = () => scrollTo({ top: reachable, behavior: 'instant' });
    if (Math.abs(scrollY - reachable) > 2) arrive();
    if (reachable > 2) stayThere(arrive);
  });
}

// iPhone Safari can still jump to the top of the page just after that, now and then.
// The reader's first touch, key or turn of the wheel ends the watch.
function stayThere(arrive) {
  const until = performance.now() + 400, inputs = ['pointerdown', 'touchstart', 'wheel', 'keydown'];
  let taken = false;
  const take = () => { taken = true; };
  for (const input of inputs) addEventListener(input, take, { once: true, passive: true, capture: true });
  const watch = () => {
    if (taken || performance.now() > until) {
      for (const input of inputs) removeEventListener(input, take, { capture: true });
      return;
    }
    if (scrollY <= 0) arrive();
    requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);
}

// Safari starts a module while the stylesheet before it is still loading. The page would
// then measure its header without any style, and a link into a lesson would land under it.
// A stylesheet that fails must not keep the page closed, so the end of loading is the limit.
function stylesReady() {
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
