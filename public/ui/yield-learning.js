import { YIELD_LESSONS } from '../learning/yield-lessons.js';
import { freshYieldDraft, readYieldProgress, saveYieldProgress, YIELD_LEARNING_KEY } from '../data/yield-lesson-progress.js';
import { noteStored, takeStored } from '../data/lesson-progress-merge.js';
import { saveLearningLocation } from '../data/learning-location.js';
import { learningChoices, learningSources, focusInitialLesson, focusLearningFeedback,
  renderPredictionFeedback, renderUnderstandingFeedback, clearUnderstandingFeedback } from '../lib/learning-elements.js';
import { renderLessonSetup } from '../lib/lesson-setup.js';
import { renderQuestionEvidence } from '../lib/lesson-question-evidence.js';
import { createPredictionPrompt, markPredictionRevealed, focusSceneOutcome, sceneNode } from '../lib/lesson-scene.js';
import { createYieldLessonScene } from '../lib/yield-lesson-scene.js';

const el = id => document.getElementById('yl-' + id);
const route = id => '#lesson=' + id;

export function initYieldLearning() {
  const progress = readYieldProgress(YIELD_LESSONS);
  noteStored(progress, YIELD_LEARNING_KEY);
  const field = el('prediction-field'), feedback = el('prediction-feedback'), reveal = el('reveal');
  const course = el('course');
  const phone = matchMedia('(max-width: 750px)');
  const menu = document.getElementById('learn-lesson-list');
  let lesson, draft, scene;

  const links = YIELD_LESSONS.map((entry, index) => {
    const row = sceneNode('li');
    const link = sceneNode('a');
    link.href = route(entry.id);
    const labels = sceneNode('span', undefined, 'learn-step-copy');
    const state = sceneNode('span', '', 'learn-step-state');
    labels.append(sceneNode('strong', entry.short), ' ', state);
    link.append(sceneNode('span', String(index + 1), 'learn-step-number'), ' ', labels);
    row.append(link);
    menu.append(row);
    return { id: entry.id, link, state };
  });
  function updateNavigation() {
    el('progress').textContent = progress.completed.length + ' of ' + links.length + ' done';
    for (const { id, link, state } of links) {
      const completed = progress.completed.includes(id);
      link.classList.toggle('learn-step-done', completed);
      if (id === lesson.id) link.setAttribute('aria-current', 'step');
      else link.removeAttribute('aria-current');
      state.textContent = completed ? 'Done' : id === lesson.id ? 'Now exploring' : 'Open lesson';
    }
  }
  function save() {
    progress.drafts[lesson.id] = draft;
    const saved = saveYieldProgress(progress, YIELD_LESSONS, lesson.id);
    noteStored(progress, YIELD_LEARNING_KEY);
    el('storage').textContent = saved ? 'Progress saves in this browser.' : 'Saving is unavailable. You can keep learning in this tab.';
    updateNavigation();
  }
  function showPrediction() {
    const question = lesson.prediction;
    // The lesson states its result in full. A note says what a different
    // prediction would need to be true.
    renderPredictionFeedback(feedback, question.choices, draft.prediction, question.correct,
      lesson.finding, question.notes?.[draft.prediction]);
    markPredictionRevealed(field);
    el('observe').hidden = false;
    el('assessment').hidden = false;
  }
  function showOutcome() {
    draft.revealed = true;
    scene.showOutcome();
    showPrediction();
    save();
    focusSceneOutcome(el('activity'));
  }
  function clearCheck() {
    clearUnderstandingFeedback('yl');
    renderQuestionEvidence(el('answer-evidence'));
    el('feedback').hidden = true;
    el('continue').hidden = true;
  }
  // One question follows the figure. Its own feedback says whether the answer
  // is right and why; the box below only marks the lesson done.
  function showCheck() {
    const selected = draft.application, question = lesson.application;
    const passed = selected === question.correct;
    renderUnderstandingFeedback('yl', [{
      container: 'yl-application-choices', selected, correct: passed,
      explanation: selected ? question.feedback[selected] : 'Choose an answer, or open the hint below.',
    }]);
    // A lab link for the question's own case follows any checked answer.
    renderQuestionEvidence(el('answer-evidence'), selected ? lesson.answerEvidence : undefined);
    el('feedback').hidden = !passed;
    el('feedback-title').textContent = 'Lesson ' + (YIELD_LESSONS.indexOf(lesson) + 1) + ' done.';
    el('feedback-copy').textContent = lesson.accomplishment;
    el('continue').hidden = !passed;
    return passed;
  }

  function activate(entry) {
    lesson = entry;
    // Another tab may have worked on this lesson since this one last read: open what is stored.
    takeStored(progress, YIELD_LEARNING_KEY, () => readYieldProgress(YIELD_LESSONS));
    draft = progress.drafts[entry.id] || freshYieldDraft(entry);
    saveLearningLocation('yield-learn.html' + route(entry.id));
    const index = YIELD_LESSONS.indexOf(entry);
    document.title = entry.short + ' · Yield trading lessons · Teren';
    el('number').textContent = 'LESSON ' + (index + 1) + ' OF ' + links.length;
    for (const key of ['intro', 'title']) el(key).textContent = entry[key];
    el('scene-title').textContent = entry.scene.title;
    renderLessonSetup(el('setup'), entry.setup);
    scene = createYieldLessonScene(entry.scene, el('stage-controls'), el('scene-drawing'), el('scene-caption'), el('scene-explorer'));
    scene.show(draft.revealed ? entry.scene.outcome ?? entry.scene.stages.length - 1 : 0, false);
    el('takeaway').textContent = entry.takeaway ?? '';
    el('takeaway').hidden = !entry.takeaway;
    el('application-label').textContent = entry.applicationLabel;
    el('application-context').textContent = entry.applicationContext;
    el('hint-text').textContent = entry.hint;
    el('reading').replaceChildren(...entry.deeper.map(copy => sceneNode('p', copy)));
    learningSources(el('sources'), entry.sources);
    el('explore').href = entry.experimentHref;
    el('explore').textContent = entry.experimentLabel + ' ↗';
    el('explore-note').textContent = entry.experimentNote ?? '';
    el('explore-note').hidden = !entry.experimentNote;
    const next = YIELD_LESSONS[index + 1];
    // The course ends in the reader's own lab, on the early-sale comparison, where their changes are saved.
    el('next').href = next ? route(next.id) : 'yield.html#early-exit';
    el('next').textContent = next ? 'Next: ' + next.short + ' →' : 'Try your own exit →';
    // The last lesson also leads to the recorded month, where the same three choices met a real rate change.
    el('case').hidden = Boolean(next);
    el('deeper').open = false;
    el('hint').open = false;
    el('observe').hidden = true;
    el('assessment').hidden = true;
    clearCheck();

    // Answers on a scale are listed as written. Others are shuffled.
    for (const key of ['prediction', 'application']) {
      const question = entry[key];
      el(key + '-question').textContent = question.question;
      learningChoices(el(key + '-choices'), {
        name: 'yl-' + key, values: question.choices, selected: draft[key], seed: draft.seed, group: entry.id + key, shuffle: !question.listed,
        onChange(value) {
          draft[key] = value;
          if (key === 'prediction') {
            if (draft.revealed) showPrediction();
          } else {
            draft.checked = false;
            clearCheck();
          }
          save();
        },
      });
    }
    const prompt = createPredictionPrompt(field, { selected: draft.prediction, button: reveal, feedback, onShow: showOutcome });
    el('prompt').replaceChildren(prompt);
    if (draft.revealed) {
      showPrediction();
      if (draft.checked) showCheck();
    }
    updateNavigation();
  }

  function fromLocation() {
    const requested = YIELD_LESSONS.find(entry => location.hash === route(entry.id));
    el('route-note').hidden = !location.hash || Boolean(requested);
    activate(requested || YIELD_LESSONS[0]);
  }
  function focusLesson() {
    el('title').focus({ preventScroll: true });
    el('title').scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  function followLesson(event) {
    const link = event.target.closest('a');
    if (!link || event.button !== 0 || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
    const entry = YIELD_LESSONS.find(item => link.getAttribute('href') === route(item.id));
    if (!entry) return;
    event.preventDefault();
    if (phone.matches) course.open = false;
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    if (lesson !== entry) activate(entry);
    el('route-note').hidden = true;
    focusLesson();
  }

  menu.addEventListener('click', followLesson);
  el('next').addEventListener('click', followLesson);
  el('all').addEventListener('click', () => {
    course.open = true;
    course.querySelector('summary').focus({ preventScroll: true });
    course.scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  el('form').addEventListener('submit', event => {
    event.preventDefault();
    if (!draft.revealed) return;
    draft.checked = true;
    if (showCheck() && !progress.completed.includes(lesson.id)) progress.completed.push(lesson.id);
    save();
    // Stay with the answer and its feedback. The done box follows below.
    focusLearningFeedback('yl', true);
  });
  el('retry').addEventListener('click', () => {
    draft = freshYieldDraft(lesson);
    save();
    activate(lesson);
    focusLesson();
  });
  window.addEventListener('hashchange', fromLocation);
  if (phone.matches) course.open = false;
  fromLocation();
  if (location.hash === route(lesson.id)) focusInitialLesson('yl-title');
}
