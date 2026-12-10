import { MANAGEMENT_IDS } from '../models/range-decisions.js';
import { newChoiceSeed, validChoiceSeed } from '../lib/learning-choices.js';
import { mergeStoredProgress, adoptMerged } from './lesson-progress-merge.js';
export const MANAGEMENT_KEY = 'passiko-range-learning-v1';
// Raise a number when its question changes, so an answer to the old question
// is never shown under the new one. Finished lessons stay finished.
export const MANAGEMENT_QUESTION_REVISIONS = Object.freeze({
  'range-width': Object.freeze({ prediction: 2, application: 4 }),
  'fee-tiers': Object.freeze({ prediction: 3, application: 5 }),
  'range-management': Object.freeze({ prediction: 2, application: 3 }),
});
export const emptyManagementProgress = () => ({ version: 1, completed: [], drafts: {} });
export const freshManagementDraft = id => ({ prediction: '', application: '', revealed: false, choiceSeed: newChoiceSeed(),
  questionRevisions: { ...MANAGEMENT_QUESTION_REVISIONS[id] } });
export function parseManagementProgress(value) {
  const clean = emptyManagementProgress();
  if (value?.version !== 1) return clean;
  clean.completed = MANAGEMENT_IDS.filter(id => Array.isArray(value.completed) && value.completed.includes(id));
  for (const id of MANAGEMENT_IDS) {
    const draft = value.drafts?.[id];
    if (!draft || typeof draft !== 'object') continue;
    const revisions = MANAGEMENT_QUESTION_REVISIONS[id];
    const current = key => (draft.questionRevisions?.[key] ?? 1) === revisions[key];
    const answer = key => current(key) && typeof draft[key] === 'string' && draft[key].length <= 24 ? draft[key] : '';
    clean.drafts[id] = {
      prediction: answer('prediction'), application: answer('application'),
      // An outcome revealed under an older question belongs to that question.
      revealed: draft.revealed === true && current('prediction'),
      choiceSeed: validChoiceSeed(draft.choiceSeed) ? draft.choiceSeed : null, questionRevisions: { ...revisions },
    };
  }
  return clean;
}
export function readManagementProgress(getStorage = () => globalThis.localStorage) {
  try { const raw = getStorage().getItem(MANAGEMENT_KEY); return { progress: raw ? parseManagementProgress(JSON.parse(raw)) : emptyManagementProgress(), available: true }; }
  catch { return { progress: emptyManagementProgress(), available: false }; }
}
export function saveManagementProgress(progress, id, getStorage = () => globalThis.localStorage) {
  try {
    const merged = mergeStoredProgress(readManagementProgress(getStorage).progress, progress, id);
    getStorage().setItem(MANAGEMENT_KEY, JSON.stringify(parseManagementProgress(merged)));
    adoptMerged(progress, merged);
    return true;
  } catch { return false; }
}
