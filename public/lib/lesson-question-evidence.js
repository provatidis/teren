import { sceneNode as node } from './lesson-scene.js';
import { usd } from './format.js';
import { createRangeGuide } from './range-scene-guide.js';

export function appendQuestionComparison(container, comparison) {
  const figure = node('figure', undefined, 'learn-evidence-comparison');
  figure.append(node('figcaption', comparison.caption));
  const maximum = Math.max(0, ...comparison.rows.map(row => row.value));
  for (const item of comparison.rows) {
    const row = node('div', undefined, 'learn-evidence-row');
    const label = node('div', undefined, 'learn-evidence-label');
    label.append(node('span', item.label), ' ', node('strong', usd(item.value)));
    const track = node('div', undefined, 'learn-evidence-track');
    track.setAttribute('aria-hidden', 'true');
    const fill = node('span');
    fill.style.width = maximum > 0 ? Math.max(0, item.value) / maximum * 100 + '%' : '0%';
    track.append(fill);
    row.append(label, track);
    if (item.detail) row.append(node('p', item.detail, 'learn-evidence-detail'));
    figure.append(row);
  }
  figure.append(node('p', 'Both bars start at $0 and use the same scale.', 'learn-evidence-detail'));
  container.append(figure);
}

function appendPriceMargin(container, margin) {
  const figure = node('figure', undefined, 'learn-price-margin');
  figure.append(node('figcaption', margin.label));
  // A question may be about one later price. It gets its own label and a solid
  // line, so the reader's case is on the picture beside the boundary.
  const later = Number.isFinite(margin.laterPrice);
  const labels = node('div', undefined, 'learn-evidence-label');
  if (later) labels.append(node('span', margin.laterLabel + ': ' + usd(margin.laterPrice), 'learn-price-later-label'), ' ');
  labels.append(node('span', 'Liquidation boundary: ' + usd(margin.boundaryPrice)),
    ' ', node('strong', 'Starting price: ' + usd(margin.startPrice)));
  const track = node('div', undefined, 'learn-price-track');
  track.setAttribute('aria-hidden', 'true');
  const place = price => Math.min(100, Math.max(0, price / margin.startPrice * 100));
  track.style.setProperty('--price-boundary', place(margin.boundaryPrice) + '%');
  track.append(node('span', undefined, 'learn-price-room'), node('span', undefined, 'learn-price-boundary'));
  if (later) {
    track.style.setProperty('--price-later', place(margin.laterPrice) + '%');
    track.append(node('span', undefined, 'learn-price-later'));
  }
  const axis = node('div', undefined, 'learn-price-axis');
  axis.setAttribute('aria-hidden', 'true');
  axis.append(node('span', '$0'), node('span', usd(margin.startPrice)));
  figure.append(labels, track, axis,
    node('p', 'The shaded strip is the price room left above the boundary.' + (later ? ' The solid line is the ' + margin.laterLabel.toLowerCase() + '.' : ''), 'learn-evidence-detail'));
  container.append(figure);
}

function appendPriceRange(container, range) {
  const figure = node('figure', undefined, 'applied-start-figure');
  const low = Math.min(range.lowerPrice, range.startPrice);
  const high = Math.max(range.upperPrice, range.startPrice);
  const pad = (high - low) * .15;
  const guide = createRangeGuide({
    min: low - pad, max: high + pad,
    lower: range.lowerPrice, upper: range.upperPrice,
    price: range.startPrice, recorded: true, showScaleEndpoints: range.showScaleEndpoints,
  });
  figure.append(
    node('figcaption', 'Starting ETH price: ' + usd(range.startPrice)),
    guide.element,
    node('p', 'Band = position range; marker = starting price.', 'applied-start-key'),
  );
  if (range.markerDescription) figure.append(node('p', range.markerDescription, 'sr-only'));
  container.append(figure);
}

// These are facts for the adjacent question, independent of an explored frame.
export function renderQuestionEvidence(container, evidence) {
  container.replaceChildren();
  container.hidden = !evidence;
  container.removeAttribute('aria-labelledby');
  if (!evidence) return;
  const title = node('h4', evidence.title);
  title.id = container.id + '-title';
  container.setAttribute('aria-labelledby', title.id);
  const facts = node('dl', undefined, 'learn-question-facts');
  for (const [index, [label, value]] of (evidence.rows || []).entries()) {
    const fact = node('div'), amount = node('dd', value);
    amount.id = container.id + '-value-' + index;
    fact.append(node('dt', label), ' ', amount);
    facts.append(fact);
  }
  container.append(title);
  if (facts.childElementCount) container.append(facts);
  if (evidence.steps?.length) {
    const steps = node('ol', undefined, 'learn-question-steps');
    for (const [label, value] of evidence.steps) {
      const step = node('li');
      step.append(node('span', label), ' ', node('strong', value));
      steps.append(step);
    }
    container.append(steps);
  }
  if (evidence.comparison) appendQuestionComparison(container, evidence.comparison);
  if (evidence.priceMargin) appendPriceMargin(container, evidence.priceMargin);
  if (evidence.priceRange) appendPriceRange(container, evidence.priceRange);
  // A figure built by the lesson, for an answer that is a path and not one number.
  if (evidence.figure) container.append(evidence.figure);
  if (evidence.note) container.append(node('p', evidence.note, 'learn-question-note'));
  for (const explore of [].concat(evidence.explore || [])) {
    const link = node('a', explore.text, 'learn-explore');
    link.href = explore.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    container.append(link);
  }
  // What the linked lab shows, where that differs from the lesson's comparison.
  if (evidence.exploreNote) container.append(node('p', evidence.exploreNote, 'learn-question-note'));
}
