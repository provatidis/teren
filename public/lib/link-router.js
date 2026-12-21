import { liquidityModel } from '../models/liquidity-models.js';
import { isFullModel, isRangeModel } from '../models/liquidity-models.js';
import { MODEL as FULL_MODEL } from '../models/cp50-v1.js';
import { MODEL as RANGE_MODEL } from '../models/cl-range-v1.js';
import { scenarioFromHash } from './scenario-links.js';
import { rangeFromHash } from './range-links.js';

export function readSharedScenario(hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  if (!params.has('scenario')) return null;
  const model = params.get('scenario');
  if (isFullModel(model)) return { model, scenario: scenarioFromHash(hash) };
  if (isRangeModel(model)) return { model, scenario: rangeFromHash(hash) };
  throw new Error('This link uses an unsupported scenario model.');
}

export { FULL_MODEL, RANGE_MODEL };

// The liquidity lab whose setup an address names, or null. A link neither lab can read is
// answered, with its message, in the full-range lab.
export function linkedLab(hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  return params.has('scenario') ? liquidityModel(params.get('scenario'))?.family ?? 'full' : null;
}
