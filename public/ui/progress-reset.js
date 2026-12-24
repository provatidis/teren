import { lessonAddress } from '../lib/lesson-pages.js';
import { RESET_TOPICS, topicKeys, topicLessons, resetTopicProgress, noteReset, takeResetNote } from '../data/learning-reset.js';

// One quiet control at the foot of a topic's lesson menu. It asks before it
// clears, and it clears that topic's lessons only.
export function initProgressReset() {
  const cleared = takeResetNote();
  for (const box of document.querySelectorAll('[data-progress-reset]')) {
    const topic = box.dataset.progressReset;
    if (!Object.hasOwn(RESET_TOPICS, topic)) continue;
    const { count, first } = topicLessons(topic);
    const part = name => box.querySelector('[data-reset-' + name + ']');
    const open = part('open'), confirm = part('confirm'), note = part('note');
    part('copy').textContent = 'Clear your answers and done marks in all ' + count + ' ' + RESET_TOPICS[topic] + ' lessons? Your experiments stay.';
    const close = () => { confirm.hidden = true; open.hidden = false; open.focus(); };
    open.addEventListener('click', () => {
      note.hidden = true; open.hidden = true; confirm.hidden = false;
      // Focus lands on the choice that changes nothing.
      part('no').focus();
    });
    part('no').addEventListener('click', close);
    confirm.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); close(); } });
    part('yes').addEventListener('click', () => {
      if (!resetTopicProgress(topic)) {
        close();
        note.textContent = 'This browser did not clear the saved progress.'; note.hidden = false;
        return;
      }
      // Open lessons keep their answers in memory. A reload starts them clean,
      // on the topic's first lesson.
      noteReset(topic);
      history.replaceState(null, '', lessonAddress(first));
      location.reload();
    });
    if (cleared === topic) { note.textContent = 'Progress cleared.'; note.hidden = false; }
    // Another tab cleared this topic. This one still holds the old answers in
    // memory and would save them back, so it starts clean too.
    const keys = topicKeys(topic);
    window.addEventListener('storage', event => { if (keys.includes(event.key) && event.newValue === null) location.reload(); });
  }
}
