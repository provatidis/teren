import { lessonAddress, lessonAt, lessonFromLink, lessonRoute } from './lesson-pages.js';

const START_AT_TOP = 'teren-lesson-page-top-v1';

// learn.html and its two siblings hold no lesson of their own. An older lesson link opens
// that lesson's page, and Learn opens the one the reader was last on. A link that names no
// lesson takes its fragment along, so the page it opens can say so.
// The promise never settles: this page stays as it is until the next one replaces it.
export function openLesson(page, resume) {
  const linked = lessonFromLink(page, location.hash);
  // Learn leads to the top of the course. A link to a lesson leads to the lesson.
  if (!linked) try { sessionStorage.setItem(START_AT_TOP, '1'); } catch { /* The page then opens at its lesson. */ }
  const unknown = linked || location.hash === '#learn' ? '' : location.hash;
  location.replace(lessonAddress(linked ?? resume()) + unknown);
  return new Promise(() => {});
}

// Whether the address still carries such a link’s fragment. “Skip to content” leaves one of its own.
export const namedNoLesson = () => !['', '#main-content'].includes(location.hash);

// Read once, by the lesson page that opens.
export function startsAtTop() {
  try {
    const top = sessionStorage.getItem(START_AT_TOP) !== null;
    sessionStorage.removeItem(START_AT_TOP);
    return top;
  } catch { return false; }
}

// The menu's link to the lesson already open goes to its title. Nothing loads again.
export function stayOnLesson(focus) {
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a');
    if (!link || link.target === '_blank' || link.origin !== location.origin || link.hash) return;
    if (lessonAt(link.pathname) !== document.body.dataset.lesson) return;
    event.preventDefault();
    focus();
  });
}

// Whether the reader came from the lending lab or from one of its lessons.
export function cameFromLending(referrer = document.referrer, origin = location.origin) {
  const from = URL.canParse(referrer) ? new URL(referrer) : null;
  if (from?.origin !== origin) return false;
  return /\/lending(?:-learn)?(?:\.html)?$/.test(from.pathname) || Boolean(lessonRoute(lessonAt(from.pathname))?.startsWith('lending.html'));
}

// Back can show a lesson exactly as it was left. It then counts as opened again: its menu takes
// in what was done since, and Learn and Home lead to it. A lesson that was worked on elsewhere
// opens afresh, also when that was before this tab left it: the answers this tab last read or
// saved are the ones it shows, and counting as opened again would save those over the newer ones.
export function keepLessonCurrent(key, id, reopened, seenText) {
  const answers = text => { try { return JSON.stringify(JSON.parse(text())?.drafts?.[id]); } catch { return null; } };
  let left = 0;
  addEventListener('pagehide', () => { left = scrollY; });
  addEventListener('pageshow', event => {
    if (!event.persisted) return;
    if (answers(() => localStorage.getItem(key)) !== answers(seenText)) reloadAt(left); else reopened();
  });
}

// iPhone Safari shows a page from memory at its top, and goes to the reader's place a moment
// later. Loading again before that would lose the place.
function reloadAt(top, limit = performance.now() + 500) {
  if (Math.abs(scrollY - top) <= 2) location.reload();
  else if (performance.now() < limit) requestAnimationFrame(() => reloadAt(top, limit));
  else { scrollTo({ top, behavior: 'instant' }); location.reload(); }
}
