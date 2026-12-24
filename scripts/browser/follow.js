// Activates something that leads to another page, and waits until that page has started.
// Back can bring a page out of the browser's memory with the mark it left with still set, so the mark goes then.
export const left = error => /Execution context was destroyed|Cannot find context with specified id|Inspected target navigated or closed/.test(error.message);
export async function follow(evaluate, action) {
  await evaluate("window.checkIsLeaving = true; addEventListener('pageshow', event => { if (event.persisted) window.checkIsLeaving = false; }, { once: true })");
  // The page can be gone before it has answered.
  await evaluate(action).catch(error => { if (!left(error)) throw error; });
  for (let tries = 0; tries < 500; tries++) {
    await new Promise(resolve => setTimeout(resolve, 20));
    try {
      const state = await evaluate("window.checkIsLeaving || document.readyState !== 'complete' ? 'leaving' : document.getElementById('app-startup')?.dataset.state ?? 'ready'");
      if (state === 'failed') throw new Error('The page did not start after ' + action);
      if (state !== 'ready') continue;
      await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
      return;
    } catch (error) {
      if (!left(error)) throw error;
    }
  }
  throw new Error('No page opened after ' + action);
}
