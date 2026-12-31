import { sceneNode as node, createActionPlayer, steadySentence, steadyValue } from './lesson-scene.js';
import { lendingFlowStages } from './lending-flow-stages.js';
import { fmt, usd } from './format.js';

// Each amount, and the line over them, stands in the room of the longest it takes in these stages, so the step
// buttons under the figure hold still.
const AMOUNTS = {
  eth: p => fmt(p.walletETH, 2) + ' ETH', cash: p => fmt(p.cash, 2) + ' USDC', supply: p => fmt(p.suppliedETH, 2) + ' ETH',
  debt: p => fmt(p.debt, 2) + ' USDC', capacity: p => usd(p.available), net: p => usd(p.netAssets),
};

function balances(stages) {
  const element = node('figure', undefined, 'loan-scene-figure');
  const title = node('figcaption', 'Wallet, supply and debt', 'scene-figure-title');
  const cue = node('p', '', 'loan-scene-cue'); cue.id = 'loan-scene-cue';
  const list = node('dl', undefined, 'loan-scene-balances');
  const amounts = {}, rows = {};
  const amount = (key, className) => {
    const line = node('span', '', className); line.id = 'loan-scene-' + key; amounts[key] = line;
    return steadyValue(line, stages.map(stage => AMOUNTS[key](stage.position)));
  };
  for (const [key, label] of [['wallet', 'Your wallet'], ['supply', 'Supplied ETH'], ['debt', 'Debt owed']]) {
    const row = node('div'), heading = node('dt', label), value = node('dd');
    row.dataset.pocket = key;
    if (key === 'wallet') { value.id = 'loan-scene-wallet'; value.append(amount('eth', 'loan-scene-token loan-scene-eth'), ' ', amount('cash', 'loan-scene-token loan-scene-usdc')); }
    else value.append(amount(key));
    row.append(heading, ' ', value); list.append('\n', row);
    rows[key] = row;
  }
  const collateral = node('span', '', 'loan-scene-collateral'); collateral.id = 'loan-scene-collateral';
  rows.supply.querySelector('dt').append('\n', collateral);
  const totals = node('dl', undefined, 'loan-scene-totals');
  for (const [key, label] of [['capacity', 'Available to borrow'], ['net', 'Assets minus debt']]) {
    const row = node('div'), heading = node('dt', label), value = node('dd');
    value.append(amount(key)); row.append(heading, ' ', value); totals.append('\n', row);
    rows[key] = row;
  }
  element.append(title, '\n', steadySentence(cue, stages.map(stage => stage.cue), 'loan-scene-cues'), '\n', list, '\n', totals);
  return { element, show(stage, animate) {
    element.dataset.motion = 'false';
    for (const animation of element.getAnimations({ subtree: true })) animation.cancel();
    const p = stage.position;
    cue.textContent = stage.cue;
    for (const [key, line] of Object.entries(amounts)) line.textContent = AMOUNTS[key](p);
    collateral.textContent = 'Collateral ' + (p.collateralEnabled ? 'on' : 'off');
    collateral.dataset.enabled = String(p.collateralEnabled);
    element.dataset.action = stage.action;
    for (const [key, row] of Object.entries(rows)) row.dataset.changed = String(stage.changed.includes(key));
    element.dataset.motion = String(animate);
    if (animate) for (const animation of element.getAnimations({ subtree: true })) {
      animation.cancel(); animation.play();
    }
  } };
}

// Scene selection is temporary. The controller owns answers, progress and the
// exact Experiment link; enabling collateral here cannot change any of them.
export function createLendingScene(result, lesson, prediction) {
  const flow = lendingFlowStages(result, lesson);
  const element = node('div', undefined, 'lesson-scene loan-scene'); element.dataset.lesson = lesson;
  const figure = balances(flow.stages);
  const copy = node('p', '', 'scene-consequence'); copy.id = 'loan-scene-copy';
  const scope = flow.scope ? [node('p', flow.scope, 'scene-question-scope'), '\n'] : [];
  const player = createActionPlayer({ id: 'loan-scene', stages: flow.stages, onShow(stage, animate) {
    figure.show(stage, animate); copy.textContent = stage.copy;
  } });
  element.append(prediction, '\n', figure.element, '\n',
    player.element, '\n', copy, '\n', ...scope, node('p', flow.note, 'fine-print'));
  return { element, showQuestion() { player.show(flow.questionIndex, false, false); } };
}
