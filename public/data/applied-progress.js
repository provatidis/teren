import { APPLIED_IDS, currentAppliedId } from '../lib/applied-lessons.js';
import { newChoiceSeed, validChoiceSeed } from '../lib/learning-choices.js';
import { mergeStoredProgress, adoptMerged } from './lesson-progress-merge.js';

export const APPLIED_KEY = 'passiko-applied-liquidity-v1';
// Raise a number when its question changes, so an answer to the old question
// is never shown under the new one. Finished lessons stay finished.
export const APPLIED_QUESTION_REVISIONS = Object.freeze({
  'fees-over-time': Object.freeze({ prediction: 2, application: 2 }),
  'claim-tokens': Object.freeze({ prediction: 1, application: 1 }),
  'period-vs-holding': Object.freeze({ prediction: 3, application: 4 }),
});
export const emptyAppliedProgress = () => ({ version: 1, completed: [], drafts: {} });
export const freshAppliedDraft = id => ({ prediction: '', application: '', revealed: false, checkpoint: null, choiceSeed: newChoiceSeed(),
  questionRevisions: { ...APPLIED_QUESTION_REVISIONS[id] } });
export function parseAppliedProgress(value) {
  const clean = emptyAppliedProgress();
  if (value?.version !== 1) return clean;
  const completed = Array.isArray(value.completed) ? value.completed.map(currentAppliedId) : [];
  clean.completed = APPLIED_IDS.filter(id => completed.includes(id));
  for (const id of APPLIED_IDS) {
    const draft = value.drafts?.[id];
    if (!draft || typeof draft !== 'object') continue;
    const revisions = APPLIED_QUESTION_REVISIONS[id];
    const current = key => (draft.questionRevisions?.[key] ?? 1) === revisions[key];
    const answer = key => current(key) && typeof draft[key] === 'string' && draft[key].length <= 24 ? draft[key] : '';
    clean.drafts[id] = {
      prediction: answer('prediction'), application: answer('application'),
      // An outcome revealed under an older question belongs to that question.
      revealed: draft.revealed === true && current('prediction'),
      checkpoint: Number.isInteger(draft.checkpoint) && draft.checkpoint >= 0 && draft.checkpoint < 32 ? draft.checkpoint : null,
      choiceSeed: validChoiceSeed(draft.choiceSeed) ? draft.choiceSeed : null, questionRevisions: { ...revisions },
    };
  }
  return clean;
}
export function readAppliedProgress(getStorage = () => globalThis.localStorage) {
  try { const raw = getStorage().getItem(APPLIED_KEY); return { progress: raw ? parseAppliedProgress(JSON.parse(raw)) : emptyAppliedProgress(), available: true }; }
  catch { return { progress: emptyAppliedProgress(), available: false }; }
}
export function saveAppliedProgress(progress, id, getStorage = () => globalThis.localStorage) {
  try {
    const merged = mergeStoredProgress(readAppliedProgress(getStorage).progress, progress, id);
    getStorage().setItem(APPLIED_KEY, JSON.stringify(parseAppliedProgress(merged)));
    adoptMerged(progress, merged);
    return true;
  } catch { return false; }
}
