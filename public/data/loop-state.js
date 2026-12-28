import { LOOP_DEFAULTS, LOOP_LIMITS, validateLoop } from '../models/borrowing-loop-v1.js';
import { draftStorage } from './draft-storage.js';
import { keepInTab } from './tab-storage.js';
import { parseLendingProgress } from './lending-state.js';
import { validReferenceRounds, validReferenceBorrowPercent } from '../models/loop-comparison.js';
import { LIQUIDATION_LIMITS, validateLiquidation } from '../models/single-liquidation-v1.js';
import { mergeStoredProgress, adoptMerged } from './lesson-progress-merge.js';

export const LOOP_DRAFT_KEY = 'teren-loop-draft-v1';
export const LOOP_LEARNING_KEY = 'teren-loop-learning-v1';
export const LOOP_LESSON_IDS = ['build', 'stress', 'unwind'];
// Raise a number when its question changes: the saved answer to the old question
// is cleared, and a finished lesson stays finished.
export const LOOP_QUESTION_REVISIONS = Object.freeze({
  build: Object.freeze({ application: 1 }),
  stress: Object.freeze({ prediction: 1, application: 3 }),
  unwind: Object.freeze({ prediction: 2, application: 3 }),
});
const CHAPTER_KEY = 'teren-lending-chapter-v1';

export function readLoopDraft(getStorage = draftStorage) {
  try {
    const raw = getStorage().getItem(LOOP_DRAFT_KEY);
    if (!raw) return { input: { ...LOOP_DEFAULTS }, comparisonRounds: null, status: 'empty' };
    const saved = JSON.parse(raw);
    if (saved.version !== 1 || Object.keys(validateLoop(saved.input)).length) throw new Error('Unsupported draft');
    if (saved.liquidation != null && Object.keys(validateLiquidation(saved.liquidation)).length) throw new Error('Unsupported event');
    return {
      input: Object.fromEntries([...Object.keys(LOOP_LIMITS), 'interestMode'].map(key => [key, saved.input[key]])),
      comparisonRounds: validReferenceRounds(saved.comparisonRounds) ? saved.comparisonRounds : null,
      ...(saved.liquidation == null ? {} : { liquidation: Object.fromEntries(Object.keys(LIQUIDATION_LIMITS).map(key => [key, saved.liquidation[key]])) }),
      ...(validReferenceRounds(saved.comparisonRounds) && validReferenceBorrowPercent(saved.comparisonBorrowPercent, saved.input.maxLTV)
        ? { comparisonBorrowPercent: saved.comparisonBorrowPercent } : {}),
      status: 'ready',
    };
  } catch { return { input: { ...LOOP_DEFAULTS }, comparisonRounds: null, status: 'unavailable' }; }
}

export function saveLoopDraft(input, getStorage = draftStorage, comparisonRounds = null, comparisonBorrowPercent = null, liquidation = null) {
  if (Object.keys(validateLoop(input)).length || (comparisonRounds !== null && !validReferenceRounds(comparisonRounds))) return false;
  if (comparisonBorrowPercent !== null && (comparisonRounds === null || !validReferenceBorrowPercent(comparisonBorrowPercent, input.maxLTV))) return false;
  if (liquidation !== null && Object.keys(validateLiquidation(liquidation)).length) return false;
  try { getStorage().setItem(LOOP_DRAFT_KEY, JSON.stringify({ version: 1, input, comparisonRounds,
    ...(comparisonBorrowPercent === null ? {} : { comparisonBorrowPercent }),
    ...(liquidation === null ? {} : { liquidation }) })); return true; }
  catch { return false; }
}

export function readLoopProgress(getStorage = () => globalThis.localStorage) {
  try { return { progress: parseLendingProgress(JSON.parse(getStorage().getItem(LOOP_LEARNING_KEY)), LOOP_LESSON_IDS, LOOP_QUESTION_REVISIONS), available: true }; }
  catch { return { progress: parseLendingProgress(null, LOOP_LESSON_IDS, LOOP_QUESTION_REVISIONS), available: false }; }
}

export function saveLoopProgress(progress, id, getStorage = () => globalThis.localStorage) {
  try {
    const merged = mergeStoredProgress(readLoopProgress(getStorage).progress, progress, id);
    getStorage().setItem(LOOP_LEARNING_KEY, JSON.stringify(parseLendingProgress(merged, LOOP_LESSON_IDS, LOOP_QUESTION_REVISIONS)));
    adoptMerged(progress, merged);
    return true;
  } catch { return false; }
}

export function readLendingChapter(getStorage = () => globalThis.sessionStorage) {
  try {
    const chapter = getStorage().getItem(CHAPTER_KEY);
    return ['loops', 'lst'].includes(chapter) ? chapter : 'essentials';
  }
  catch { return 'essentials'; }
}

export function saveLendingChapter(chapter, getStorage = () => globalThis.sessionStorage) {
  try { keepInTab(getStorage(), CHAPTER_KEY, ['loops', 'lst'].includes(chapter) ? chapter : 'essentials'); return true; }
  catch { return false; }
}
