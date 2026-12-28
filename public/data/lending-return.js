import { keepInTab } from './tab-storage.js';

// Where Experiment leads from a lending lesson: back to the lab the reader came from, with the
// setup its address named. Kept for this tab only, until the reader comes from somewhere else.
// The lab checks the setup again when it opens.
export const LENDING_RETURN_KEY = 'teren-lending-return-v1';
const LABS = Object.freeze({ loan: '#experiment', loops: '#loops', lst: '#lst-loops' });
const NAMES = { loan: 'loan', loops: 'loop', lst: 'lst' };

export function lendingReturn(value) {
  if (!Object.hasOwn(LABS, value?.lab ?? '') || typeof value.address !== 'string' || value.address.length > 2500 || /[\s<>"'\\]/.test(value.address)) return null;
  const { lab, address } = value;
  const own = address === LABS[lab] || address.replace(/^\?from=lesson(?=#)/, '').startsWith('#' + NAMES[lab] + '=');
  return own ? { lab, address } : null;
}

// search and hash: the lab's address as the reader leaves it. Of what stands after the "?" only the
// lesson's mark says something about the setup. A campaign's tag must not cost the reader theirs.
export function saveLendingReturn(lab, search, hash, getStorage = () => globalThis.sessionStorage) {
  const mark = new URLSearchParams(search).get('from') === 'lesson' ? '?from=lesson' : '';
  const named = lendingReturn({ lab, address: mark + hash });
  const value = named ?? lendingReturn({ lab, address: LABS[lab] });
  if (!value) return false;
  try { keepInTab(getStorage(), LENDING_RETURN_KEY, JSON.stringify(value)); return true; }
  catch { return false; }
}

export function forgetLendingReturn(getStorage = () => globalThis.sessionStorage) {
  try { getStorage().removeItem(LENDING_RETURN_KEY); } catch { /* Nothing was kept. */ }
}

export function readLendingReturn(getStorage = () => globalThis.sessionStorage) {
  try { return lendingReturn(JSON.parse(getStorage().getItem(LENDING_RETURN_KEY))); }
  catch { return null; }
}
