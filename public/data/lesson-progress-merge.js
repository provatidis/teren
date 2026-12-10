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
