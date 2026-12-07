import { saveLearningLocation } from '../data/learning-location.js';
import { renderLessonSetup } from '../lib/lesson-setup.js';
import { renderQuestionEvidence } from '../lib/lesson-question-evidence.js';
import { focusSceneOutcome, createPredictionPrompt, markPredictionRevealed, sceneNode } from '../lib/lesson-scene.js';
import { createRangesScene } from '../lib/liquidity-lesson-scenes.js';
import { MANAGEMENT_CHAPTER, MANAGEMENT_SUBTITLE, MANAGEMENT_LESSONS, managementFigure, managementAnswerEvidence } from '../learning/choosing-ranges.js';
import { MANAGEMENT_IDS, checkManagementUnderstanding } from '../models/range-decisions.js';
import { managementLessonFromHash } from '../lib/management-links.js';
import { readManagementProgress, saveManagementProgress, freshManagementDraft } from '../data/management-progress.js';
import { newChoiceSeed, validChoiceSeed } from '../lib/learning-choices.js';
import { learningChoices, learningSources, learningChapter, focusLearningFeedback, focusInitialLesson,
  renderPredictionFeedback, renderUnderstandingFeedback, clearUnderstandingFeedback } from '../lib/learning-elements.js';

// Lesson 2 has no ranges to draw. Its figure is the fee panel, and it holds the
// prediction's answer, so it appears with the outcome.
function createEvidenceScene(evidence, prediction) {
  const element = sceneNode('div', undefined, 'lesson-scene');
  const panel = sceneNode('section', undefined, 'learn-question-evidence');
  panel.id = 'manage-outcome-evidence'; panel.hidden = true;
  element.append(prediction, '\n', panel);
  return { element, show() {}, reveal() { renderQuestionEvidence(panel, evidence); } };
}

export function initManagementLearning() {
  const $ = id => document.getElementById(id), { progress } = readManagementProgress();
  const field = $('manage-prediction-field'), feedback = $('manage-prediction-feedback'), show = $('manage-reveal');
  const total = MANAGEMENT_LESSONS.length;
  let lesson, draft, figure, scene;

  function focus(id) { $(id).focus({ preventScroll: true }); $(id).scrollIntoView({ block: 'start', behavior: 'instant' }); }
  function navigation() {
    $('manage-progress-count').textContent = progress.completed.length + ' of ' + total + ' done';
    if (managementLessonFromHash(location.hash)) learningChapter('Range choices', progress.completed.length, total);
    for (const link of document.querySelectorAll('[data-management-id]')) {
      const id = link.dataset.managementId, active = id === managementLessonFromHash(location.hash), complete = progress.completed.includes(id);
      link.setAttribute('aria-current', active ? 'step' : 'false'); link.classList.toggle('learn-step-done', complete);
      link.querySelector('.learn-step-state').textContent = complete ? 'Done' : active ? 'Now exploring' : 'Open lesson';
    }
  }
  function persist() {
    progress.drafts[lesson.id] = draft;
    const available = saveManagementProgress(progress);
    $('learn-storage').textContent = available ? 'Progress saved in this browser.' : 'Saving is unavailable. You can keep learning in this tab.';
    $('learn-resume').textContent = (draft.prediction || draft.revealed ? 'Continue: ' : 'Start: ') + lesson.short + ' ↓'; navigation();
  }
  function clearFeedback() {
    clearUnderstandingFeedback('manage');
    renderQuestionEvidence($('manage-answer-evidence'));
    $('manage-feedback').hidden = true; $('manage-continue').hidden = true;
  }
  // The lesson states its result in full. A note says what a different
  // prediction would need to be true.
  function showPrediction() {
    const question = lesson.prediction;
    renderPredictionFeedback(feedback, question.choices, draft.prediction, question.correct, lesson.finding, question.notes[draft.prediction]);
    markPredictionRevealed(field);
  }
  function reveal() {
    draft.revealed = true;
    scene.reveal();
    if (figure.kind === 'ranges') scene.show(figure.target);
    showPrediction();
    $('manage-observe').hidden = false; $('manage-assessment').hidden = false;
  }
  // Figures that hold the answer follow the feedback on any checked answer.
  function showAnswerEvidence() {
    const evidence = managementAnswerEvidence(lesson.id);
    if (!evidence) return;
    const path = evidence.scene ? createRangesScene(evidence.scene) : null;
    if (path) { path.reveal(); path.show(evidence.scene.start); }
    renderQuestionEvidence($('manage-answer-evidence'), { ...evidence, figure: path?.element });
  }
  // One question follows the figure. Its own feedback says whether the answer
  // is right and why; the box below only marks the lesson done.
  function check(save = true) {
    const { passed } = checkManagementUnderstanding(lesson.id, draft.application);
    renderUnderstandingFeedback('manage', [{
      container: 'manage-applications', selected: draft.application, correct: passed,
      explanation: draft.application ? lesson.application.feedback[draft.application] : 'Choose an answer, or open the hint below.',
    }]);
    if (draft.application) showAnswerEvidence();
    const index = MANAGEMENT_IDS.indexOf(lesson.id), next = MANAGEMENT_LESSONS[index + 1];
    $('manage-feedback').hidden = !passed;
    $('manage-feedback-title').textContent = 'Lesson ' + (index + 1) + ' done.';
    $('manage-feedback-copy').textContent = lesson.accomplishment;
    $('manage-continue').hidden = !passed;
    $('manage-next').href = next ? '#manage=' + next.id : '#applied=fees-over-time';
    $('manage-next').textContent = next ? 'Next: ' + next.short + ' →' : 'Next: Two real liquidity positions →';
    if (passed && !progress.completed.includes(lesson.id)) progress.completed.push(lesson.id);
    if (save) { persist(); focusLearningFeedback('manage', true); } else navigation();
  }
  function showOutcome() {
    reveal(); persist();
    focusSceneOutcome($('manage-scene'));
  }
  function activate(scroll = false) {
    const id = managementLessonFromHash(location.hash); $('learn-management').hidden = !id; navigation(); if (!id) return;
    saveLearningLocation('learn.html#manage=' + id);
    lesson = MANAGEMENT_LESSONS.find(item => item.id === id); draft = progress.drafts[id] || freshManagementDraft(id);
    if (!validChoiceSeed(draft.choiceSeed)) draft.choiceSeed = newChoiceSeed();
    for (const key of ['prediction', 'application']) if (!lesson[key].choices.some(([value]) => value === draft[key])) draft[key] = '';
    $('learn-page-title').textContent = MANAGEMENT_CHAPTER; $('learn-page-subtitle').textContent = MANAGEMENT_SUBTITLE;
    document.title = lesson.short + ' · Liquidity lessons · Teren'; $('learn-route-note').hidden = true;
    $('manage-number').textContent = 'LESSON ' + (MANAGEMENT_IDS.indexOf(id) + 1) + ' OF ' + total;
    for (const key of ['title', 'intro']) $('manage-' + key).textContent = lesson[key];
    $('manage-scene-title').textContent = lesson.sceneTitle;
    renderLessonSetup($('manage-setup'), lesson.setup);
    $('manage-takeaway').textContent = lesson.takeaway ?? ''; $('manage-takeaway').hidden = !lesson.takeaway;
    $('manage-application-label').textContent = lesson.applicationLabel;
    $('manage-application-context').textContent = lesson.applicationContext;
    $('manage-hint-text').textContent = lesson.hint; $('manage-hint').open = false; $('manage-deeper').open = false;
    $('manage-deeper-copy').replaceChildren(...lesson.deeper.map(text => sceneNode('p', text)));
    learningSources($('manage-sources'), lesson.sources);
    $('manage-observe').hidden = true; $('manage-assessment').hidden = true; clearFeedback();

    // Answers on a scale are listed as written. Others are shuffled.
    for (const [key, container] of [['prediction', 'manage-predictions'], ['application', 'manage-applications']]) {
      const question = lesson[key];
      $('manage-' + key + '-question').textContent = question.question;
      learningChoices($(container), {
        name: 'manage-' + key, values: question.choices, selected: draft[key], seed: draft.choiceSeed, group: lesson.id + key, shuffle: !question.listed,
        onChange(value) {
          draft[key] = value;
          if (key === 'application') clearFeedback();
          else if (draft.revealed) showPrediction();
          persist();
        },
      });
    }
    // The prediction sits in the figure, above what it is about.
    const prompt = createPredictionPrompt(field, { selected: draft.prediction, button: show, feedback, onShow: showOutcome });
    figure = managementFigure(id);
    scene = figure.kind === 'ranges' ? createRangesScene({ ...figure, note: lesson.figureNote }, prompt) : createEvidenceScene(figure.evidence, prompt);
    $('manage-scene').replaceChildren(scene.element);
    if (draft.revealed) {
      reveal();
      if (checkManagementUnderstanding(id, draft.application).passed) check(false);
    }
    persist();
    if (!matchMedia('(max-width: 750px)').matches) {
      const sidebar = document.querySelector('.learn-sidebar'), selected = document.querySelector('[data-management-id="' + id + '"]');
      const bounds = selected.getBoundingClientRect(), visible = sidebar.getBoundingClientRect();
      if (bounds.bottom > visible.bottom) sidebar.scrollTop += bounds.bottom - visible.bottom + 24;
      else if (bounds.top < visible.top) sidebar.scrollTop += bounds.top - visible.top - 24;
    }
    if (scroll) focus('manage-title');
  }
  MANAGEMENT_LESSONS.forEach((item, index) => {
    const li = document.createElement('li'), link = document.createElement('a'); link.href = '#manage=' + item.id; link.dataset.managementId = item.id;
    const copy = sceneNode('span', undefined, 'learn-step-copy');
    copy.append(sceneNode('strong', item.short), ' ', sceneNode('span', undefined, 'learn-step-state'));
    link.append(sceneNode('span', String(index + 1).padStart(2, '0'), 'learn-step-number'), ' ', copy); li.append(link); $('manage-lesson-list').append(li);
    link.addEventListener('click', () => { if (matchMedia('(max-width: 750px)').matches) $('learn-course').open = false; });
  });
  $('manage-assessment-form').addEventListener('submit', event => { event.preventDefault(); if (draft?.revealed) check(); });
  $('manage-fresh').addEventListener('click', () => { progress.drafts[lesson.id] = freshManagementDraft(lesson.id); activate(true); });
  $('manage-topics').addEventListener('click', () => { $('learn-course').open = true; const summary = $('learn-course').querySelector('summary'); summary.focus({ preventScroll: true }); $('learn-course').scrollIntoView({ block: 'start', behavior: 'instant' }); });
  $('learn-resume').addEventListener('click', () => { if (managementLessonFromHash(location.hash)) focus('manage-title'); });
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href^="#manage="]');
    if (link && link.hash === location.hash && managementLessonFromHash(link.hash)) { event.preventDefault(); focus('manage-title'); }
  });
  window.addEventListener('hashchange', () => activate(true)); activate();
  if (managementLessonFromHash(location.hash)) focusInitialLesson('manage-title');
}
