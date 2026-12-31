import { sceneNode as node, createPriceExplorer, createSceneExplorer, steadySentence, steadyValue, playRevealedBars, endPlayedBars } from './lesson-scene.js';
import { tokenSceneState, rangePositionState } from './liquidity-scene-state.js';
import { fmt, usd } from './format.js';
import { createRangeGuide } from './range-scene-guide.js';
import { longest, wordings } from './steady-lines.js';

// The claim comes before its question, and the question reveals the price move
// in place. The slider sits right under the bars it moves and appears with the
// outcome. It explores fresh endpoints: only the controller can edit the
// lesson's assessed price, and the explored price is never saved.
export function createTokenBalanceScene(input, prediction, { explanation = '' } = {}) {
  const element = node('div', undefined, 'lesson-scene token-scene');
  const figure = node('figure', undefined, 'scene-token-figure');
  // Two fixed parts, so the caption cannot rewrap above the slider as the price changes.
  const caption = node('figcaption', undefined, 'scene-figure-title token-scene-title');
  const at = node('span'); at.id = 'token-scene-at';
  caption.append(node('span', 'Your claim'), node('span', ' with ', 'sr-only'), at);
  figure.append(caption);
  const unit = token => token.toUpperCase(), digits = token => token === 'eth' ? 4 : 2;
  const rows = ['eth', 'usdc'].map(token => {
    const row = node('div', undefined, 'scene-token-row'); row.dataset.token = token;
    const heading = node('div', undefined, 'scene-token-heading');
    const value = node('span'); value.id = 'token-scene-' + token;
    heading.append(node('strong', unit(token)), ' ', value);
    const track = node('div', undefined, 'scene-token-track'); track.setAttribute('aria-hidden', 'true');
    const fill = node('span', undefined, 'scene-token-fill');
    const start = node('span', undefined, 'scene-token-start');
    track.append(fill, start);
    const detail = node('p', undefined, 'scene-token-detail'); detail.id = 'token-scene-' + token + '-change';
    const change = node('span'), from = node('span'); detail.append(change, from);
    row.append(heading, '\n', track, '\n', detail); figure.append('\n', row);
    return { token, value, fill, start, change, from };
  });
  figure.append('\n', node('p', 'Dashed line = starting amount. Each bar uses its own token units.', 'scene-key'));
  const target = input.futurePrice, moved = target !== input.initialPrice;
  const dollars = value => Number.isInteger(value) ? '$' + value.toLocaleString('en-US') : usd(value);
  const invite = node('p', 'Now drag the price' + (moved ? (target > input.initialPrice ? ' below ' : ' above ') + dollars(input.initialPrice) : '')
    + '. What happens to your ETH?', 'foundation-invite');
  invite.id = 'token-scene-invite';
  const outcome = node('section', undefined, 'foundation-outcome'); outcome.id = 'token-scene-outcome';
  outcome.setAttribute('aria-labelledby', 'token-scene-outcome-title');
  const title = node('h4', 'Why your claim changes'); title.id = 'token-scene-outcome-title';
  const exchange = node('p', undefined, 'scene-consequence'); exchange.id = 'token-scene-exchange';
  const why = node('p', explanation, 'foundation-why'); why.id = 'token-scene-why';
  const said = [.5, 1, 2].map(part => tokenSceneState(input, input.initialPrice * part).exchange);
  outcome.append(title, '\n', steadySentence(exchange, said, 'outcome-say'), '\n', why);
  const explorer = createSceneExplorer({
    id: 'token-scene-price', min: input.initialPrice / 2, max: input.initialPrice * 2,
    step: input.initialPrice / 100, start: input.initialPrice, target, format: usd,
    labelText: 'ETH price', valueText: price => usd(price) + ' per ETH', scopeText: () => '',
    // The pressed shortcut marks the question's own price. Whole-dollar labels keep both on one row.
    shortcuts: [{ label: 'Start · ' + dollars(input.initialPrice), value: input.initialPrice },
      ...(moved ? [{ label: 'The question · ' + dollars(target), value: target }] : [])],
    onChange(price) {
      const state = tokenSceneState(input, price), { result } = state;
      endPlayedBars(figure);
      figure.dataset.direction = state.direction;
      at.textContent = 'ETH at ' + usd(price);
      for (const { token, value, fill, start, change, from } of rows) {
        const original = result.held[token], current = result.pooled[token];
        // Fixed independent scales avoid a changing denominator as the slider moves.
        const max = original * Math.SQRT2;
        fill.style.width = current / max * 100 + '%';
        start.style.left = original / max * 100 + '%';
        value.textContent = fmt(current, digits(token)) + ' ' + unit(token);
        change.textContent = current === original ? 'Starting amount'
          : (current < original ? '−' : '+') + fmt(Math.abs(current - original), digits(token)) + ' ' + unit(token);
        from.textContent = current === original ? '' : ' · Start: ' + fmt(original, digits(token));
      }
      exchange.textContent = state.exchange;
      return state.exchange;
    },
  });
  element.append(figure, '\n', invite, '\n', explorer.element, '\n', prediction, '\n', outcome);
  const reveal = shown => { for (const part of [invite, explorer.element, outcome]) part.hidden = !shown; };
  explorer.show(input.initialPrice); reveal(false);
  return { element, figure, verdictAfter: explorer.element, show: explorer.show,
    // Shows the question's price. A played reveal moves the bars from where they were.
    showQuestion(animate = false) {
      const before = rows.map(({ fill }) => fill.style.width);
      reveal(true); explorer.show(target);
      if (animate) playRevealedBars(figure, rows.map(({ fill }) => fill), before);
    } };
}

// One or two claims on one price line. The slider, its shortcuts and any
// answer line come with the outcome, so the figure cannot answer a prediction
// before it is made. Every frame is a fresh state at the shown price.
export function createRangesScene({ prefix = 'range-scene', caption, rows: claims, min, max, step, start, target, shortcuts, amounts = false, line, note }, prediction) {
  const element = node('div', undefined, 'lesson-scene');
  const figure = node('figure', undefined, 'scene-range-figure');
  figure.append(node('figcaption', caption, 'scene-figure-title'));
  const priceLabel = node('p', undefined, 'scene-range-price'); priceLabel.id = prefix + '-price-label';
  figure.append('\n', priceLabel);
  // Along the slider and at the ends of every range: the lines keep the room of the longest they say there.
  const stops = [...claims.flatMap(({ input }) => [input.lowerPrice, input.upperPrice]), ...Array.from({ length: 41 }, (_, i) => min + (max - min) * i / 40)];
  const holds = frame => 'Holds: ' + (amounts ? frame.amounts : frame.tokens);
  const rows = claims.map(({ key, name, input }) => {
    const along = stops.map(price => rangePositionState(input, price));
    const row = node('div', undefined, 'scene-range-row');
    const heading = node('div', undefined, 'scene-range-heading');
    const status = node('span'); status.id = prefix + '-' + key;
    heading.append(node('strong', name), ' ', steadyValue(status, along.map(frame => frame.status)));
    const guide = createRangeGuide({ min, max, lower: input.lowerPrice, upper: input.upperPrice,
      price: start, name, onBoundary: value => explorer.show(value, true) });
    // The boundaries are price shortcuts too. They wait for the outcome with the slider.
    const boundaries = [...guide.element.querySelectorAll('button')];
    for (const button of boundaries) button.disabled = true;
    const tokens = node('p', undefined, 'scene-range-tokens'); tokens.id = prefix + '-holds-' + key;
    row.append(heading, '\n', guide.element, '\n', steadySentence(tokens, longest(along.map(holds)), 'scene-range-holds'));
    // A figure that names amounts also says what they are worth.
    const worth = amounts ? node('p', undefined, 'scene-range-gap') : null;
    if (worth) { worth.id = prefix + '-worth-' + key; row.append('\n', worth); }
    figure.append('\n', row);
    return { name, input, row, status, guide, tokens, worth, boundaries };
  });
  const key = node('p', 'Marker = selected price.', 'scene-key');
  figure.append('\n', key);
  const answer = line ? node('p', undefined, 'scene-consequence') : null, answerText = node('span');
  let answerRoom = null;
  if (answer) {
    answer.id = prefix + '-line'; answer.append(node('strong', line.label), ' ', answerText);
    answerRoom = steadySentence(answer, [], 'outcome-say'); answerRoom.hidden = true;
    // Each copy stands behind the same bold label as the answer.
    for (const text of wordings(stops.map(price => line.text(claims.map(({ input }) => rangePositionState(input, price).result.state))))) {
      const copy = node('p', undefined, 'scene-consequence'); copy.setAttribute('aria-hidden', 'true');
      copy.append(node('strong', line.label), ' ', text); answerRoom.append(copy);
    }
  }
  const explorer = (prediction ? createPriceExplorer : createSceneExplorer)({
    id: prefix + '-price', min, max, step, start, target, format: usd, shortcuts,
    labelText: 'Explore an ETH price', valueText: price => usd(price) + ' per ETH', scopeText: () => '',
    onChange(price) {
      priceLabel.textContent = 'ETH at ' + usd(price);
      const frames = rows.map(({ input }) => rangePositionState(input, price));
      rows.forEach(({ row, status, guide, tokens, worth }, index) => {
        const frame = frames[index];
        row.dataset.state = frame.result.state;
        status.textContent = frame.status;
        guide.showPrice(price);
        tokens.textContent = holds(frame);
        if (worth) worth.textContent = 'Worth: ' + usd(frame.result.lpBeforeFees);
      });
      if (answer) answerText.textContent = line.text(frames.map(frame => frame.result.state));
      // Announced after a shortcut or a boundary: each claim, then the figure's own line once it is shown.
      return rows.map(({ name }, index) => name + ': ' + frames[index].status + ', ' + (amounts ? frames[index].amounts + ', worth ' + usd(frames[index].result.lpBeforeFees) : frames[index].tokens)).join('. ')
        + (answerRoom && !answerRoom.hidden ? '. ' + line.label + ' ' + answerText.textContent : '');
    },
  });
  explorer.element.hidden = true;
  const footnote = note ? node('p', note, 'scene-essential-note') : null;
  if (footnote) footnote.hidden = true;
  element.append(...(prediction ? [prediction, '\n'] : []), figure, '\n', explorer.element, ...(answerRoom ? ['\n', answerRoom] : []), ...(footnote ? ['\n', footnote] : []));
  explorer.show(start);
  return {
    element, show: explorer.show,
    // The outcome is out: the reader may now move the price.
    reveal() {
      explorer.element.hidden = false;
      for (const { boundaries } of rows) for (const button of boundaries) button.disabled = false;
      key.textContent = 'Marker = selected price. Tap a boundary to explore it.';
      if (answerRoom) answerRoom.hidden = false;
      if (footnote) footnote.hidden = false;
    },
  };
}
