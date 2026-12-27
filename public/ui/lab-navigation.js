import { liquidityModel, isRangeModel } from '../models/liquidity-models.js';

export function initLabNavigation({ menu, activate = () => {} }) {
  const labs = {
    full: { panel: document.getElementById('lp-lab'), model: 'cp50-v1' },
    range: { panel: document.getElementById('range-lab'), model: 'cl-range-v1' },
  };

  let selectedLab = 'full';

  function selectLab(mode, { updateURL = true, scroll = false, immediate = false, reveal = true } = {}) {
    if (!Object.hasOwn(labs, mode)) throw new Error('Choose a supported liquidity lab.');
    if (reveal) activate();
    selectedLab = mode;
    for (const [key, lab] of Object.entries(labs)) lab.panel.hidden = key !== mode;
    menu.mark({ lab: mode });
    if (updateURL) {
      const model = new URLSearchParams(location.hash.replace(/^#/, '')).get('scenario');
      if (liquidityModel(model)?.family !== mode) history.replaceState(null, '', location.pathname + location.search + '#' + labs[mode].panel.id);
    }
    if (scroll) {
      const performScroll = () => labs[mode].panel.scrollIntoView({
        block: 'start', behavior: immediate || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
      // Pool restoration and other controllers can change the height above a lab. They all start in one
      // go with this one, so the next frame comes after them. DOMContentLoaded has often passed by then:
      // waiting for it left a linked setup at the top of the page.
      requestAnimationFrame(performScroll);
    }
  }

  for (const mode of Object.keys(labs)) menu.swap(mode, 'experiment', () => selectLab(mode));
  function fromLocation(initial = false) {
    const params = new URLSearchParams(location.hash.replace(/^#/, ''));
    if (params.has('scenario')) {
      selectLab(isRangeModel(params.get('scenario')) ? 'range' : 'full', { updateURL: false, scroll: true, immediate: true });
    } else if (location.hash === '#range-lab' || location.hash === '#lp-lab') {
      selectLab(location.hash === '#range-lab' ? 'range' : 'full', { updateURL: false, scroll: true, immediate: true });
    } else if (initial) selectLab(selectedLab, { updateURL: false, reveal: false });
  }
  window.addEventListener('hashchange', () => fromLocation());

  return { selectLab, getSelectedLab: () => selectedLab, restoreLocation: () => fromLocation(true) };
}
