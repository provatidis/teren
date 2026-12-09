import { saveLearningLocation } from '../data/learning-location.js';
import { renderLessonSetup } from '../lib/lesson-setup.js';
import { renderQuestionEvidence } from '../lib/lesson-question-evidence.js';
import { focusSceneOutcome, createPredictionPrompt, markPredictionRevealed, sceneNode } from '../lib/lesson-scene.js';
import { createRecordChartScene, createRecordRangeScene } from '../lib/recorded-lesson-scene.js';
import { APPLIED_CHAPTER, APPLIED_SUBTITLE, APPLIED_LESSONS, appliedLesson } from '../learning/applied-liquidity.js';
import { APPLIED_IDS, appliedLessonFromHash, checkAppliedUnderstanding } from '../lib/applied-lessons.js';
import { readAppliedProgress, saveAppliedProgress, freshAppliedDraft } from '../data/applied-progress.js';
import { createAppliedRecordLoader } from '../data/applied-records.js';
import { periodPointView } from '../lib/period-presentation.js';
import { newChoiceSeed, validChoiceSeed } from '../lib/learning-choices.js';
import { learningChoices, learningSources, learningChapter, focusLearningFeedback, focusInitialLesson,
  renderPredictionFeedback, renderUnderstandingFeedback, clearUnderstandingFeedback } from '../lib/learning-elements.js';
import { formatUnits } from '../models/units.js';

export function initAppliedLearning() {
  const $ = id => document.getElementById(id), { progress } = readAppliedProgress(), loadRecord = createAppliedRecordLoader();
  const field = $('applied-prediction-field'), feedback = $('applied-prediction-feedback'), show = $('applied-reveal');
  const total = APPLIED_LESSONS.length;
  let item, lesson, period, draft, scene, revision = 0;

  function focus(id) { $(id).focus({ preventScroll: true }); $(id).scrollIntoView({ block: 'start', behavior: 'instant' }); }
  function navigation() {
    $('applied-progress-count').textContent = progress.completed.length + ' of ' + total + ' done';
    if (appliedLessonFromHash(location.hash)) learningChapter('Real positions', progress.completed.length, total);
    for (const link of document.querySelectorAll('[data-applied-id]')) {
      const id = link.dataset.appliedId, active = id === appliedLessonFromHash(location.hash), complete = progress.completed.includes(id);
      link.setAttribute('aria-current', active ? 'step' : 'false'); link.classList.toggle('learn-step-done', complete);
      link.querySelector('.learn-step-state').textContent = complete ? 'Done' : active ? 'Now exploring' : 'Open lesson';
    }
  }
  function persist() {
    progress.drafts[item.id] = draft;
    const available = saveAppliedProgress(progress);
    $('learn-storage').textContent = available ? 'Progress saved in this browser.' : 'Saving is unavailable. You can keep learning in this tab.';
    $('learn-resume').textContent = (draft.prediction || draft.revealed ? 'Continue: ' : 'Start: ') + item.short + ' ↓'; navigation();
  }
  function clearFeedback() {
    clearUnderstandingFeedback('applied');
    renderQuestionEvidence($('applied-answer-evidence'));
    $('applied-feedback').hidden = true; $('applied-continue').hidden = true; $('applied-reflection').hidden = true;
  }
  // The exact amounts behind the rounded ones, for the check on show.
  function evidence(index) {
    const view = periodPointView(period, index), snapshot = view.point.snapshot;
    const tokens = (zero, one) => formatUnits(zero, 6) + ' USDC + ' + formatUnits(one, 18) + ' WETH';
    const utc = new Date(snapshot.block.timestamp * 1000).toISOString().replace('T', ' ').replace('.000Z', ' UTC');
    $('applied-accounting').textContent = 'At check ' + (index + 1) + ' the claim holds ' + tokens(view.principal.amount0, view.principal.amount1) + '. Holding: '
      + tokens(view.holding.amount0, view.holding.amount1) + '. Fees since the first check: ' + tokens(view.earned0, view.earned1) + '.';
    $('applied-evidence').replaceChildren(...[
      ['Position', '#' + snapshot.tokenId + ' · Ethereum WETH/USDC · Uniswap v3 ' + snapshot.position.fee / 10000 + '%'],
      ['Check ' + (index + 1), utc + ' · block ' + snapshot.block.number], ['Block hash', snapshot.block.hash],
      ['Fees since the first check, in base units', view.earned0 + ' USDC; ' + view.earned1 + ' WETH'],
      ['Time inside the range', view.secondsInRange + ' of ' + view.durationSeconds + ' seconds'],
      ['Independent fee check', 'Read-only collect difference; at most one base unit of rounding per token'],
    ].flatMap(([name, value]) => [sceneNode('dt', name), sceneNode('dd', value)]));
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
    scene.reveal(draft.checkpoint ?? lesson.figure.start);
    showPrediction();
    $('applied-observe').hidden = false; $('applied-assessment').hidden = false;
  }
  // What follows any checked answer: the later checks where the question asked
  // about them, then the links to the lab and to the record.
  function showAnswerEvidence() {
    const { title, figure, closing, links } = lesson.answer;
    let whole;
    if (figure) {
      scene.open();
      whole = createRecordChartScene({ ...figure, prefix: 'applied-answer', period });
      whole.reveal();
    }
    renderQuestionEvidence($('applied-answer-evidence'), { title, figure: whole?.element, closing, explore: links });
  }
  // One question follows the figure. Its own feedback says whether the answer
  // is right and why; the box below only marks the lesson done.
  function check(save = true) {
    const { passed } = checkAppliedUnderstanding(lesson, draft.application);
    renderUnderstandingFeedback('applied', [{
      container: 'applied-applications', selected: draft.application, correct: passed,
      explanation: draft.application ? lesson.application.feedback[draft.application] : 'Choose an answer, or open the hint below.',
    }]);
    if (draft.application) showAnswerEvidence();
    const index = APPLIED_IDS.indexOf(lesson.id), next = APPLIED_LESSONS[index + 1];
    $('applied-feedback').hidden = !passed;
    $('applied-feedback-title').textContent = 'Lesson ' + (index + 1) + ' done.';
    $('applied-feedback-copy').textContent = lesson.accomplishment;
    $('applied-continue').hidden = !passed;
    $('applied-next').href = next ? '#applied=' + next.id : 'liquidity.html#range-lab';
    $('applied-next').textContent = next ? 'Next: ' + next.short + ' →' : 'Try your own range →';
    $('applied-reflection').hidden = !(passed && !next);
    if (passed && !progress.completed.includes(lesson.id)) progress.completed.push(lesson.id);
    if (save) { persist(); focusLearningFeedback('applied', true); } else navigation();
  }
  function showOutcome() {
    reveal(); persist();
    focusSceneOutcome($('applied-scene'));
  }
  function render() {
    for (const key of ['prediction', 'application']) if (!lesson[key].choices.some(([value]) => value === draft[key])) draft[key] = '';
    $('applied-intro').textContent = lesson.intro; $('applied-scene-title').textContent = lesson.sceneTitle;
    renderLessonSetup($('applied-setup'), lesson.setup); $('applied-source').textContent = lesson.source;
    $('applied-application-label').textContent = lesson.applicationLabel;
    $('applied-application-context').textContent = lesson.applicationContext;
    $('applied-hint-text').textContent = lesson.hint;
    $('applied-deeper-copy').replaceChildren(...lesson.deeper.map(text => sceneNode('p', text)));
    learningSources($('applied-sources'), lesson.sources);

    // Answers on a scale are listed as written. Others are shuffled.
    for (const [key, container] of [['prediction', 'applied-predictions'], ['application', 'applied-applications']]) {
      const question = lesson[key];
      $('applied-' + key + '-question').textContent = question.question;
      learningChoices($(container), {
        name: 'applied-' + key, values: question.choices, selected: draft[key], seed: draft.choiceSeed, group: lesson.id + key, shuffle: !question.listed,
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
    const { kind, ...figure } = lesson.figure;
    scene = kind === 'chart'
      ? createRecordChartScene({ ...figure, prefix: 'applied', period, onShow(index) { draft.checkpoint = index; evidence(index); if (draft.revealed) persist(); } }, prompt)
      : createRecordRangeScene({ ...figure, prefix: 'applied', period }, prompt);
    $('applied-scene').replaceChildren(scene.element);
    evidence(0);
    $('applied-activity').hidden = false;
    if (draft.revealed) {
      reveal();
      if (checkAppliedUnderstanding(lesson, draft.application).passed) check(false);
    }
    persist();
    // The record arrives after the page has settled. A lesson opened at its heading stays at its heading.
    if (document.activeElement === $('applied-title')) $('applied-title').scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  async function activate(scroll = false) {
    const token = ++revision, id = appliedLessonFromHash(location.hash);
    $('learn-applied').hidden = !id; navigation(); if (!id) return;
    // An address from before lesson 2 changed its subject.
    if (location.hash !== '#applied=' + id) history.replaceState(null, '', '#applied=' + id);
    saveLearningLocation('learn.html#applied=' + id);
    item = APPLIED_LESSONS.find(entry => entry.id === id); lesson = null; period = null;
    draft = progress.drafts[id] || freshAppliedDraft(id);
    if (!validChoiceSeed(draft.choiceSeed)) draft.choiceSeed = newChoiceSeed();
    $('learn-page-title').textContent = APPLIED_CHAPTER; $('learn-page-subtitle').textContent = APPLIED_SUBTITLE;
    document.title = item.short + ' · Liquidity lessons · Teren'; $('learn-route-note').hidden = true;
    $('applied-number').textContent = 'LESSON ' + (APPLIED_IDS.indexOf(id) + 1) + ' OF ' + total;
    $('applied-title').textContent = item.title; $('applied-intro').textContent = '';
    $('applied-hint').open = false; $('applied-deeper').open = false;
    $('applied-activity').hidden = true; $('applied-observe').hidden = true; $('applied-assessment').hidden = true; clearFeedback();
    $('applied-load-status').textContent = 'Opening the recorded case.'; $('applied-retry').hidden = true;
    $('learn-applied').setAttribute('aria-busy', 'true'); persist();
    if (!matchMedia('(max-width: 750px)').matches) {
      const sidebar = document.querySelector('.learn-sidebar'), selected = document.querySelector('[data-applied-id="' + id + '"]');
      const bounds = selected.getBoundingClientRect(), visible = sidebar.getBoundingClientRect();
      if (bounds.bottom > visible.bottom) sidebar.scrollTop += bounds.bottom - visible.bottom + 24;
      else if (bounds.top < visible.top) sidebar.scrollTop += bounds.top - visible.top - 24;
    }
    if (scroll) focus('applied-title');
    try {
      const record = await loadRecord(item.caseId);
      if (token !== revision) return;
      period = record; lesson = appliedLesson(id, period);
      $('applied-load-status').textContent = '';
      render();
    } catch (error) {
      if (token !== revision) return;
      $('applied-load-status').textContent = error.message; $('applied-retry').hidden = false;
    } finally { if (token === revision) $('learn-applied').setAttribute('aria-busy', 'false'); }
  }
  APPLIED_LESSONS.forEach((entry, index) => {
    const li = document.createElement('li'), link = document.createElement('a'); link.href = '#applied=' + entry.id; link.dataset.appliedId = entry.id;
    const copy = sceneNode('span', undefined, 'learn-step-copy');
    copy.append(sceneNode('strong', entry.short), ' ', sceneNode('span', undefined, 'learn-step-state'));
    link.append(sceneNode('span', String(index + 1).padStart(2, '0'), 'learn-step-number'), ' ', copy); li.append(link); $('applied-lesson-list').append(li);
    link.addEventListener('click', () => { if (matchMedia('(max-width: 750px)').matches) $('learn-course').open = false; });
  });
  $('applied-assessment-form').addEventListener('submit', event => { event.preventDefault(); if (lesson && draft?.revealed) check(); });
  $('applied-retry').addEventListener('click', () => activate(true));
  $('applied-fresh').addEventListener('click', () => { progress.drafts[item.id] = freshAppliedDraft(item.id); activate(true); });
  $('applied-topics').addEventListener('click', () => { $('learn-course').open = true; const summary = $('learn-course').querySelector('summary'); summary.focus({ preventScroll: true }); $('learn-course').scrollIntoView({ block: 'start', behavior: 'instant' }); });
  $('learn-resume').addEventListener('click', () => { if (appliedLessonFromHash(location.hash)) focus('applied-title'); });
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href^="#applied="]');
    if (link && link.hash === location.hash && appliedLessonFromHash(link.hash)) { event.preventDefault(); focus('applied-title'); }
  });
  window.addEventListener('hashchange', () => activate(true)); activate();
  if (appliedLessonFromHash(location.hash)) focusInitialLesson('applied-title');
}
