// Saving from one tab must not undo what another tab saved. The stored copy is read
// again first. A lesson done in either copy stays done. Answers come from the stored
// copy, except for the lesson this tab is on, where this tab's are the newest.
// A reset is the one thing a merge would undo, so a tab reloads when another tab
// resets its topic: see ui/progress-reset.js.
export function mergeStoredProgress(stored, mine, id) {
  const own = mine.drafts ?? {}, done = Array.isArray(mine.completed) ? mine.completed : [];
  const drafts = { ...own, ...stored.drafts };
  if (own[id]) drafts[id] = own[id];
  return { ...mine, drafts, completed: [...new Set([...stored.completed, ...done])] };
}

// After a save the tab's own copy takes what the other tab had done.
export function adoptMerged(progress, merged) {
  progress.completed = merged.completed;
  progress.drafts = merged.drafts;
}

// Opening a lesson. The tab holds every lesson's answers as it last read or saved them. If the
// stored text has changed since, another tab has saved, and for a lesson only now being opened
// the stored answers are the newer ones. Without this the tab would show its old copy of that
// lesson and save it over the other tab's work. A tab on its own never takes the stored copy:
// the stored text is then the text it last saw, so what it holds is used as before.
const seen = new WeakMap();
const storedText = (key, getStorage) => { try { return getStorage().getItem(key); } catch { return null; } };
// After the page's first read and after each save, whether the save worked or not:
// what is stored now is what this tab has seen.
export function noteStored(progress, key, getStorage = () => globalThis.localStorage) {
  seen.set(progress, storedText(key, getStorage));
}
export const seenText = progress => seen.get(progress) ?? null;
export function takeStored(progress, key, read, getStorage = () => globalThis.localStorage) {
  const text = storedText(key, getStorage);
  if (seen.has(progress) && text === seen.get(progress)) return false;
  seen.set(progress, text);
  const stored = read();
  progress.drafts = { ...progress.drafts, ...stored.drafts };
  progress.completed = [...new Set([...stored.completed, ...(Array.isArray(progress.completed) ? progress.completed : [])])];
  return true;
}
