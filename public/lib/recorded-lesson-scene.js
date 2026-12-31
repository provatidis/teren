import { sceneNode as node, steadySentence, steadyValue } from './lesson-scene.js';
import { learningMetric } from './learning-elements.js';
import { periodPointView, periodChartRange, periodDuration } from './period-presentation.js';
import { createRangeGuide } from './range-scene-guide.js';
import { usd } from './format.js';
import { keepRoom, longest } from './steady-lines.js';

const STATES = { inside: 'Inside its range', above: 'Above its range', below: 'Below its range' };
const SVG = 'http://www.w3.org/2000/svg';
function shape(tag, attributes, copy) {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  if (copy) element.textContent = copy;
  return element;
}

// One recorded claim, check by check. ETH's price at every check is on show
// from the start. The slider and the tiles say what the claim held and earned,
// so they wait for the outcome. `until` holds the later checks back for a
// question that asks about them.
export function createRecordChartScene({ prefix, period, start, until, tiles, wide = false, note, locked, marked = [], onShow }, prediction) {
  const element = node('div', undefined, 'lesson-scene');
  const domain = periodChartRange(period), views = domain.views, end = views.at(-1), first = views[0];
  let last = until ?? views.length - 1, revealed = false;

  const figure = node('figure', undefined, 'applied-figure');
  // A phone gets a narrower canvas at the same height. Shrinking the wide one to fit
  // halved its height and left dots too small to tell sage from amber. A phone that is
  // turned gets the other canvas.
  const phone = globalThis.matchMedia?.('(max-width: 750px)');
  let left, right, shown = -1;
  const chart = shape('svg', { role: 'img' }); chart.id = prefix + '-chart';
  function fit() {
    const narrow = phone?.matches ?? false, width = narrow ? 340 : 620;
    left = narrow ? 14 : 42; right = width - left;
    chart.setAttribute('viewBox', '0 0 ' + width + ' 220'); chart.toggleAttribute('data-narrow', narrow);
  }
  const x = view => left + view.durationSeconds / end.durationSeconds * (right - left);
  const y = price => 168 - (price - domain.bottom) / (domain.top - domain.bottom) * 126;
  function draw(selected) {
    shown = selected;
    const title = shape('title', {}, 'ETH’s price in the pool at each check. The line between two dots is not the price’s path.');
    title.id = prefix + '-chart-title'; chart.setAttribute('aria-labelledby', title.id);
    const nodes = [title];
    const top = Math.max(42, y(first.range.upperPrice)), bottom = Math.min(168, y(first.range.lowerPrice));
    if (bottom > top) nodes.push(shape('rect', { x: left, y: top, width: right - left, height: bottom - top, class: 'applied-range-area' }));
    for (const [visible, price] of [[domain.lowerVisible, first.range.lowerPrice], [domain.upperVisible, first.range.upperPrice]]) {
      if (visible) nodes.push(shape('path', { d: 'M' + left + ' ' + y(price) + 'H' + right, class: 'period-bound' }));
    }
    nodes.push(shape('path', { d: views.map((view, index) => (index ? 'L' : 'M') + x(view) + ' ' + y(view.price)).join(' '), class: 'applied-price-line' }));
    for (const index of marked) nodes.push(shape('circle', { cx: x(views[index]), cy: y(views[index].price), r: 11, class: 'applied-marked-check' }));
    views.forEach((view, index) => nodes.push(shape('circle', { cx: x(view), cy: y(view.price), r: index === selected ? 6 : 3.5, class: 'period-sample', 'data-state': view.state, 'data-selected': index === selected })));
    nodes.push(shape('text', { x: left, y: 201, class: 'chart-label' }, 'First check'), shape('text', { x: right, y: 201, 'text-anchor': 'end', class: 'chart-label' }, periodDuration(end.durationSeconds) + ' later'));
    chart.replaceChildren(...nodes);
  }
  // The ends of the range are dashed lines. A label on them would sit on the dots.
  const caption = node('figcaption', 'Each dot is ETH’s price in the pool at one check. The line between two dots is not the price’s path. Sage dots are inside the range, amber dots outside it. The shaded band is the range, '
    + usd(first.range.lowerPrice) + ' to ' + usd(first.range.upperPrice) + '.' + (domain.lowerVisible ? '' : ' Its lower end is below this window.') + (domain.upperVisible ? '' : ' Its upper end is above this window.'));
  figure.append(chart, caption);

  const control = node('div', undefined, 'applied-check-control'); control.hidden = true;
  const label = node('label', 'Move through the checks', 'period-slider-label'); label.htmlFor = prefix + '-slider';
  const slider = node('input'); Object.assign(slider, { type: 'range', id: prefix + '-slider', min: 0, max: last, step: 1 });
  const current = node('p'); current.id = prefix + '-current'; slider.setAttribute('aria-describedby', current.id);
  const state = node('span', undefined, 'small-badge'); state.id = prefix + '-state';
  const heading = node('div', undefined, 'applied-checkpoint-heading');
  const place = (view, index) => ['Check ' + (index + 1) + ' of ' + views.length, ...(index ? [periodDuration(view.durationSeconds) + ' in'] : []), 'ETH ' + usd(view.price)].join(' · ');
  heading.append(steadySentence(current, []), ' ', steadyValue(state, []));
  const later = locked ? node('p', locked, 'scene-key') : null;
  if (later) { later.id = prefix + '-locked'; later.hidden = last === views.length - 1; }
  control.append(label, '\n', slider, '\n', heading, ...(later ? ['\n', later] : []));
  const metrics = node('div', undefined, 'learn-metrics' + (wide ? ' applied-wide-metrics' : '')); metrics.id = prefix + '-tiles'; metrics.hidden = true;
  const said = views.map(tiles), values = said[0].map(([name]) => {
    const tile = learningMetric(name), [, amount, detail] = tile.children;
    tile.replaceChildren(tile.firstChild, ' ', steadySentence(amount, []), ' ', steadySentence(detail, [], 'learn-metric-detail'));
    metrics.append(tile);
    return [amount, detail];
  });
  // Every line under the slider keeps the room of all it says at the checks the slider reaches, so none moves. The checks
  // are few, so each text is kept as it is and the digits stay as narrow as they were.
  function keepRooms() {
    const open = views.slice(0, last + 1);
    keepRoom(current, ...new Set(open.map(place)));
    keepRoom(state, ...longest(open.map(view => STATES[view.state])));
    values.forEach((lines, i) => lines.forEach((line, part) => keepRoom(line, ...new Set(said.slice(0, last + 1).map(tile => tile[i][part + 1])))));
  }
  const footnote = note ? node('p', note, 'scene-essential-note') : null;
  if (footnote) { footnote.id = prefix + '-note'; footnote.hidden = true; }

  function show(value) {
    const index = Math.max(0, Math.min(last, value)), view = periodPointView(period, index);
    slider.value = String(index);
    current.textContent = place(view, index);
    slider.setAttribute('aria-valuetext', 'Check ' + (index + 1) + ' of ' + views.length + ', ' + STATES[view.state] + ', ETH ' + usd(view.price));
    state.textContent = STATES[view.state]; state.dataset.state = view.state;
    said[index].forEach(([, ...parts], i) => parts.forEach((text, part) => { values[i][part].textContent = text; }));
    draw(index);
    onShow?.(index);
  }
  slider.addEventListener('input', () => show(Number(slider.value)));
  element.append(...(prediction ? [prediction, '\n'] : []), figure, '\n', control, '\n', metrics, ...(footnote ? ['\n', footnote] : []));
  fit(); draw(-1); keepRooms();
  phone?.addEventListener('change', () => { fit(); draw(shown); });
  return {
    element,
    show(index) { if (revealed) show(index); },
    // The outcome is out: the reader may now move through the checks.
    reveal(index = start) { revealed = true; control.hidden = false; metrics.hidden = false; if (footnote) footnote.hidden = false; show(index); },
    // The question about the later checks is answered.
    open() { last = views.length - 1; slider.max = String(last); keepRooms(); if (later) later.hidden = true; },
  };
}

// The second claim's range with ETH's price on it. The rows under it say what
// the claim held at its first checks, which is the outcome.
export function createRecordRangeScene({ prefix, period, caption, key, table, note }, prediction) {
  const element = node('div', undefined, 'lesson-scene'), first = periodPointView(period, 0);
  const { lowerPrice, upperPrice } = first.range, pad = (upperPrice - lowerPrice) * .15;
  const figure = node('figure', undefined, 'applied-start-figure');
  const guide = createRangeGuide({ min: lowerPrice - pad, max: upperPrice + pad, lower: lowerPrice, upper: upperPrice, price: first.price, recorded: true, showScaleEndpoints: false });
  figure.append(node('figcaption', caption), guide.element, node('p', key, 'applied-start-key'));
  const grid = node('table', undefined, 'applied-check-table'); grid.id = prefix + '-checks'; grid.hidden = true;
  const head = node('tr'); head.append(...table.head.map(name => { const cell = node('th', name); cell.scope = 'col'; return cell; }));
  const top = node('thead'), body = node('tbody'); top.append(head);
  for (const row of table.rows) {
    const line = node('tr');
    line.append(...row.map((value, index) => { const cell = node('td', value); cell.dataset.label = table.head[index]; return cell; }));
    body.append(line);
  }
  grid.append(top, body);
  const footnote = node('p', note, 'scene-essential-note'); footnote.id = prefix + '-note'; footnote.hidden = true;
  element.append(prediction, '\n', figure, '\n', grid, '\n', footnote);
  return { element, show() {}, reveal() { grid.hidden = false; footnote.hidden = false; }, open() {} };
}
