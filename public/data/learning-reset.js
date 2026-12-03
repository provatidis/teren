import { LEARNING_COURSES, readLearningOverview } from './learning-overview.js';

const NOTE_KEY = 'teren-progress-reset-v1';
export const RESET_TOPICS = Object.freeze({ liquidity: 'liquidity', lending: 'lending', yield: 'yield trading' });

// What one reset covers: every lesson of the topic, and the page it starts again on.
export function topicLessons(topic) {
  const lessons = readLearningOverview(() => ({ getItem: () => null })).filter(lesson => lesson.topic === topic);
  return { count: lessons.length, first: lessons[0]?.route ?? null };
}

export const topicKeys = topic => LEARNING_COURSES.filter(course => course.topic === topic).map(course => course.key);

// Clears one topic's answers and done marks. The other topics, the bookmark,
// saved experiments, drafts and the sandbox each have their own keys and stay.
export function resetTopicProgress(topic, getStorage = () => globalThis.localStorage) {
  const keys = topicKeys(topic);
  if (!keys.length) return false;
  try {
    const storage = getStorage();
    for (const key of keys) storage.removeItem(key);
    return keys.every(key => storage.getItem(key) === null);
  } catch { return false; }
}

// The page reloads after a reset. This carries one line across that reload.
export function noteReset(topic, getStorage = () => globalThis.sessionStorage) {
  try { getStorage().setItem(NOTE_KEY, topic); } catch { /* The reset itself still stands. */ }
}

export function takeResetNote(getStorage = () => globalThis.sessionStorage) {
  try {
    const storage = getStorage(), topic = storage.getItem(NOTE_KEY);
    storage.removeItem(NOTE_KEY);
    return Object.hasOwn(RESET_TOPICS, topic) ? topic : null;
  } catch { return null; }
}
