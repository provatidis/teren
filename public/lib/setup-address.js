// An address that names a setup follows the reader's edits. Otherwise a reload or Back
// reads the old setup out of it and puts it over the one they made. Browsers may refuse a
// page that rewrites its address too often, as a long drag can: then the last setup is
// written a moment later.
let retry = 0;
export function followSetup(hash) {
  clearTimeout(retry);
  const from = location.hash;
  try { history.replaceState(history.state, '', hash); }
  catch { retry = setTimeout(() => { if (location.hash === from) followSetup(hash); }, 1000); }
}
