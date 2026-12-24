import { LEARNING_ROUTES } from '../lib/entry-links.js';

const KEY = 'teren-learning-location-v1', TOPICS_KEY = 'teren-learning-topics-v1';
const pageOf = route => route.split('#')[0];
const readTopics = storage => { try { return JSON.parse(storage.getItem(TOPICS_KEY)) ?? {}; } catch { return {}; } };

// A small navigation bookmark, independent of answers, completion and drafts: the lesson last
// opened, for Home, and the one last opened in each topic, for Learn.
export function saveLearningLocation(route, getStorage = () => globalThis.localStorage) {
  if (!Object.hasOwn(LEARNING_ROUTES, route)) return false;
  try {
    const storage = getStorage();
    storage.setItem(KEY, route);
    storage.setItem(TOPICS_KEY, JSON.stringify({ ...readTopics(storage), [pageOf(route)]: route }));
    return true;
  }
  catch { return false; }
}

export function readLearningLocation(getStorage = () => globalThis.localStorage) {
  try {
    const route = getStorage().getItem(KEY);
    return Object.hasOwn(LEARNING_ROUTES, route) ? { route, title: LEARNING_ROUTES[route] } : null;
  } catch { return null; }
}

// page: learn.html, lending.html or yield-learn.html. A browser that has only the one bookmark
// from before each topic had its own uses that, when it is in this topic.
export function readTopicLocation(page, getStorage = () => globalThis.localStorage) {
  try {
    const storage = getStorage();
    return [readTopics(storage)[page], storage.getItem(KEY)].find(route => Object.hasOwn(LEARNING_ROUTES, route) && pageOf(route) === page) ?? null;
  } catch { return null; }
}
