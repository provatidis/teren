import { saveLearningLocation } from '../data/learning-location.js';
import { renderLessonSetup, lendingLessonSetup } from '../lib/lesson-setup.js';
import { renderQuestionEvidence } from '../lib/lesson-question-evidence.js';
import { LENDING_LESSONS } from '../learning/lending-essentials.js';
import { LOOP_LESSONS } from '../learning/borrowing-loops.js';
import { LST_DISCOUNT_LESSON, lstDiscountCase, checkLSTDiscountUnderstanding } from '../learning/lst-discount-lesson.js';
import { readLSTLessonProgress, saveLSTLessonProgress } from '../data/lst-lesson-progress.js';
import { lendingCase, checkLendingUnderstanding } from '../models/lending-lessons.js';
import { loopCase, checkLoopUnderstanding } from '../models/loop-lessons.js';
import { readLendingProgress, saveLendingProgress, LENDING_QUESTION_REVISIONS } from '../data/lending-state.js';
import { readLoopProgress, saveLoopProgress, readLendingChapter, saveLendingChapter, LOOP_QUESTION_REVISIONS } from '../data/loop-state.js';
import { loanHash } from '../lib/lending-links.js';
import { loopHash } from '../lib/loop-links.js';
import { fmt, usd } from '../lib/format.js';
import { lendingMetrics } from '../lib/lending-presentation.js';
import { loopLessonMetrics } from '../lib/loop-presentation.js';
import { renderLoopMoneyFlow } from '../lib/loop-money-flow.js';
import { createLendingScene } from '../lib/lending-lesson-scenes.js';
import { createLoanConditionScene } from '../lib/loan-condition-scene.js';
import { createLoanResponseScene } from '../lib/loan-response-scene.js';
import { createLoopStressScene } from '../lib/loop-stress-scene.js';
import { createLSTDiscountScene, renderLSTMarketFollowup } from '../lib/lst-discount-scene.js';
import { focusSceneOutcome, createPredictionPrompt, markPredictionRevealed } from '../lib/lesson-scene.js';
import { newChoiceSeed } from '../lib/learning-choices.js';
import { learningChoices, learningMetric, learningSources, focusLearningFeedback, renderPredictionFeedback, renderUnderstandingFeedback, clearUnderstandingFeedback } from '../lib/learning-elements.js';

export function initLendingLearning() {
  const $ = id => document.getElementById(id);
  const predictionFeedbackElement = $('lend-prediction-feedback');
  const predictionField = $('lend-prediction-field'), revealButton = $('lend-reveal');
  const courses = {
    essentials: { lessons: LENDING_LESSONS, example: lendingCase, check: checkLendingUnderstanding,
      metrics: lendingMetrics, hash: loanHash, save: saveLendingProgress, progress: readLendingProgress().progress,
      route: '#lesson=', name: 'Essentials', experiment: '#experiment', revisions: LENDING_QUESTION_REVISIONS },
    loops: { lessons: LOOP_LESSONS, example: loopCase, check: checkLoopUnderstanding,
      metrics: loopLessonMetrics, hash: loopHash, save: saveLoopProgress, progress: readLoopProgress().progress,
      route: '#loop-lesson=', name: 'Borrowing loops', experiment: '#loops', revisions: LOOP_QUESTION_REVISIONS },
    lst: { lessons: [LST_DISCOUNT_LESSON], example: lstDiscountCase, check: checkLSTDiscountUnderstanding,
      save: saveLSTLessonProgress, progress: readLSTLessonProgress().progress,
      route: '#lst-lesson=', name: 'wstETH discounts', experiment: '#lst-loops', revisions: {} },
  };
  let chapter = 'essentials', course = courses.essentials, progress = course.progress;
  let lesson, draft, example, lessonScene, loopScene;
  const foundationLesson = () => chapter === 'essentials' && ['supply', 'borrow', 'conditions', 'respond'].includes(lesson?.id);
  const stressLesson = () => chapter === 'loops' && lesson?.id === 'stress';
  const visualLesson = () => foundationLesson() || chapter === 'lst' || chapter === 'loops' && ['build', 'stress', 'unwind'].includes(lesson?.id);
  const revealLabel = () => visualLesson() ? 'Explain the question outcome ↓' : 'Read the result ↓';
  // The essentials and the borrowing loops ask one question after the figure.
  // The wstETH lesson still asks two: why the result happened, then another case.
  const oneQuestion = () => !lesson.reasons;
  const fresh = () => ({ prediction: '', reason: '', application: '', revealed: false, seed: newChoiceSeed() });
  function questionOutcome() {
    const input = example.input;
    if (chapter === 'lst') return 'After the ' + input.discount + '% market discount';
    if (lesson.id === 'supply') return 'After one year with collateral off';
    if (lesson.id === 'borrow') return 'After borrowing ' + fmt(input.borrow, 0) + ' USDC';
    if (lesson.id === 'conditions') return 'After one year at ' + usd(input.start) + ' per ETH';
    if (lesson.id === 'respond') return 'With ' + usd(input.budget) + ' per choice';
    if (lesson.id === 'build') return 'After borrowing, buying and supplying the ETH';
    if (lesson.id === 'stress') return 'With ETH at ' + usd(input.future);
    return 'At the first repayment';
  }
  function updatePredictionFeedback() {
    // A one-question lesson states its result in full and says what a different
    // prediction would need to be true.
    const finding = oneQuestion() ? lesson.finding : questionOutcome() + ': ' + lesson.finding[0].toLowerCase() + lesson.finding.slice(1);
    renderPredictionFeedback(predictionFeedbackElement, lesson.predictions, draft.prediction, example.prediction,
      finding, lesson.predictionNotes?.[draft.prediction]);
    markPredictionRevealed(predictionField);
  }
  function navigation() {
    $('lend-progress').textContent = progress.completed.length + ' of ' + course.lessons.length + ' done';
    $('lend-current-chapter').textContent = course.name;
    for (const name of Object.keys(courses)) $('lend-chapter-' + name).setAttribute('aria-current', name === chapter ? 'true' : 'false');
    for (const link of document.querySelectorAll('[data-lending-lesson]')) {
      const id = link.dataset.lendingLesson;
      link.setAttribute('aria-current', id === lesson?.id ? 'step' : 'false');
      link.classList.toggle('learn-step-done', progress.completed.includes(id));
      link.querySelector('.learn-step-state').textContent = progress.completed.includes(id) ? 'Done' : id === lesson?.id ? 'Now exploring' : 'Open lesson';
    }
  }
  function persist() {
    progress.currentLesson = lesson.id;
    progress.drafts[lesson.id] = draft;
    saveLendingChapter(chapter);
    $('lend-storage').textContent = course.save(progress)
      ? 'Lesson progress saved in this browser.' : 'Saving is unavailable. You can keep learning in this tab.';
    navigation();
  }
  function clearFeedback() {
    clearUnderstandingFeedback('lend');
    renderQuestionEvidence($('lend-answer-evidence'));
    $('lend-feedback').hidden = true;
    $('lend-continue').hidden = true;
    $('lst-lesson-followup').hidden = true;
  }
  function reveal() {
    draft.revealed = true;
    updatePredictionFeedback();
    const metrics = course.metrics?.(lesson.id, example.result) || [];
    $('lend-metrics').replaceChildren(...metrics.map(items => learningMetric(...items)));
    $('lend-metrics').hidden = visualLesson();
    $('lend-observe').hidden = false;
    $('lend-assessment').hidden = false;
    $('lend-reveal').textContent = revealLabel();
    persist();
  }
  function check(save = true) {
    const result = course.check(lesson.id, draft.reason, draft.application);
    const one = oneQuestion();
    // With one question, the answer's own feedback says whether it is right and
    // why. The box below then only marks the lesson done.
    $('lend-feedback').hidden = one && !result.passed;
    $('lend-feedback').className = 'learn-feedback ' + (result.passed ? 'learn-pass' : 'learn-retry');
    $('lend-feedback-title').textContent = !result.passed ? 'Review your answers.'
      : one ? 'Lesson ' + (course.lessons.indexOf(lesson) + 1) + ' done.' : 'Both answers are correct.';
    const application = draft.application ? (lesson.applicationFeedbackByChoice?.[draft.application] || lesson.applicationFeedback) : 'Choose an answer. ' + lesson.hint;
    const entries = [{ container: 'lend-application-choices', selected: draft.application, correct: result.application, explanation: application }];
    if (!one) entries.unshift({ container: 'lend-reason-choices', selected: draft.reason, correct: result.reasoning,
      explanation: draft.reason ? lesson.reasonFeedback[draft.reason] : 'Choose an explanation. ' + lesson.hint });
    renderUnderstandingFeedback('lend', entries);
    // Figures that hold the answer follow the feedback on any checked answer.
    if (lesson.answerEvidence && draft.application) renderQuestionEvidence($('lend-answer-evidence'), lesson.answerEvidence(example));
    if (chapter === 'lst' && draft.application) {
      $('lst-lesson-followup').hidden = false;
      lessonScene.allowMarket();
    }
    $('lend-feedback-copy').textContent = result.passed ? lesson.accomplishment : 'Read the feedback beside each question, then try again. You can change either answer.';
    $('lend-continue').hidden = !result.passed;
    if (result.passed && !progress.completed.includes(lesson.id)) progress.completed.push(lesson.id);
    // One question: stay with it and its feedback. The done box follows below.
    if (save) { persist(); focusLearningFeedback('lend', one); }
    else navigation();
  }
  function focusLesson() {
    $('lend-title').focus({ preventScroll: true });
    $('lend-title').scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  function activate(id, scroll = false, name = 'essentials') {
    if (!courses[name]) return;
    if (chapter !== name) {
      chapter = name; course = courses[name]; progress = course.progress;
      buildNavigation();
    }
    lesson = course.lessons.find(item => item.id === id);
    if (!lesson) return;
    saveLearningLocation('lending.html' + course.route + id);
    draft = progress.drafts[id] || fresh();
    if (course.revisions[id]) draft.questionRevisions = { ...course.revisions[id] };
    example = course.example(id);
    for (const [key, choices] of [['prediction', lesson.predictions], ['reason', lesson.reasons || []], ['application', lesson.applications]]) {
      if (!choices.some(([value]) => value === draft[key])) draft[key] = '';
    }
    const one = oneQuestion();
    const index = course.lessons.indexOf(lesson);
    document.title = lesson.short + ' · Lending lessons · Teren';
    $('lend-number').textContent = 'LESSON ' + (index + 1) + ' OF ' + course.lessons.length;
    const discount = chapter === 'lst';
    if (discount) renderLSTMarketFollowup($('lst-lesson-followup'), example.stages.market, example.liquidations);
    else $('lst-lesson-followup').replaceChildren();
    $('lend-meta-label').textContent = discount ? 'Optional advanced lesson' : (name === 'loops' ? 'Three' : 'Four') + ' steps · Open any lesson';
    $('lend-own-question').href = course.experiment;
    $('lend-title').textContent = lesson.title;
    $('lend-adds').textContent = lesson.adds;
    for (const key of ['intro', 'question', 'takeaway', 'explanation', 'pitfall']) $('lend-' + key).textContent = lesson[key];
    $('lend-reasoning').textContent = lesson.reasoning || '';
    $('lend-reason-field').hidden = one;
    $('lend-check-title').textContent = one ? 'Apply the idea' : 'Explain the result and apply the idea';
    $('lend-check').textContent = one ? 'Check answer →' : 'Check answers →';
    renderLessonSetup($('lend-setup'), discount ? lesson.setup : lendingLessonSetup(lesson.id, example));
    const showFlow = visualLesson();
    const conditions = chapter === 'essentials' && lesson.id === 'conditions';
    const responses = chapter === 'essentials' && lesson.id === 'respond';
    const stress = stressLesson();
    $('lend-flow-title').textContent = discount ? 'One loan, two prices' : stress ? 'Same start, different exposure'
      : conditions ? 'Watch the health factor' : responses ? 'Where does the extra money go?' : 'Follow the money';
    $('lend-flow-instruction').textContent = stress ? 'Compare holding with looping. Change one condition at a time.'
      : conditions ? 'Change one condition and compare what backs the debt.'
      : responses ? 'Compare two choices using the same extra budget.' : 'Take one action, then look at what changed.';
    $('lend-flow-instruction').hidden = discount;
    $('lend-adds').hidden = showFlow;
    $('lend-visual').hidden = !showFlow;
    $('lend-money-flow').hidden = !showFlow;
    if (showFlow) $('lend-money-flow').before($('lend-setup'));
    else $('lend-predict-title').after($('lend-setup'));
    $('lend-predict-card').hidden = showFlow;
    $('lend-explanation').hidden = showFlow && !foundationLesson() && !stress;
    $('lend-observe-label').textContent = showFlow ? 'CONNECT THE IDEA' : '02 · OBSERVE';
    $('lend-observe-title').textContent = showFlow ? questionOutcome() : 'Read the result';
    $('lend-check-label').textContent = showFlow ? 'CHECK YOUR UNDERSTANDING' : '03 · CHECK YOUR UNDERSTANDING';
    $('lend-observe-title').after(predictionFeedbackElement);
    lessonScene = null; loopScene = null;
    if (foundationLesson() || stress || discount) {
      const prediction = createPredictionPrompt(predictionField, { selected: draft.prediction, feedback: predictionFeedbackElement, onShow: () => showResult(true) });
      if (discount) lessonScene = createLSTDiscountScene(example.stages, prediction, (href, label) => {
        $('lend-explore').href = href;
        $('lend-explore').textContent = 'Explore this setup in Experiment ↗';
        $('lend-explore-note').textContent = 'Opens “' + label + '” in Hold & stress with the balances, prices and lender rule shown above.';
      });
      else if (stress) lessonScene = createLoopStressScene(example.input, prediction);
      else if (conditions) lessonScene = createLoanConditionScene(example.input, prediction);
      else if (responses) lessonScene = createLoanResponseScene(example.input, prediction);
      else lessonScene = createLendingScene(example.result, lesson.id, prediction);
      $('lend-money-flow').replaceChildren(lessonScene.element);
      $('lend-money-flow').removeAttribute('data-flow');
      $('lend-visual').append(revealButton);
    } else if (showFlow) {
      loopScene = renderLoopMoneyFlow($('lend-money-flow'), example.result, lesson.id, createPredictionPrompt(predictionField, { selected: draft.prediction, feedback: predictionFeedbackElement, onShow: () => showResult(true) }));
      $('lend-visual').append(revealButton);
    } else {
      $('lend-predict-card').insertBefore(predictionField, $('lend-predict-note'));
      $('lend-predict-card').insertBefore(revealButton, $('lend-predict-note'));
    }
    $('lend-application-context').textContent = lesson.applicationContext;
    $('lend-application-label').textContent = lesson.applicationLabel || 'Another situation';
    $('lend-reason-context').textContent = lesson.reasonContext || '';
    $('lend-reason-context').hidden = !lesson.reasonContext;
    renderQuestionEvidence($('lend-application-evidence'), typeof lesson.applicationEvidence === 'function' ? lesson.applicationEvidence(example) : lesson.applicationEvidence);
    $('lend-application-question').textContent = lesson.applicationQuestion;
    $('lend-hint-text').textContent = lesson.hint;
    $('lend-hint').open = false; $('lend-deeper').open = false;
    $('lend-deeper-copy').replaceChildren(...lesson.deeper.map(copy => {
      const paragraph = document.createElement('p'); paragraph.textContent = copy; return paragraph;
    }));
    learningSources($('lend-sources'), lesson.sources);
    if (!discount) {
      $('lend-explore').href = 'lending.html?from=lesson' + course.hash(example.input);
      $('lend-explore').textContent = 'Explore the question setup in Experiment ↗';
      $('lend-explore-note').textContent = 'Opens the question’s starting balances and conditions in a separate tab. All rates and collateral rules are teaching assumptions.';
    }
    const next = course.lessons[index + 1];
    $('lend-next').href = next ? course.route + next.id : chapter === 'essentials' ? '#loop-lesson=build' : course.experiment;
    $('lend-next').textContent = next ? 'Next: ' + next.short + ' →' : chapter === 'essentials' ? 'Next: Borrowing loops →' : discount ? 'Try your own wstETH loop →' : 'Try your own loop →';
    // Answers on a less-to-more scale are listed in that order. Others are shuffled.
    const listed = { prediction: lesson.listedPredictions, application: lesson.listedApplications };
    for (const [key, values] of [['prediction', lesson.predictions], ['reason', lesson.reasons || []], ['application', lesson.applications]]) {
      learningChoices($('lend-' + key + '-choices'), {
        name: 'lend-' + key, values, selected: draft[key], seed: draft.seed, group: id + key, shuffle: !listed[key],
        onChange(value) {
          draft[key] = value;
          if (key === 'prediction') {
            if (draft.revealed) updatePredictionFeedback();
          } else clearFeedback();
          persist();
        },
      });
    }
    $('lend-observe').hidden = true; $('lend-assessment').hidden = true; clearFeedback();
    $('lend-reveal').disabled = false; $('lend-reveal').textContent = revealLabel();
    if (draft.revealed) {
      lessonScene?.showQuestion();
      loopScene?.showQuestion();
      reveal();
      if (course.check(id, draft.reason, draft.application).passed) check(false);
    }
    persist();
    if (scroll) focusLesson();
  }
  function buildNavigation() {
    $('lend-lesson-list').replaceChildren();
    course.lessons.forEach((item, index) => {
    const row = document.createElement('li'), link = document.createElement('a');
    link.href = course.route + item.id; link.dataset.lendingLesson = item.id;
    const number = document.createElement('span'); number.className = 'learn-step-number'; number.textContent = '0' + (index + 1);
    const copy = document.createElement('span'); copy.className = 'learn-step-copy';
    const title = document.createElement('strong'); title.textContent = item.short;
    const state = document.createElement('span'); state.className = 'learn-step-state';
    copy.append(title, ' ', state); link.append(number, ' ', copy); row.append(link); $('lend-lesson-list').append(row);
    link.addEventListener('click', () => { if (matchMedia('(max-width: 750px)').matches) $('lend-course').open = false; });
    });
  }
  buildNavigation();
  function showResult(sceneFirst = false) {
    if (sceneFirst || chapter === 'lst' && !draft.revealed) {
      lessonScene?.showQuestion();
      loopScene?.showQuestion();
    }
    reveal();
    if (sceneFirst && visualLesson()) { focusSceneOutcome($('lend-money-flow')); return; }
    const title = $('lend-observe-title');
    title.tabIndex = -1; title.focus({ preventScroll: true });
    title.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  $('lend-reveal').addEventListener('click', () => showResult());
  $('lend-form').addEventListener('submit', event => { event.preventDefault(); if (draft?.revealed) check(); });
  $('lend-retry').addEventListener('click', () => { progress.drafts[lesson.id] = fresh(); activate(lesson.id, true, chapter); });
  $('lend-topics').addEventListener('click', () => {
    $('lend-course').open = true; $('lend-course').querySelector('summary').focus({ preventScroll: true });
    $('lend-course').scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  if (matchMedia('(max-width: 750px)').matches) $('lend-course').open = false;
  navigation();
  return {
    activate,
    focusLesson,
    resumeIn: name => courses[name].progress.currentLesson,
    resume: () => {
      const name = readLendingChapter();
      return { chapter: name, id: courses[name].progress.currentLesson };
    },
  };
}
