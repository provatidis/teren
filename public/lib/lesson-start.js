import { showMenuEntry } from './learning-elements.js';
import { keepReadingPlace } from './reading-place.js';

// The start of a lesson page. A wide screen shows every way in above the lessons. On a phone
// one row names the open lesson and opens the list, and the other ways in wait in that list.
const phone = () => matchMedia('(max-width: 750px)');

function arrange() {
  const start = document.querySelector('.learn-start'), note = document.querySelector('.learn-course-note');
  const chapters = document.querySelector('.learn-entry-links'), line = document.querySelector('.learn-meta');
  const small = phone().matches;
  const move = (part, home) => { if (part && part.parentElement !== home) home[part === chapters ? 'prepend' : 'append'](part); };
  move(chapters, small ? note : start);
  // A reader whose progress is not being saved is told on the page, not inside a closed list.
  move(line, small && !line.hasAttribute('data-not-saving') ? note : start);
}

export function initLessonStart(course) {
  const media = phone();
  course.open = !media.matches;
  // Choosing a chapter or a lesson closes the list before the page moves to it.
  course.addEventListener('click', event => {
    if (media.matches && event.target.closest('nav a')) course.open = false;
  }, { capture: true });
  // A turned phone, or a zoomed window, gets the list as a page opened at that width has it. When a
  // link that holds the focus is folded away, the row that opens the list takes the focus.
  media.addEventListener('change', () => {
    const held = document.activeElement;
    course.open = !media.matches;
    arrange();
    if (!held.checkVisibility()) course.querySelector('summary').focus({ preventScroll: true });
    showMenuEntry(course.querySelector('[aria-current="step"]'));
  });
  keepReadingPlace(media, '.learn-lesson :is(h2, h3, p, legend, label, figcaption, dt, th, td, svg[role="img"], summary, button)');
  arrange();
}

export function showSaving(status, saved) {
  status.textContent = saved ? 'Progress saves in this browser.' : 'Saving is unavailable. You can keep learning in this tab.';
  status.closest('.learn-meta').toggleAttribute('data-not-saving', !saved);
  arrange();
}
