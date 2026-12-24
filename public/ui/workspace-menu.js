const $ = id => document.getElementById(id);

// The liquidity lab's one menu: a row of tools under Experiment and a row under Inspect. The open tool is
// marked, and choosing one keeps the row in view. Narrow screens hold the last tools under More.
export function initWorkspaceMenu() {
  const experiment = $('experiment-tools'), inspect = $('inspect-tools');
  const more = $('more-tools-toggle'), list = $('more-tools');
  const links = [...document.querySelectorAll('.tool-menu [data-tool]')];
  const open = { workspace: 'experiment', lab: 'full', source: 'pool' };
  const swaps = {};
  let row = experiment, chosen = '';

  function closeList() {
    if (more.getAttribute('aria-expanded') !== 'true') return;
    if (list.contains(document.activeElement)) more.focus({ preventScroll: true });
    more.setAttribute('aria-expanded', 'false');
  }
  more.addEventListener('click', () => more.setAttribute('aria-expanded', String(more.getAttribute('aria-expanded') !== 'true')));
  // Safari does not focus a button that is clicked, so the key is heard anywhere on the page.
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeList(); });
  experiment.addEventListener('focusout', event => { if (event.relatedTarget && !experiment.contains(event.relatedTarget)) closeList(); });
  document.addEventListener('pointerdown', event => { if (!experiment.contains(event.target)) closeList(); });

  // Each controller reports what it opened: the workspace, the lab in Experiment or the source in Inspect.
  function mark(change) {
    Object.assign(open, change);
    const { workspace, lab, source } = open;
    const tool = { experiment: lab, inspect: source }[workspace] ?? workspace;
    const left = row;
    row = ['inspect', 'replay'].includes(workspace) ? inspect : experiment;
    const focusLeft = left !== row && left.contains(document.activeElement);
    experiment.hidden = row !== experiment;
    inspect.hidden = row !== inspect;
    for (const link of links) {
      if (link.dataset.tool === tool) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    if (focusLeft) row.querySelector('[aria-current]').focus({ preventScroll: true });
  }

  const reveal = () => requestAnimationFrame(() => row.scrollIntoView({ block: 'start', behavior: 'instant' }));
  function choose(event) {
    const link = event.target.closest('a');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    closeList();
    // Examples and Saved experiments are further down the page, and scroll to themselves.
    if (!link.dataset.tool) return;
    chosen = link.hash;
    const swap = swaps[link.dataset.tool];
    if (swap?.workspace === open.workspace || link.hash === location.hash) {
      event.preventDefault();
      swap?.change();
      reveal();
    } else {
      // Added now, this runs after the listeners that open the tool and scroll to it.
      window.addEventListener('hashchange', reveal, { once: true });
    }
  }
  window.addEventListener('hashchange', () => { if (location.hash !== chosen) chosen = ''; });
  experiment.addEventListener('click', choose);
  inspect.addEventListener('click', choose);

  return {
    mark, closeList,
    // Two tools of one workspace swap in place, so neither loses its setup or adds a step to Back.
    swap: (tool, workspace, change) => { swaps[tool] = { workspace, change }; },
    // A tool that scrolls to itself once its record is read keeps the row in view too, if it was chosen there.
    land: tool => (chosen && chosen === location.hash ? row : tool).scrollIntoView({ block: 'start', behavior: 'instant' }),
  };
}
