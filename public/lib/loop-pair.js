import { calculateLoop, validateLoop } from '../models/borrowing-loop-v1.js';
import { healthLabel, boundaryStatus } from './lending-presentation.js';
import { loopComparison, loopMoney as money, loopPriceContext, loopRoundLabel } from './loop-presentation.js';
import { formatTokenQuantity } from './format.js';
import { keepRoom, longest, mostLetters } from './steady-lines.js';

const NAMES = { setup: 'Your setup', reference: 'Reference' };
const health = ({ end }) => 'Health factor: ' + healthLabel(end.healthFactor);
const difference = (setup, reference) => loopComparison(setup.end.netAssets, reference.end.netAssets, 'the reference').label;
const LINES = {
  context: ({ input }) => loopPriceContext(input),
  key: ({ ownCapital }) => 'Both loops = assets minus debt, before any liquidation. White line = ' + money(ownCapital) + ', where all three started.',
};
// The borrowing fraction is named only when the two loops use different ones.
const name = (part, shared) => ({ rounds, borrowPercent }) => NAMES[part] + ' · '
  + (loopRoundLabel(rounds).toLowerCase() + (shared || !rounds ? '' : ' at ' + formatTokenQuantity(borrowPercent, 2) + '%')).replaceAll(' ', '\u00a0');

// Two loops and holding, one under the other, for a phone. They stand between the controls while the reader compares.
export function initLoopPair() {
  const $ = id => document.getElementById('loop-pair-' + id);
  let roomsFor = null, mostValue = 1;

  // Each line keeps the room it needs at any number of rounds and over the whole slider, as in the single result.
  function makeRoom({ current, reference }, shared, { low, high }) {
    const { input } = current, setup = JSON.stringify({ ...input, rounds: null, future: null, low, high, shared, other: reference.input.borrowPercent });
    if (roomsFor === setup) return;
    roomsFor = setup;
    const reach = [input.borrowPercent, reference.input.borrowPercent].map(borrowPercent => [0, 1, 2, 3, 4, 5].map(rounds =>
      [low, input.start, high].map(future => ({ ...input, rounds, borrowPercent, future })).filter(other => !Object.keys(validateLoop(other)).length).map(calculateLoop)));
    const all = reach.flat(2), differences = reach[0].flatMap(mine => reach[1].flatMap(others => mine.map((result, index) => difference(result, others[index]))));
    for (const [part, text] of Object.entries(LINES)) keepRoom($(part), ...longest(all.map(text)));
    keepRoom($('difference'), ...longest(differences));
    keepRoom($('hold'), ...longest(all.map(result => money(result.holdingValue))));
    Object.keys(NAMES).forEach((part, index) => {
      const own = reach[index].flat();
      keepRoom($(part + '-name'), ...longest(own.map(result => name(part, shared)({ ...result.input, borrowPercent: 88.88 }))));
      keepRoom($(part + '-net'), ...longest(own.map(result => money(result.end.netAssets))));
      keepRoom($(part + '-health'), ...longest([...own.map(health), 'Health factor: ' + healthLabel(0.999)]));
      keepRoom($(part + '-status'), ...longest(own.flatMap(({ end }) => end.boundaryPrice === null ? [boundaryStatus(end)]
        : ['above', 'boundary', 'eligible'].map(status => boundaryStatus({ ...end, status })))));
    });
    const { style } = document.getElementById('loop-pair');
    style.setProperty('--letters', mostLetters(all.flatMap(result => [money(result.end.netAssets), money(result.holdingValue)])));
    style.setProperty('--difference', mostLetters(differences));
    mostValue = Math.max(...all.flatMap(({ end, holdingValue }) => [end.netAssets, holdingValue]));
  }

  // shared: both loops use one borrowing fraction. scale: the price slider's ends.
  return function render(pair, shared, scale) {
    const { current, reference } = pair;
    for (const [part, text] of Object.entries(LINES)) $(part).textContent = text(current);
    $('difference').textContent = difference(current, reference);
    $('hold').textContent = money(current.holdingValue);
    for (const [part, result] of [['setup', current], ['reference', reference]]) {
      $(part + '-name').textContent = name(part, shared)(result.input);
      $(part + '-net').textContent = money(result.end.netAssets);
      $(part + '-health').textContent = health(result);
      $(part + '-status').textContent = boundaryStatus(result.end);
      $(part).dataset.state = result.end.status;
    }
    makeRoom(pair, shared, scale);
    for (const [part, value] of [['setup', current.end.netAssets], ['reference', reference.end.netAssets], ['hold', current.holdingValue]]) {
      const [bar, start] = $(part + '-bar').children;
      bar.style.width = Math.max(0, value / mostValue * 100) + '%';
      start.style.left = current.ownCapital / mostValue * 100 + '%';
    }
  };
}
