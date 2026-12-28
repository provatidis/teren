// What a lab says of the reader's own setup, and of one it did not find in this browser.
export const KEPT_SETUP = 'Working setup kept in this browser. Copy a link to keep or share it.';
export const LINKED_SETUP = 'Setup opened from a link. Editing it updates your working setup.';

// Only the address waits during a long drag. The results and local draft still
// follow every movement. Flush on release so an immediate reload sees the edit.
const releases = ['pointerup', 'pointercancel', 'change'];
let pending, timer;

function replace(from, hash, delay = 1000) {
  if (location.hash !== from || from === hash) return;
  // Some browsers throw at their history limit. Chrome silently ignores the write.
  try { history.replaceState(history.state, '', hash); } catch { /* Check the address below. */ }
  if (location.hash === from && delay <= 16000) timer = setTimeout(() => replace(from, hash, delay * 2), delay);
}

function flush() {
  clearTimeout(timer);
  for (const type of releases) removeEventListener(type, flush, true);
  const { from, hash } = pending;
  pending = null;
  replace(from, hash);
}

export function followSetup(hash) {
  clearTimeout(timer);
  // initMotion marks a pointer drag, never a keyboard step or typed amount.
  if (!globalThis.document?.documentElement.dataset.scrubbing) return replace(location.hash, hash);
  if (!pending) for (const type of releases) addEventListener(type, flush, true);
  pending = { from: location.hash, hash };
  timer = setTimeout(flush, 150); // A pause, or a release outside the window.
}
