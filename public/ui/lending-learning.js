import { saveLearningLocation } from '../data/learning-location.js';
import { renderLessonSetup, lendingLessonSetup } from '../lib/lesson-setup.js';
import { renderQuestionEvidence } from '../lib/lesson-question-evidence.js';
import { LENDING_LESSONS } from '../learning/lending-essentials.js';
import { LOOP_LESSONS } from '../learning/borrowing-loops.js';
import { LST_DISCOUNT_LESSON, lstDiscountCase, checkLSTDiscountUnderstanding } from '../learning/lst-discount-lesson.js';
import { readLSTLessonProgress, saveLSTLessonProgress, LST_LEARNING_KEY } from '../data/lst-lesson-progress.js';
import { noteStored, seenText, takeStored } from '../data/lesson-progress-merge.js';
import { lendingCase, checkLendingUnderstanding } from '../models/lending-lessons.js';
import { loopCase, checkLoopUnderstanding } from '../models/loop-lessons.js';
import { readLendingProgress, saveLendingProgress, LENDING_QUESTION_REVISIONS, LOAN_LEARNING_KEY } from '../data/lending-state.js';
import { readLoopProgress, saveLoopProgress, saveLendingChapter, LOOP_QUESTION_REVISIONS, LOOP_LEARNING_KEY } from '../data/loop-state.js';
import { loanHash, lessonLabPath } from '../lib/lending-links.js';
import { loopHash } from '../lib/loop-links.js';
import { lessonAddress, pageLesson } from '../lib/lesson-pages.js';
import { stayOnLesson, keepLessonCurrent } from '../lib/lesson-visit.js';
import { fmt, usd } from '../lib/format.js';
import { renderLoopMoneyFlow } from '../lib/loop-money-flow.js';
import { createLendingScene } from '../lib/lending-lesson-scenes.js';
import { createLoanConditionScene } from '../lib/loan-condition-scene.js';
import { createLoanResponseScene } from '../lib/loan-response-scene.js';
import { createLoopStressScene } from '../lib/loop-stress-scene.js';
import { createLSTDiscountScene, renderLSTLiquidationPanel } from '../lib/lst-discount-scene.js';
import { focusSceneOutcome, createPredictionPrompt, markPredictionRevealed } from '../lib/lesson-scene.js';
import { newChoiceSeed } from '../lib/learning-choices.js';
import { initLessonStart, showSaving } from '../lib/lesson-start.js';
import { learningChoices, learningSources, focusLearningFeedback, focusInitialLesson, showLessonTitle, showMenuEntry, renderPredictionFeedback, renderUnderstandingFeedback, clearUnderstandingFeedback } from '../lib/learning-elements.js';

export function initLendingLearning() {
  const $ = id => document.getElementById(id);
  const predictionFeedbackElement = $('lend-prediction-feedback');
  const predictionField = $('lend-prediction-field'), revealButton = $('lend-reveal');
  const courses = {
    essentials: { lessons: LENDING_LESSONS, example: lendingCase, check: checkLendingUnderstanding,
      hash: loanHash, save: saveLendingProgress, progress: readLendingProgress().progress,
      key: LOAN_LEARNING_KEY, read: () => readLendingProgress().progress,
      route: 'lending.html#lesson=', name: 'Essentials', experiment: 'lending.html#experiment',
      title: 'Lending essentials', subtitle: 'Supply, borrow, change conditions and compare responses.', revisions: LENDING_QUESTION_REVISIONS },
    loops: { lessons: LOOP_LESSONS, example: loopCase, check: checkLoopUnderstanding,
      hash: loopHash, save: saveLoopProgress, progress: readLoopProgress().progress,
      key: LOOP_LEARNING_KEY, read: () => readLoopProgress().progress,
      route: 'lending.html#loop-lesson=', name: 'Borrowing loops', experiment: 'lending.html#loops',
      title: 'Borrowing loops', subtitle: 'Build a loop, change conditions, then explore unwinding.', revisions: LOOP_QUESTION_REVISIONS },
    lst: { lessons: [LST_DISCOUNT_LESSON], example: lstDiscountCase, check: checkLSTDiscountUnderstanding,
      save: saveLSTLessonProgress, progress: readLSTLessonProgress().progress,
      key: LST_LEARNING_KEY, read: () => readLSTLessonProgress().progress,
      route: 'lending.html#lst-lesson=', name: 'wstETH discounts', experiment: 'lending.html#lst-loops',
      title: 'wstETH discounts', subtitle: 'Follow a wstETH market discount through a WETH loan.', revisions: {} },
  };
  for (const each of Object.values(courses)) noteStored(each.progress, each.key);
  const chapter = Object.keys(courses).find(name => pageLesson(courses[name].route)), course = courses[chapter], progress = course.progress;
  let lesson, draft, example, lessonScene, loopScene;
  const foundationLesson = () => chapter === 'essentials' && ['supply', 'borrow', 'conditions', 'respond'].includes(lesson?.id);
  const stressLesson = () => chapter === 'loops' && lesson?.id === 'stress';
  // Every lending lesson has a figure, with one prediction before it and one question after it.
  const fresh = () => ({ prediction: '', application: '', revealed: false, seed: newChoiceSeed() });
  // The card's heading. A lesson whose card holds only its caution has none: the outcome under the figure has said it.
  function questionOutcome() {
    if (!lesson.takeaway && !lesson.explanation) return '';
    const input = example.input;
    if (chapter === 'lst') return 'After the ' + input.discount + '% market discount';
    if (lesson.id === 'supply') return 'After one year with collateral off';
    if (lesson.id === 'borrow') return 'After borrowing ' + fmt(input.borrow, 0) + ' USDC';
    if (lesson.id === 'respond') return 'With ' + usd(input.budget) + ' per choice';
    return 'After borrowing, buying and supplying the ETH';
  }
  function updatePredictionFeedback() {
    // The lesson states its result in full. A note, where there is one, says
    // what a different prediction would need to be true.
    renderPredictionFeedback(predictionFeedbackElement, lesson.predictions, draft.prediction, example.prediction,
      lesson.finding, lesson.predictionNotes?.[draft.prediction]);
    markPredictionRevealed(predictionField);
  }
  function navigation() {
    for (const id of ['progress', 'done']) $('lend-' + id).textContent = progress.completed.length + ' of ' + course.lessons.length + ' done';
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
    const saved = course.save(progress, lesson.id);
    noteStored(progress, course.key);
    showSaving($('lend-storage'), saved);
    navigation();
  }
  function clearFeedback() {
    clearUnderstandingFeedback('lend');
    renderQuestionEvidence($('lend-answer-evidence'));
    $('lend-feedback').hidden = true;
    $('lend-continue').hidden = true;
    $('lst-lesson-followup').hidden = true;
  }
  // Under the figure. On a fresh lesson it shows what happens, as the prediction's own
  // button does; once that has shown it leads on to the card.
  function labelReveal() { revealButton.textContent = draft.revealed ? 'Continue ↓' : 'See what happens ↑'; }
  function reveal() {
    draft.revealed = true;
    labelReveal();
    updatePredictionFeedback();
    $('lend-observe').hidden = false;
    $('lend-assessment').hidden = false;
    persist();
  }
  function check(save = true) {
    const result = course.check(lesson.id, draft.application);
    // The answer's own feedback says whether it is right and why. The box below
    // only marks the lesson done.
    $('lend-feedback').hidden = !result.passed;
    $('lend-feedback-title').textContent = 'Lesson ' + (course.lessons.indexOf(lesson) + 1) + ' done.';
    const application = draft.application ? (lesson.applicationFeedbackByChoice?.[draft.application] || lesson.applicationFeedback) : 'Choose an answer. ' + lesson.hint;
    renderUnderstandingFeedback('lend', [{ container: 'lend-application-choices', selected: draft.application, correct: result.passed, explanation: application }]);
    // Figures that hold the answer follow the feedback on any checked answer.
    if (lesson.answerEvidence && draft.application) renderQuestionEvidence($('lend-answer-evidence'), lesson.answerEvidence(example));
    if (chapter === 'lst' && draft.application) {
      $('lst-lesson-followup').hidden = false;
      lessonScene.allowMarket();
    }
    $('lend-feedback-copy').textContent = lesson.accomplishment;
    $('lend-continue').hidden = !result.passed;
    if (result.passed && !progress.completed.includes(lesson.id)) progress.completed.push(lesson.id);
    // Stay with the answer and its feedback. The done box follows below.
    if (save) { persist(); focusLearningFeedback('lend', true); }
    else navigation();
  }
  function focusLesson() { showLessonTitle($('lend-title')); }
  function activate(scroll = false) {
    const id = pageLesson(course.route);
    lesson = course.lessons.find(item => item.id === id);
    saveLearningLocation(course.route + id);
    // Another tab may have worked on this lesson since this one last read: open what is stored.
    takeStored(progress, course.key, course.read);
    draft = progress.drafts[id] || fresh();
    if (course.revisions[id]) draft.questionRevisions = { ...course.revisions[id] };
    example = course.example(id);
    for (const [key, choices] of [['prediction', lesson.predictions], ['application', lesson.applications]]) {
      if (!choices.some(([value]) => value === draft[key])) draft[key] = '';
    }
    const index = course.lessons.indexOf(lesson);
    document.title = lesson.short + ' · Lending lessons · Teren';
    for (const id of ['number', 'current-lesson']) $('lend-' + id).textContent = 'LESSON ' + (index + 1) + ' OF ' + course.lessons.length;
    const discount = chapter === 'lst';
    if (discount) renderLSTLiquidationPanel($('lst-lesson-followup'), lesson.liquidation, example.liquidations.withBonus);
    else $('lst-lesson-followup').replaceChildren();
    $('lend-meta-label').textContent = discount ? 'Optional advanced lesson' : (chapter === 'loops' ? 'Three' : 'Four') + ' lessons · Open any lesson';
    $('lend-kind').textContent = (discount ? 'Optional advanced lesson · ' : '') + 'Hypothetical example';
    $('lend-own-question').href = course.experiment;
    $('lend-title').textContent = lesson.title;
    for (const key of ['intro', 'question', 'pitfall']) $('lend-' + key).textContent = lesson[key];
    // The card keeps a line only where the page has not said it yet, so a lesson may have neither of these.
    for (const key of ['takeaway', 'explanation']) { $('lend-' + key).textContent = lesson[key] ?? ''; $('lend-' + key).hidden = !lesson[key]; }
    renderLessonSetup($('lend-setup'), discount ? lesson.setup : lendingLessonSetup(lesson.id, example));
    const conditions = chapter === 'essentials' && lesson.id === 'conditions';
    const responses = chapter === 'essentials' && lesson.id === 'respond';
    const stress = stressLesson();
    $('lend-flow-title').textContent = discount ? 'One loan, two prices' : stress ? 'Same start, different exposure'
      : conditions ? 'Watch the health factor' : responses ? 'Where does the extra money go?' : 'Follow the money';
    $('lend-flow-instruction').textContent = stress ? 'Compare holding with looping. Change one condition at a time.'
      : conditions ? 'Change one condition and compare what backs the debt.'
      : responses ? 'Compare two choices using the same extra budget.' : 'Take one action, then look at what changed.';
    $('lend-flow-instruction').hidden = discount;
    const outcome = questionOutcome();
    $('lend-observe-title').textContent = outcome; $('lend-observe-title').hidden = !outcome;
    $('lend-observe').setAttribute('aria-labelledby', outcome ? 'lend-observe-title' : 'lend-pitfall-title');
    $('lend-observe-title').after(predictionFeedbackElement);
    lessonScene = null; loopScene = null;
    if (foundationLesson() || stress || discount) {
      const prediction = createPredictionPrompt(predictionField, { selected: draft.prediction, feedback: predictionFeedbackElement, onShow: () => showResult(true) });
      if (discount) lessonScene = createLSTDiscountScene(example.stages, prediction, (href, label) => {
        $('lend-explore').href = href;
        $('lend-explore').textContent = 'Open this setup in the lab ↗';
        $('lend-explore-note').textContent = 'Opens “' + label + '” in Hold & stress with the balances, prices and lender rule shown above.';
      });
      else if (stress) lessonScene = createLoopStressScene(example.input, prediction);
      else if (conditions) lessonScene = createLoanConditionScene(example.input, prediction);
      else if (responses) lessonScene = createLoanResponseScene(example.input, prediction);
      else lessonScene = createLendingScene(example.result, lesson.id, prediction);
      $('lend-money-flow').replaceChildren(lessonScene.element);
      $('lend-money-flow').removeAttribute('data-flow');
      $('lend-visual').append(revealButton);
    } else {
      loopScene = renderLoopMoneyFlow($('lend-money-flow'), example.result, lesson.id, createPredictionPrompt(predictionField, { selected: draft.prediction, feedback: predictionFeedbackElement, onShow: () => showResult(true) }));
      $('lend-visual').append(revealButton);
    }
    $('lend-application-context').textContent = lesson.applicationContext;
    $('lend-application-label').textContent = lesson.applicationLabel || 'Another situation';
    renderQuestionEvidence($('lend-application-evidence'), typeof lesson.applicationEvidence === 'function' ? lesson.applicationEvidence(example) : lesson.applicationEvidence);
    $('lend-application-question').textContent = lesson.applicationQuestion;
    $('lend-hint-text').textContent = lesson.hint;
    $('lend-hint').open = false; $('lend-deeper').open = false;
    $('lend-deeper-copy').replaceChildren(...lesson.deeper.map(copy => {
      const paragraph = document.createElement('p'); paragraph.textContent = copy; return paragraph;
    }));
    learningSources($('lend-sources'), lesson.sources);
    if (!discount) {
      // The lesson's own setup, whatever the reader has moved in the figure. It lands on the part of the lab that shows it.
      $('lend-explore').href = lessonLabPath(lesson.lab) + course.hash(example.input);
      $('lend-explore').textContent = 'Open the lesson setup in the lab ↗';
      $('lend-explore-note').textContent = 'Opens the lesson’s starting balances and conditions in a separate tab.';
    }
    const next = course.lessons[index + 1];
    $('lend-next').href = next ? lessonAddress(course.route + next.id) : chapter === 'essentials' ? lessonAddress('lending.html#loop-lesson=build') : course.experiment;
    $('lend-next').textContent = next ? 'Next: ' + next.short + ' →' : chapter === 'essentials' ? 'Next: Borrowing loops →' : discount ? 'Try your own wstETH loop →' : 'Try your own loop →';
    // Answers on a less-to-more scale are listed in that order. Others are shuffled.
    const listed = { prediction: lesson.listedPredictions, application: lesson.listedApplications };
    for (const [key, values] of [['prediction', lesson.predictions], ['application', lesson.applications]]) {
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
    labelReveal();
    if (draft.revealed) {
      lessonScene?.showQuestion();
      loopScene?.showQuestion();
      reveal();
      if (course.check(id, draft.application).passed) check(false);
    }
    persist();
    showMenuEntry(document.querySelector('[data-lending-lesson="' + id + '"]'));
    if (scroll) focusLesson();
  }
  function buildNavigation() {
    $('lend-lesson-list').replaceChildren();
    course.lessons.forEach((item, index) => {
    const row = document.createElement('li'), link = document.createElement('a');
    link.href = lessonAddress(course.route + item.id); link.dataset.lendingLesson = item.id;
    const number = document.createElement('span'); number.className = 'learn-step-number'; number.textContent = '0' + (index + 1);
    const copy = document.createElement('span'); copy.className = 'learn-step-copy';
    const title = document.createElement('strong'); title.textContent = item.short;
    const state = document.createElement('span'); state.className = 'learn-step-state';
    copy.append(title, ' ', state); link.append(number, ' ', copy); row.append(link); $('lend-lesson-list').append(row);
    });
  }
  buildNavigation();
  function showResult(sceneFirst = false) {
    if (sceneFirst) {
      lessonScene?.showQuestion();
      loopScene?.showQuestion();
    }
    reveal();
    if (sceneFirst) { focusSceneOutcome($('lend-money-flow')); return; }
    const title = $('lend-observe-title').hidden ? $('lend-pitfall').parentElement : $('lend-observe-title');
    title.tabIndex = -1; title.focus({ preventScroll: true });
    title.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  $('lend-reveal').addEventListener('click', () => showResult(!draft.revealed));
  $('lend-form').addEventListener('submit', event => { event.preventDefault(); if (draft?.revealed) check(); });
  $('lend-retry').addEventListener('click', () => { draft = fresh(); persist(); activate(true); });
  initLessonStart($('lend-course'));
  $('lending-page-title').textContent = course.title; $('lending-page-subtitle').textContent = course.subtitle;
  activate();
  keepLessonCurrent(course.key, lesson.id, () => {
    takeStored(progress, course.key, course.read);
    saveLearningLocation(course.route + lesson.id); persist();
  }, () => seenText(progress));
  stayOnLesson(focusLesson);
  focusInitialLesson('lend-title');
  return { chapter };
}
