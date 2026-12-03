import { saveLearningLocation } from '../data/learning-location.js';
import { renderLessonSetup, managementLessonSetup } from '../lib/lesson-setup.js';
import { renderQuestionEvidence } from '../lib/lesson-question-evidence.js';
import { focusSceneOutcome, createPredictionPrompt, markPredictionRevealed } from '../lib/lesson-scene.js';
import { createRangeWidthScene } from '../lib/liquidity-lesson-scenes.js';
import { usd } from '../lib/format.js';
import { MANAGEMENT_CHAPTER, MANAGEMENT_LESSONS, managementPresentation, managementApplication } from '../learning/choosing-ranges.js';
import { MANAGEMENT_IDS, MANAGEMENT_VARIANTS, managementCase, checkManagementUnderstanding } from '../models/range-decisions.js';
import { managementLessonFromHash } from '../lib/management-links.js';
import { readManagementProgress, saveManagementProgress, managementQuestionRevisions } from '../data/management-progress.js';
import { newChoiceSeed, validChoiceSeed } from '../lib/learning-choices.js';
import { learningChoices, learningMetric, learningSources, learningChapter, focusLearningFeedback, focusInitialLesson, renderPredictionFeedback, renderUnderstandingFeedback, clearUnderstandingFeedback } from '../lib/learning-elements.js';
import { rangeHash } from '../lib/range-links.js';

export function initManagementLearning() {
  const $=id=>document.getElementById(id), {progress}=readManagementProgress();
  let lesson, draft, outcome, presentation, application, rangeScene;
  const predictionFeedbackElement = $('manage-prediction-feedback');
  const predictionField = $('manage-prediction-field');
  const visualLesson = () => lesson?.id === 'range-width';
  const explanationLabel = () => visualLesson() ? 'Explain the '+usd(outcome.price)+' outcome ↓' : 'Why this happens ↓';
  const fresh=(variant=0)=>({variant,prediction:'',reason:'',application:'',revealed:false,choiceSeed:newChoiceSeed(),questionRevisions:managementQuestionRevisions(lesson.id,variant)});
  function focus(id) {$(id).focus({preventScroll:true});$(id).scrollIntoView({block:'start',behavior:'instant'});}
  function navigation() {
    $('manage-progress-count').textContent=progress.completed.length+' of 3 done';
    if(managementLessonFromHash(location.hash))learningChapter('Range choices',progress.completed.length,3);
    for(const link of document.querySelectorAll('[data-management-id]')) {
      const id=link.dataset.managementId, active=id===managementLessonFromHash(location.hash), complete=progress.completed.includes(id);
      link.setAttribute('aria-current',active?'step':'false');link.classList.toggle('learn-step-done',complete);
      link.querySelector('.learn-step-state').textContent=complete?'Done':active?'Now exploring':'Open exercise';
    }
  }
  function persist() {
    progress.drafts[lesson.id]=draft;
    const available=saveManagementProgress(progress);
    $('learn-storage').textContent=available?'Progress saved in this browser.':'Saving is unavailable. You can keep learning in this tab.';
    $('learn-resume').textContent=(draft.prediction||draft.revealed?'Continue: ':'Start: ')+lesson.short+' ↓';navigation();
  }
  function clearFeedback() {clearUnderstandingFeedback('manage');$('manage-feedback').hidden=true;$('manage-continue').hidden=true;}
  function choices(id,name,values,selected,onChange) {
    learningChoices($(id),{name,values,selected,seed:draft.choiceSeed,group:lesson.id+name,onChange,shuffle:name!=='manage-prediction'});
  }
  function refreshPrediction() {
    renderPredictionFeedback(predictionFeedbackElement, presentation.predictions, draft.prediction, outcome.prediction, presentation.finding);
    markPredictionRevealed(predictionField);
  }
  function reveal() {
    draft.revealed=true;
    refreshPrediction();
    $('manage-metrics').replaceChildren(...presentation.metrics.map(items=>learningMetric(...items)));
    $('manage-explanation').textContent=lesson.explanation;$('manage-takeaway').textContent=lesson.takeaway;$('manage-pitfall').textContent=lesson.pitfall;
    $('manage-handoffs').replaceChildren(...presentation.links.map(({label,scenario})=>{
      const link=document.createElement('a');const home=new URL('liquidity.html',location.href);home.hash=rangeHash(scenario);
      link.href=home.href;link.textContent=label;link.target='_blank';link.rel='noopener noreferrer';return link;
    }));
    $('manage-explore-note').textContent=presentation.note;
    $('manage-observe').hidden=false;$('manage-assessment').hidden=false;$('manage-reveal').textContent=explanationLabel();persist();
  }
  function check(save=true) {
    const result=checkManagementUnderstanding(lesson.id,draft.variant,draft.reason,draft.application);
    $('manage-feedback').hidden=false;$('manage-feedback').className='learn-feedback '+(result.passed?'learn-pass':'learn-retry');
    $('manage-feedback-title').textContent=result.passed?'Both answers are correct.':'Review your answers.';
    const reasonFeedback=lesson.reasonFeedback[draft.reason]||'Choose an explanation for the example. '+lesson.hint;
    const applicationFeedback=draft.application?(application.feedbackByChoice?.[draft.application]||application.feedback):'Choose an answer. '+application.hint;
    renderUnderstandingFeedback('manage', [
      { container: 'manage-reasons', selected: draft.reason, correct: result.reasoning, explanation: result.reasoning ? lesson.takeaway : reasonFeedback },
      { container: 'manage-applications', selected: draft.application, correct: result.application, explanation: applicationFeedback },
    ]);
    $('manage-feedback-copy').textContent=result.passed?(application.accomplishment||lesson.accomplishment):'Read the feedback beside each question, then try again. You can change either answer.';
    $('manage-continue').hidden=!result.passed;
    if(result.passed&&!progress.completed.includes(lesson.id))progress.completed.push(lesson.id);
    const next=MANAGEMENT_LESSONS[MANAGEMENT_IDS.indexOf(lesson.id)+1];
    $('manage-next').href=next?'#manage='+next.id:'#applied=fees-over-time';
    $('manage-next').textContent=next?'Next: '+next.short+' →':'Next: Fees, time and range exits →';
    if(save){persist();focusLearningFeedback('manage');}else navigation();
  }
  function activate(scroll=false) {
    const id=managementLessonFromHash(location.hash);$('learn-management').hidden=!id;navigation();if(!id)return;
    saveLearningLocation('learn.html#manage=' + id);
    lesson=MANAGEMENT_LESSONS.find(item=>item.id===id);draft=progress.drafts[id]||fresh();
    if(!validChoiceSeed(draft.choiceSeed))draft.choiceSeed=newChoiceSeed();
    outcome=managementCase(id,draft.variant);presentation=managementPresentation(outcome);application=managementApplication(outcome);
    if(!presentation.predictions.some(([value])=>value===draft.prediction))draft.prediction='';
    if(!lesson.reasons.some(([value])=>value===draft.reason))draft.reason='';
    if(!application.choices.some(([value])=>value===draft.application))draft.application='';
    $('learn-page-title').textContent=MANAGEMENT_CHAPTER;$('learn-page-subtitle').textContent='Explore Uniswap v3-style price ranges after the essentials. All values are supplied; explain what they mean.';
    document.title=lesson.short+' · Liquidity lessons · Teren';$('learn-route-note').hidden=true;
    $('manage-number').textContent='LESSON '+(MANAGEMENT_IDS.indexOf(id)+1)+' OF 3';$('manage-title').textContent=lesson.title;
    $('manage-adds').textContent='Uniswap v3-style · '+lesson.adds;$('manage-intro').textContent=lesson.intro;
    renderLessonSetup($('manage-setup'), managementLessonSetup(outcome));
    $('manage-prediction-question').textContent=presentation.prediction;$('manage-variation-label').textContent='Situation '+(draft.variant+1)+' of '+MANAGEMENT_VARIANTS;
    const nextSituation = lesson.situations[(draft.variant + 1) % MANAGEMENT_VARIANTS];
    $('manage-variation').textContent = $('manage-fresh').textContent = 'Try ' + nextSituation + ' ↻';
    $('manage-observe-title').textContent=visualLesson()?'At '+usd(outcome.price)+' per ETH':'Read the result';
    $('manage-reason-question').textContent=presentation.reasoning||lesson.reasoning;$('manage-application-context').textContent=application.context;$('manage-application-question').textContent=application.question;
    $('manage-reason-context').textContent=presentation.reasonContext||'';
    $('manage-reason-context').hidden=!presentation.reasonContext;
    $('manage-application-label').textContent=application.label||'Another situation';
    renderQuestionEvidence($('manage-application-evidence'),application.evidence);
    $('manage-hint-text').textContent=lesson.hint+' '+application.hint;$('manage-hint').open=false;$('manage-deeper').open=false;
    $('manage-deeper-copy').replaceChildren(...lesson.deeper.map(text=>{const p=document.createElement('p');p.textContent=text;return p;}));
    learningSources($('manage-sources'),lesson.sources);
    $('manage-observe-title').after(predictionFeedbackElement);
    $('manage-range-scene').hidden = !visualLesson();
    $('manage-metrics').hidden = visualLesson();
    $('manage-explanation').hidden = visualLesson();
    $('manage-predict-label').textContent = visualLesson() ? 'EXPLORE THE MECHANISM' : '01 · PREDICT';
    const situation = lesson.situations[draft.variant];
    $('manage-predict-title').textContent = situation[0].toUpperCase() + situation.slice(1);
    if (visualLesson()) {
      $('manage-prediction-question').textContent = 'If ETH moves to ' + usd(outcome.price) + ', which position will be inside its range?';
      rangeScene = createRangeWidthScene(outcome, createPredictionPrompt(predictionField, { selected: draft.prediction, feedback: predictionFeedbackElement, onShow: () => showResult(true) }));
      $('manage-prediction-home').replaceChildren();
      $('manage-range-scene').replaceChildren(rangeScene.element);
    } else {
      $('manage-prediction-home').replaceChildren(createPredictionPrompt(predictionField, { selected: draft.prediction, onShow: () => showResult() }));
      $('manage-range-scene').replaceChildren(); rangeScene = null;
    }

    $('manage-observe').hidden=true;$('manage-assessment').hidden=true;clearFeedback();
    $('manage-reveal').disabled=false;$('manage-reveal').textContent=explanationLabel();
    choices('manage-predictions','manage-prediction',presentation.predictions,draft.prediction,value=>{
      draft.prediction=value;
      if(draft.revealed)refreshPrediction();
      persist();
    });
    choices('manage-reasons','manage-reason',lesson.reasons,draft.reason,value=>{draft.reason=value;clearFeedback();persist();});
    choices('manage-applications','manage-application',application.choices,draft.application,value=>{draft.application=value;clearFeedback();persist();});
    if(draft.revealed){if(visualLesson())rangeScene.show(outcome.price);reveal();if(checkManagementUnderstanding(id,draft.variant,draft.reason,draft.application).passed)check(false);}
    persist();
    if(!matchMedia('(max-width: 750px)').matches){
      const sidebar=document.querySelector('.learn-sidebar'),selected=document.querySelector('[data-management-id="'+id+'"]');
      const bounds=selected.getBoundingClientRect(),visible=sidebar.getBoundingClientRect();
      if(bounds.bottom>visible.bottom)sidebar.scrollTop+=bounds.bottom-visible.bottom+24;
      else if(bounds.top<visible.top)sidebar.scrollTop+=bounds.top-visible.top-24;
    }
    if(scroll)focus('manage-title');
  }
  MANAGEMENT_LESSONS.forEach((item,index)=>{
    const li=document.createElement('li'),link=document.createElement('a');link.href='#manage='+item.id;link.dataset.managementId=item.id;
    const number=document.createElement('span');number.className='learn-step-number';number.textContent=String(index+1).padStart(2,'0');
    const copy=document.createElement('span');copy.className='learn-step-copy';
    const title=document.createElement('strong');title.textContent=item.short;const state=document.createElement('span');state.className='learn-step-state';
    copy.append(title,' ',state);link.append(number,' ',copy);li.append(link);$('manage-lesson-list').append(li);
    link.addEventListener('click',()=>{if(matchMedia('(max-width: 750px)').matches)$('learn-course').open=false;});
  });
  function showResult(sceneFirst = false) {
    if (sceneFirst && visualLesson()) rangeScene.show(outcome.price);
    if (draft.revealed) refreshPrediction();
    else reveal();
    if (sceneFirst && visualLesson()) { focusSceneOutcome(rangeScene.element); return; }
    const id = 'manage-observe-title';
    $(id).tabIndex = -1; focus(id);
  }
  $('manage-reveal').addEventListener('click', () => showResult());
  $('manage-assessment-form').addEventListener('submit',event=>{event.preventDefault();if(draft?.revealed)check();});
  const nextVariation=()=>{progress.drafts[lesson.id]=fresh((draft.variant+1)%MANAGEMENT_VARIANTS);activate(true);};
  $('manage-variation').addEventListener('click',nextVariation);$('manage-fresh').addEventListener('click',nextVariation);
  $('manage-topics').addEventListener('click',()=>{$('learn-course').open=true;const summary=$('learn-course').querySelector('summary');summary.focus({preventScroll:true});$('learn-course').scrollIntoView({block:'start',behavior:'instant'});});
  $('learn-resume').addEventListener('click',()=>{if(managementLessonFromHash(location.hash))focus('manage-title');});
  document.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const link=event.target.closest('a[href^="#manage="]');
    if(link&&link.hash===location.hash&&managementLessonFromHash(link.hash)){event.preventDefault();focus('manage-title');}
  });
  window.addEventListener('hashchange',()=>activate(true));activate();
  if(managementLessonFromHash(location.hash))focusInitialLesson('manage-title');
}
