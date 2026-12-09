// Where a lab keeps its working setup. It is kept in this browser, so a new tab or a
// later visit starts from it. Until 1.72.28 the single loan and the borrowing loop kept
// theirs in the tab: a tab that was open across that release still finds its copy.
export function draftStorage(getLocal = () => globalThis.localStorage, getSession = () => globalThis.sessionStorage) {
  const local = getLocal();
  return {
    getItem(key) {
      const value = local.getItem(key);
      if (value !== null) return value;
      try { return getSession().getItem(key); } catch { return null; }
    },
    setItem(key, value) { local.setItem(key, value); },
  };
}
