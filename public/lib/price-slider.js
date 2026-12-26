// A price slider for a full-range position: a quarter to four times the starting
// price, on a ratio scale, so the start sits in the middle and a halving is as
// far to the left as a doubling is to the right. Positions are whole steps.
export const SLIDER_STEPS = 200;
const SPAN = 4;
const clean = value => Number(value.toPrecision(12));

export function sliderSpan(initialPrice, limits) {
  return { low: Math.max(limits.min, clean(initialPrice / SPAN)), high: Math.min(limits.max, clean(initialPrice * SPAN)) };
}

// The price at a position, to a round amount: $10 steps around $2,000, $1 steps
// below about $1,440. The round unit is never larger than one step, so every
// step is a different price and each price maps back to its own position. The
// middle is the starting price exactly, so moving away and back recovers the start.
export function priceAt(position, initialPrice, limits) {
  const steps = Math.max(-SLIDER_STEPS, Math.min(SLIDER_STEPS, Math.round(position)));
  if (steps === 0) return initialPrice;
  const { low, high } = sliderSpan(initialPrice, limits);
  if (steps === -SLIDER_STEPS) return low;
  if (steps === SLIDER_STEPS) return high;
  const raw = initialPrice * SPAN ** (steps / SLIDER_STEPS);
  const unit = 10 ** Math.floor(Math.log10(raw * Math.log(SPAN) / SLIDER_STEPS));
  const price = clean(Math.round(raw / unit) * unit);
  return Math.max(low, Math.min(high, price));
}

// How far along the slider a price sits, from 0 to 1, between two steps as well.
export const shareOf = (price, initialPrice) => (Math.log(price / initialPrice) / Math.log(SPAN) + 1) / 2;

// Where a price sits on the slider. A price beyond either end rests at that end;
// the price itself is never changed to fit.
export function positionOf(price, initialPrice) {
  if (!(price > 0) || !(initialPrice > 0)) return 0;
  const steps = Math.round(Math.log(price / initialPrice) / Math.log(SPAN) * SLIDER_STEPS);
  return Math.max(-SLIDER_STEPS, Math.min(SLIDER_STEPS, steps)) || 0;
}

// A drag or a tap picks a price to the nearest step the control can resolve, not to the
// floating-point pixel: $1 on a $1,500 to $4,500 scale.
export function pickedPrice(price, { low, high }) {
  const step = 10 ** Math.floor(Math.log10((high - low) / 1000));
  return Math.max(low, Math.min(high, Number((Math.round(price / step) * step).toPrecision(12))));
}
