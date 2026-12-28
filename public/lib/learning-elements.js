import { orderedLearningChoices, predictionFeedback } from './learning-choices.js';
import { startsAtTop } from './lesson-visit.js';

export function renderPredictionFeedback(element, choices, selected, actual, finding, note) {
  const copy = predictionFeedback(choices, selected, actual, finding, note);
  const hasPrediction = choices.some(([id]) => id === selected);
  element.dataset.state = hasPrediction ? selected === actual ? 'match' : 'different' : 'skipped';
  const heading = hasPrediction ? copy.slice(0, copy.indexOf('.') + 1) : 'What happens';
  const title = document.createElement('strong'); title.textContent = heading;
  const detail = document.createElement('span'); detail.textContent = hasPrediction ? copy.slice(heading.length).trim() : copy;
  element.replaceChildren(title, ' ', detail);
}

// A line can end between a sign and its amount: after "−" everywhere, after "+" in Firefox.
export function wholeAmounts(text) {
  return text.split(/([+−]\$[\d,]+(?:\.\d+)?)/).map((part, i) => i % 2
    ? Object.assign(document.createElement('span'), { className: 'money-figure', textContent: part }) : part);
}

export function learningChapter(chapter, lesson, completed, total) {
  document.getElementById('learn-current-lesson').textContent = 'LESSON ' + lesson + ' OF ' + total;
  document.getElementById('learn-current-chapter').textContent = chapter;
  document.getElementById('learn-current-progress').textContent = completed + ' of ' + total + ' done';
  // The chapter's link says it is open. On a phone the list then shows only that chapter's lessons.
  for (const link of document.querySelectorAll('.learn-entry-links a')) link.setAttribute('aria-current', String(link.textContent === chapter));
  for (const part of document.querySelectorAll('#learn-course [data-chapter]')) part.toggleAttribute('data-elsewhere', part.dataset.chapter !== chapter);
}

// A lesson with one question passes `answer`: the reader stays with that
// question's feedback, right or not, and the done box follows below it.
export function focusLearningFeedback(prefix, answer = false) {
  const feedback = document.querySelector(answer ? '[data-check="' + prefix + '"]'
    : '[data-check="' + prefix + '"][data-state="different"], [data-check="' + prefix + '"][data-state="unanswered"]')
    || document.getElementById(prefix + '-feedback');
  feedback.focus({ preventScroll: true });
  const field = feedback.closest('fieldset');
  let target = field || feedback;
  const context = field?.previousElementSibling;
  // A question with no case above it keeps its own box hidden: scroll to the question.
  if (context?.classList.contains('learn-application-setup') && !context.hidden) {
    const topInset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    if (field.getBoundingClientRect().bottom - context.getBoundingClientRect().top <= innerHeight - topInset - 48) target = context;
  }
  // Keep the question and chosen answer in view, while announcing its feedback.
  target.scrollIntoView({ block: 'start', behavior: 'instant' });
}

// Explain each answer where it was chosen. These states are transient; completion
// remains the existing two-question progress check, with no attempt scoring.
export function renderUnderstandingFeedback(prefix, entries) {
  for (const { container, selected, correct, explanation } of entries) {
    const choices = document.getElementById(container);
    const field = choices.closest('fieldset');
    const id = container + '-feedback';
    let feedback = document.getElementById(id);
    if (!feedback) {
      feedback = document.createElement('div');
      feedback.id = id;
      feedback.className = 'learn-answer-feedback';
      feedback.tabIndex = -1;
      feedback.dataset.check = prefix;
      choices.after(feedback);
    }
    const state = !selected ? 'unanswered' : correct ? 'match' : 'different';
    feedback.dataset.state = state;
    const title = document.createElement('strong');
    title.id = id + '-title';
    title.textContent = state === 'match' ? 'That’s right.' : state === 'different' ? 'Not quite — here’s why.' : 'Choose an answer to compare.';
    const detail = document.createElement('p'); detail.id = id + '-detail'; detail.textContent = explanation;
    feedback.replaceChildren(title, '\n', detail);
    feedback.setAttribute('aria-labelledby', field.querySelector('legend').id + ' ' + title.id);
    feedback.setAttribute('aria-describedby', detail.id);
    const describedBy = new Set((field.getAttribute('aria-describedby') || '').split(' ').filter(Boolean));
    describedBy.add(id); field.setAttribute('aria-describedby', [...describedBy].join(' '));
  }
}

export function clearUnderstandingFeedback(prefix) {
  for (const feedback of document.querySelectorAll('[data-check="' + prefix + '"]')) {
    const field = feedback.closest('fieldset');
    const ids = (field.getAttribute('aria-describedby') || '').split(' ').filter(id => id && id !== feedback.id);
    if (ids.length) field.setAttribute('aria-describedby', ids.join(' '));
    else field.removeAttribute('aria-describedby');
    feedback.remove();
  }
}

// A newly opened lesson link should land on that lesson. Reload and browser
// history keep their reading position instead of being pulled back to its top,
// and Learn opens the course at the top of its page.
export function focusInitialLesson(id) {
  if (startsAtTop() || performance.getEntriesByType('navigation')[0]?.type !== 'navigate') return;
  requestAnimationFrame(() => {
    const heading = document.getElementById(id);
    if (heading && !heading.closest('[hidden]')) showLessonTitle(heading);
  });
}
// A lesson's title takes focus, and the page shows the row above it that says
// which lesson this is. Scrolling to the title alone leaves that row under the header.
export function showLessonTitle(heading) {
  heading.focus({ preventScroll: true });
  const row = heading.closest('article')?.querySelector('.learn-lesson-heading');
  (row ?? heading).scrollIntoView({ block: 'start', behavior: 'instant' });
}
// Keeps the open lesson's entry in view in the lesson menu on a wide screen. It
// measures on the next frame, once every chapter has added its own list to the menu.
export function showMenuEntry(selected) {
  if (!selected || matchMedia('(max-width: 750px)').matches) return;
  requestAnimationFrame(() => {
    const sidebar = selected.closest('.learn-sidebar');
    if (!sidebar) return;
    const bounds = selected.getBoundingClientRect(), visible = sidebar.getBoundingClientRect();
    if (bounds.bottom > visible.bottom) sidebar.scrollTop += bounds.bottom - visible.bottom + 24;
    else if (bounds.top < visible.top) sidebar.scrollTop += bounds.top - visible.top - 24;
  });
}

export function learningChoices(container, {name,values,selected,seed,group,onChange,shuffle=true}) {
  const ordered=shuffle?orderedLearningChoices(values,seed,group):values;
  container.replaceChildren(...ordered.map(([value,copy])=>{
    const label=document.createElement('label');label.className='learn-choice';
    const input=document.createElement('input');input.type='radio';input.name=name;input.value=value;input.checked=value===selected;
    const text=document.createElement('span');text.textContent=copy;label.append(input,' ',text);
    input.addEventListener('change',()=>onChange(value));return label;
  }));
}
export function learningMetric(label,value,note='') {
  const block=document.createElement('div');block.className='learn-metric';
  const title=document.createElement('span');title.className='label';title.textContent=label;
  const amount=document.createElement('strong');amount.textContent=value;
  const detail=document.createElement('span');detail.className='learn-metric-note';detail.textContent=note;
  block.append(title,' ',amount,' ',detail);return block;
}
export function learningSources(container,sources) {
  container.replaceChildren(...sources.map(source=>{
    const item=document.createElement('li'),link=document.createElement('a');
    link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=source.title+' ↗';item.append(link);return item;
  }));
}
export function learningPitfall(container,entry) {
  const title=document.createElement('strong'),copy=document.createElement('p'),link=document.createElement('a');
  title.textContent=entry.title;copy.textContent=entry.copy;
  link.href=entry.url;link.target='_blank';link.rel='noopener noreferrer';link.className='line-link';link.textContent='Read the source ↗';
  container.replaceChildren(title,' ',copy,' ',link);
}
