// Shared controls for lesson scenes. Financial state stays in the existing models.
import { keepRoom, longest, wordings } from './steady-lines.js';

// A revealed or replayed action plays the change from the previous state, slowly
// enough to follow. Text, values and final widths are written at once; only
// painting is delayed and eased, and reduced motion skips it.
export const ACTION_MS = 900;
export const ACTION_EASING = 'cubic-bezier(.45, 0, .2, 1)';
// After a reveal, give the eye a moment to land on the figure first.
export const REVEAL_DELAY_MS = 400;

// A slider-driven figure plays its revealed outcome once: each bar moves from
// the width it had to the width already written. The played move owns its bars,
// so the shared short easing (motion.css) steps aside until the slider is used.
export function playRevealedBars(figure, fills, before) {
  if (!matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
  figure.dataset.motion = 'true';
  fills.forEach((fill, i) => fill.animate([{ width: before[i] }, { width: fill.style.width }],
    { duration: ACTION_MS, delay: REVEAL_DELAY_MS, easing: ACTION_EASING, fill: 'backwards' }));
}
// A reveal whose parts do not all move for the whole of it: a price marker
// crosses a range while the bars change only inside the range. Each part moves
// between two fractions of the one shared timeline, so they stay in step.
export function playRevealedPath(figure, parts, duration = ACTION_MS) {
  if (!matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
  figure.dataset.motion = 'true';
  for (const { element, property = 'width', from, between = [0, 1] } of parts) {
    const to = element.style[property], start = Math.min(1, Math.max(0, between[0])), end = Math.min(1, Math.max(start, between[1]));
    element.animate([{ [property]: from, offset: 0 }, ...(start > 0 ? [{ [property]: from, offset: start }] : []),
      ...(end < 1 ? [{ [property]: to, offset: end }] : []), { [property]: to, offset: 1 }],
    { duration, delay: REVEAL_DELAY_MS, easing: ACTION_EASING, fill: 'backwards' });
  }
}
// The slider owns the bars again.
export function endPlayedBars(figure) {
  for (const animation of figure.getAnimations({ subtree: true })) animation.cancel();
  figure.dataset.motion = 'false';
}

export function sceneNode(tag, copy, className) {
  const element = document.createElement(tag);
  if (copy !== undefined) element.textContent = copy;
  if (className) element.className = className;
  return element;
}

// A sentence that changes with the slider, in the room of the longest it can say, so nothing around it moves.
export function steadySentence(line, texts, className = '') {
  const room = sceneNode('div', undefined, ('steady-line ' + className).trim());
  room.append(line);
  keepRoom(line, ...new Set(texts));
  return room;
}

// The same for an amount or a short state beside its name: the name then wraps by the screen, never by the value.
export function steadyValue(line, texts) {
  const room = sceneNode('span', undefined, 'steady-line steady-value');
  room.append(line);
  keepRoom(line, ...longest(texts));
  return room;
}

export function createPredictionPrompt(fieldset, { selected, onShow, disabled = false, feedback, button }) {
  const element = sceneNode('div', undefined, 'scene-prediction');
  fieldset.querySelector('legend').classList.add('scene-prediction-question');
  const show = button || sceneNode('button');
  show.className = 'button secondary scene-prediction-show';
  show.type = 'button'; show.disabled = disabled;
  const label = hasPrediction => { show.textContent = element.dataset.revealed === 'true' ? 'Show the outcome again ↓' : hasPrediction ? 'See what happens →' : 'Not sure — show me →'; };
  label(Boolean(selected));
  element.addEventListener('change', () => label(Boolean(fieldset.querySelector('input:checked'))));
  show.onclick = onShow;
  element.append(
    sceneNode('p', 'What do you expect?', 'scene-prediction-invite'), '\n', fieldset, '\n',
    show,
  );
  if (feedback) { feedback.textContent = ''; element.append('\n', feedback); }
  return element;
}

export function markPredictionRevealed(fieldset) {
  const prompt = fieldset.closest('.scene-prediction');
  prompt.dataset.revealed = 'true';
  prompt.querySelector('.scene-prediction-show').textContent = 'Show the outcome again ↓';
}

// Once the outcome is shown, a scene can fold its answered question into one
// line. "Change" opens the choices again; a new choice folds them back.
export function foldPrediction(fieldset, summary) {
  const prompt = fieldset.closest('.scene-prediction');
  let recap = prompt.querySelector('.scene-prediction-recap');
  if (!recap) {
    recap = sceneNode('p', undefined, 'scene-prediction-recap');
    const change = sceneNode('button', 'Change', 'learn-text-button'); change.type = 'button';
    change.addEventListener('click', () => {
      prompt.dataset.folded = 'false';
      (fieldset.querySelector('input:checked') || fieldset.querySelector('input')).focus();
    });
    recap.append(sceneNode('span'), ' ', change);
    prompt.append(recap);
  }
  recap.querySelector('span').textContent = summary;
  prompt.dataset.folded = 'true';
}

// Keep the diagram and its controls together when a learner requests an outcome.
export function focusSceneOutcome(container) {
  const feedback = container.querySelector('.learn-prediction-feedback');
  const target = feedback?.textContent ? feedback : container.querySelector('figure, table, .loop-flow-balances');
  target.tabIndex = -1;
  target.classList.add('scene-outcome-focus');
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'start', behavior: 'instant' });
}

// Exploration is ephemeral: it never edits a lesson's question, answers or draft.
export function createPriceExplorer({ id, min, max, step, start, target, format, shortcuts, onChange }) {
  return createSceneExplorer({ id, min, max, step, start, target, format, shortcuts, onChange, steadyScope: true,
    labelText: 'Explore an ETH price',
    valueText: price => format(price) + ' per ETH',
    scopeText: price => price === target
      ? 'Showing the prediction price: ' + format(target) + '.'
      : 'Exploring another price. Prediction: ETH at ' + format(target) + '.',
  });
}

export function createSceneExplorer({ id, min, max, step, start, target, format, shortcuts, onChange, labelText, valueText = format, scopeText, steadyScope = false }) {
  const element = sceneNode('div', undefined, 'scene-price-control');
  const heading = sceneNode('div', undefined, 'scene-price-heading');
  const label = sceneNode('label', labelText); label.htmlFor = id;
  const output = sceneNode('output'); output.htmlFor = id; output.id = id + '-value';
  output.setAttribute('aria-live', 'off');
  // Reserve the largest label so changing digits cannot push the slider down.
  // A fractional step can show a longer value just below the maximum (19.5% beside 20%).
  const nearMax = typeof step === 'number' && !Number.isInteger(step) ? [max - step] : [];
  const characters = Math.max(...[min, max, start, target, ...nearMax, ...shortcuts.map(item => item.value)].map(value => format(value).length));
  output.style.minWidth = (characters + 1) + 'ch';
  heading.append(label, ' ', output);
  const slider = sceneNode('input');
  // Saved questions may sit between the usual steps. Keep every named value
  // exact; otherwise the browser silently rounds a shortcut's value.
  const onStep = value => step === 'any' || Math.abs((value - min) / step - Math.round((value - min) / step)) < 1e-8;
  const exactStep = [start, target, ...shortcuts.map(item => item.value)].every(onStep) ? step : 'any';
  Object.assign(slider, { type: 'range', id, min, max, step: exactStep, value: start });
  const links = sceneNode('div', undefined, 'scene-shortcuts');
  const buttons = shortcuts.map(({ label, value }) => {
    const button = sceneNode('button', label, 'scene-shortcut'); button.type = 'button';
    button.addEventListener('click', () => show(value, true));
    links.append(' ', button);
    return { button, value };
  });
  const scope = sceneNode('p', undefined, 'scene-question-scope'); scope.id = id + '-scope';
  slider.setAttribute('aria-describedby', scope.id);
  const status = sceneNode('p', '', 'sr-only'); status.setAttribute('role', 'status');
  function show(value, announce = false) {
    slider.value = String(value);
    // Some browsers shorten repeating decimals even with step="any". Preserve
    // an exact, legal named value for the model; native input uses its own value.
    const legalValue = Number.isFinite(value) && value >= min && value <= max && (exactStep === 'any' || onStep(value));
    const selected = legalValue ? value : Number(slider.value);
    output.textContent = format(selected);
    slider.setAttribute('aria-valuetext', valueText(selected));
    for (const item of buttons) item.button.setAttribute('aria-pressed', String(item.value === selected));
    scope.textContent = scopeText(selected);
    const description = onChange(selected);
    status.textContent = announce ? format(selected) + '. ' + description : '';
  }
  slider.addEventListener('input', () => show(Number(slider.value)));
  // The line under the slider can take more rows at some values. With steadyScope they stay reserved at every value.
  const under = steadyScope ? steadySentence(scope, [start, target, min, max, ...nearMax].map(scopeText), 'scene-scope') : scope;
  element.append(heading, '\n', slider, '\n', links, '\n', under, '\n', status);
  return { element, show };
}

// One action per activation. There are no timers or queued transitions; the
// completed frame is available immediately, including with reduced motion.
// replayOnly: a two-state scene whose outcome is revealed elsewhere needs no
// step controls. It keeps the announcements and one replay button.
export function createActionPlayer({ id, stages, onShow, replayLabel = 'Replay action', replayOnly = false }) {
  const element = sceneNode('div', undefined, replayOnly ? 'scene-player scene-player-replay' : 'scene-player');
  // A phone zoomed to 150% or 200% shows some steps' names on two lines, above the buttons that go through them.
  const selected = sceneNode('p', '', 'scene-step-label'); selected.id = id + '-selected';
  const names = stages.map((stage, i) => (stage.pass ? stage.pass + ' · ' : '') + stage.label + ' · ' + (i + 1) + ' / ' + stages.length);
  const actions = sceneNode('div', undefined, 'scene-actions');
  const previous = sceneNode('button', '← Back', 'text-button');
  const replay = sceneNode('button', replayLabel, 'text-button');
  const next = sceneNode('button', undefined, 'button primary');
  // The button keeps the room of its longest label, so the others stay put when a label takes two lines.
  const nextLabels = stages.map((_, i) => i === stages.length - 1 ? 'Start again ↺' : (stages[i + 1].playLabel || 'Show ' + stages[i + 1].label) + ' →');
  const nextRoom = sceneNode('span', undefined, 'steady-line'), nextLabel = sceneNode('span');
  nextRoom.append(nextLabel); next.append(nextRoom); keepRoom(nextLabel, ...new Set(nextLabels));
  for (const [button, suffix] of [[previous, 'previous'], [replay, 'replay'], [next, 'next']]) {
    button.type = 'button'; button.id = id + '-' + suffix;
  }
  const jump = sceneNode('details', undefined, 'scene-jump');
  jump.append(sceneNode('summary', 'Choose any step'));
  const choices = sceneNode('div', undefined, 'scene-step-groups');
  let group, groupName;
  const stops = stages.map((stage, i) => {
    const name = stage.group || stage.pass || (stage.action === 'start' ? 'Starting position' : stage.action === 'release' ? 'Finish' : 'One round');
    if (name !== groupName) {
      groupName = name;
      group = sceneNode('div', undefined, 'scene-step-group');
      group.append(sceneNode('p', name), '\n'); choices.append('\n', group);
    }
    const button = sceneNode('button', stage.label, 'scene-shortcut'); button.type = 'button';
    button.dataset.stage = String(i);
    button.setAttribute('aria-label', name + ': ' + stage.label);
    button.addEventListener('click', () => show(i, false)); group.append(' ', button);
    return button;
  });
  jump.append(choices);
  const status = sceneNode('p', '', 'sr-only'); status.setAttribute('role', 'status');
  let index = 0;
  function show(value, animate = false, announce = true) {
    index = Math.max(0, Math.min(stages.length - 1, value));
    const stage = stages[index];
    element.dataset.stage = String(index);
    selected.textContent = names[index];
    for (const [i, stop] of stops.entries()) stop.setAttribute('aria-current', i === index ? 'step' : 'false');
    previous.disabled = index === 0;
    replay.disabled = index === 0;
    replay.textContent = stage.replayLabel || replayLabel;
    nextLabel.textContent = nextLabels[index];
    onShow(stage, animate && index > 0);
    if (announce) status.textContent = selected.textContent + '. ' + stage.copy;
  }
  previous.addEventListener('click', () => {
    show(index - 1);
    if (previous.disabled) next.focus({ preventScroll: true });
  });
  next.addEventListener('click', () => show(index === stages.length - 1 ? 0 : index + 1, index < stages.length - 1));
  replay.addEventListener('click', () => show(index, true));
  actions.append(previous, ' ', replay, ' ', next);
  element.append(steadySentence(selected, wordings(names), 'scene-step-room'), '\n', actions, '\n', jump, '\n', status);
  show(0, false, false);
  return { element, show };
}
