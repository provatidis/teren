import { loanModel, loanModelForInput } from '../models/loan-models.js';
import { LIQUIDATION_MODEL, LIQUIDATION_LIMITS, validateLiquidation } from '../models/loan-explanations.js';

export function isLendingLessonExample() {
  return new URLSearchParams(location.search).get('from') === 'lesson';
}

// A lesson link can name the part of the lab its question is about, so the
// reader arrives there. Anything else opens the lab at the top as before.
export function lessonLanding(search = location.search) {
  const params = new URLSearchParams(search);
  return params.get('from') === 'lesson' && params.get('show') === 'unwind' ? 'unwind' : null;
}

export function loanHash(input, liquidation) {
  const { LOAN_MODEL, keys, validateLoan } = loanModelForInput(input);
  if (Object.keys(validateLoan(input)).length) throw new RangeError('Use a valid loan setup.');
  const params = new URLSearchParams({ loan: LOAN_MODEL });
  for (const key of keys) params.set(key, String(input[key]));
  if (liquidation) {
    if (Object.keys(validateLiquidation(liquidation)).length) throw new RangeError('Use valid liquidation assumptions.');
    params.set('liquidation', LIQUIDATION_MODEL);
    for (const key of Object.keys(LIQUIDATION_LIMITS)) params.set(key, String(liquidation[key]));
  }
  return '#' + params;
}

export function readLoanHash(hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  if (!params.has('loan')) return { status: 'none' };
  const model = loanModel(params.get('loan'));
  if (hash.length > 2000 || !model) return { status: 'invalid' };
  const { keys, LOAN_LIMITS, validateLoan } = model;
  const allowed = ['loan', ...keys, 'liquidation', ...Object.keys(LIQUIDATION_LIMITS)];
  if ([...params.keys()].some(key => !allowed.includes(key) || params.getAll(key).length !== 1)) return { status: 'invalid' };
  const input = {};
  for (const key of Object.keys(LOAN_LIMITS)) {
    const value = params.get(key);
    if (value === null || value.trim() === '') return { status: 'invalid' };
    input[key] = Number(value);
  }
  if (!['true', 'false'].includes(params.get('collateralEnabled'))) return { status: 'invalid' };
  input.collateralEnabled = params.get('collateralEnabled') === 'true';
  if (keys.includes('interestMode')) input.interestMode = params.get('interestMode');
  if (Object.keys(validateLoan(input)).length) return { status: 'invalid' };
  const extra = Object.keys(LIQUIDATION_LIMITS);
  if (!params.has('liquidation')) return extra.some(key => params.has(key)) ? { status: 'invalid' } : { status: 'ready', input };
  if (params.get('liquidation') !== LIQUIDATION_MODEL || extra.some(key => !params.get(key)?.trim())) return { status: 'invalid' };
  const liquidation = Object.fromEntries(extra.map(key => [key, Number(params.get(key))]));
  return Object.keys(validateLiquidation(liquidation)).length ? { status: 'invalid' } : { status: 'ready', input, liquidation };
}

export function lendingLessonFromHash(hash) {
  const match = /^#lesson=(supply|borrow|conditions|respond)$/.exec(hash);
  return match?.[1] || null;
}
