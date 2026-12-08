// Arriving from a lesson: place its prompt beside the control the reader came to
// use, and land there. The prompt is shown once per visit and takes focus so a
// screen reader announces it.
export function showLessonPrompt(note, prompt, before) {
  note.querySelector('strong').textContent = prompt.label;
  note.querySelector('strong + span, p > span').textContent = prompt.copy;
  const more = note.querySelector('.lab-prompt-more');
  if (more) more.textContent = prompt.more || '';
  if (before) before.before(note);
  note.hidden = false;
  note.classList.add('from-lesson');
  landOnLessonPlace(note);
}

// Land on the part of a lab a lesson's link names: scroll it to the top and
// give it focus, so a screen reader starts there too.
export function landOnLessonPlace(target) {
  if (target.tabIndex < 0) target.tabIndex = -1;
  const land = () => target.scrollIntoView({ block: 'start', behavior: 'instant' });
  const frames = (count, then) => requestAnimationFrame(() => count > 1 ? frames(count - 1, then) : then());
  // A few frames in: the page first scrolls to the lab's own heading. Then once
  // more: on a phone the header shrinks as the page scrolls, and the measured
  // offset under it settles only after the first scroll.
  frames(3, () => { land(); target.focus({ preventScroll: true }); frames(3, land); });
}
