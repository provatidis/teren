import { workspaceFromHash } from '../lib/workspace-links.js';

export function initWorkspaces({ menu }) {
  const panels = Object.fromEntries(['experiment', 'inspect', 'mechanics', 'replay', 'width'].map(key => [key, document.getElementById(key + '-workspace')]));
  const title = document.getElementById('workspace-title');
  const entry = document.getElementById('experiment-entry') || document.querySelector('.intro-actions, .intro-range-link');
  const copy = {
    experiment: ['HYPOTHETICAL MODELS', 'Liquidity lab', 'Change price, range or fees. Compare with holding.'],
    width: ['HYPOTHETICAL MODEL · UNISWAP V3-STYLE', 'Compare range widths', 'Keep the starting capital and token mix the same. Change only the width.'],
    inspect: ['RECORDED SNAPSHOTS', 'Inspect a pool or position', 'Read principal and fee accounting at one recorded Ethereum block.'],
    replay: ['UNISWAP V3 · CHECKED AT CAPTURE', 'Replay a fixed-range position', 'Follow principal, earned fees and holding through a recorded period.'],
    mechanics: ['UNISWAP V2-STYLE · VIRTUAL POOL', 'Explore pool mechanics', 'Swap, deposit and withdraw virtual tokens. Follow the changing reserves.'],
  };
  function select(key) {
    if (!Object.hasOwn(panels, key)) throw new Error('Choose a supported workspace.');
    const focusWasHidden = Object.entries(panels).some(([name, panel]) => name !== key && panel.contains(document.activeElement));
    for (const [name, panel] of Object.entries(panels)) panel.hidden = name !== key;
    document.getElementById('workspace-intro').dataset.workspace = key;
    document.getElementById('workspace-eyebrow').textContent = copy[key][0];
    title.textContent = copy[key][1];
    document.getElementById('workspace-subtitle').textContent = copy[key][2];
    // The tab says which mode it holds, as the lending and yield pages do.
    document.title = (['inspect', 'replay'].includes(key) ? 'Inspect liquidity' : 'Liquidity lab') + ' · Teren';
    if (key === 'replay' && location.hash === '#fee-comparison') {
      title.textContent = 'Compare recorded fee income';
      document.getElementById('workspace-subtitle').textContent = 'Two real ranges, the same pool and the same week.';
    }
    if (entry) entry.hidden = key !== 'experiment';
    for (const name of ['experiment', 'inspect']) {
      const link = document.getElementById('nav-' + name);
      if (key === name || (name === 'experiment' && ['mechanics', 'width'].includes(key)) || (name === 'inspect' && key === 'replay')) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    document.getElementById('topic-yield').href = ['inspect', 'replay'].includes(key) ? 'yield-inspect.html' : 'yield.html';
    menu.mark({ workspace: key });
    if (focusWasHidden) title.focus({ preventScroll: true });
  }
  function restoreLocation() {
    const key = workspaceFromHash(location.hash);
    menu.closeList();
    select(key);
    if (['#experiment', '#inspect'].includes(location.hash)) {
      const scroll = () => requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scroll, { once: true });
      else scroll();
    } else if (['mechanics', 'replay', 'width'].includes(key)) {
      const requestedHash = location.hash;
      const feeMechanics = requestedHash === '#fee-mechanics';
      const target = feeMechanics ? 'fee-mechanics' : key === 'width' ? 'compare-widths'
        : key === 'mechanics' ? 'swap-sandbox' : requestedHash === '#fee-comparison' ? 'fee-comparison' : 'historical-case';
      const scroll = () => requestAnimationFrame(() => {
        if (location.hash !== requestedHash) return;
        const destination = document.getElementById(target);
        if (feeMechanics) {
          destination.open = true;
          destination.querySelector('summary').focus({ preventScroll: true });
        }
        destination.scrollIntoView({ block: 'start', behavior: 'instant' });
      });
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scroll, { once: true });
      else scroll();
    }
  }
  window.addEventListener('hashchange', restoreLocation);
  // Clicking an unchanged fragment should still reveal its workspace after a handoff.
  document.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === '_blank') return;
    const url = new URL(link.href);
    if (url.origin === location.origin && url.pathname === location.pathname && url.hash) {
      if (['#experiment', '#inspect'].includes(url.hash)) {
        // Commit primary routes before changing layout or moving focus. Touch
        // navigation must not depend on the browser's later anchor default action.
        event.preventDefault();
        if (url.hash !== location.hash) location.hash = url.hash;
        restoreLocation();
      } else if (url.hash === '#fee-mechanics' && url.hash === location.hash) {
        event.preventDefault();
        restoreLocation();
      } else select(workspaceFromHash(url.hash));
    }
  });
  restoreLocation();
  return { select, restoreLocation };
}
