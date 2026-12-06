import { calculateScenario } from '../models/cp50-v1.js';
import { calculateRange } from '../models/cl-range-v1.js';
import { tokenBalanceNarration } from './lesson-narration.js';
import { fmt } from './format.js';

// Every frame is a fresh endpoint from the same starting position, not a replay
// of the slider's movements. Display helpers must not invent trades or earnings.
export function tokenSceneState(input, price) {
  const result = calculateScenario({ ...input, futurePrice: price, fees: 0 });
  const narration = tokenBalanceNarration({ setup: result, result });
  return { result, ...narration };
}

export function rangePositionState(input, price) {
  const result = calculateRange({ ...input, futurePrice: price, fees: 0, fullRangeFees: 0 });
  const status = result.state === 'inside' ? 'Inside range'
    : result.state.endsWith('edge') ? 'At boundary' : 'Outside range';
  const tokens = result.pooled.eth === 0 ? 'USDC only'
    : result.pooled.usdc === 0 ? 'ETH only' : 'ETH + USDC';
  // Amounts as a reader would say them: 2.5709 ETH, or 1.1889 ETH + 2,622.10 USDC.
  const amounts = [[result.pooled.eth, 4, 'ETH'], [result.pooled.usdc, 2, 'USDC']].filter(([amount]) => amount > 0)
    .map(([amount, digits, unit]) => fmt(amount, digits) + ' ' + unit).join(' + ');
  return { result, status, tokens, amounts };
}
