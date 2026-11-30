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
    if (Math.abs(scrollY - reachable) > 2) scrollTo({ top: reachable, behavior: 'instant' });
  });
}

export async function startPage(load) {
  const notice = document.getElementById('app-startup');
  const content = document.getElementById('app-content');
  const reload = document.getElementById('app-reload');
  reload.hidden = false;
  reload.addEventListener('click', () => location.reload());

  try {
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
