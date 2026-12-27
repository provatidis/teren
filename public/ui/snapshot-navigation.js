export function initSnapshotNavigation({ menu, activate = () => {} }) {
  const section = document.getElementById('pool-lab');
  const panels = { pool: document.getElementById('pool-source'), position: document.getElementById('position-lab') };
  let currentSource = 'position';
  // In the next frame every controller has started: see lab-navigation.js.
  const scrollToSection = () => requestAnimationFrame(() => section.scrollIntoView({ block: 'start', behavior: 'instant' }));
  function show(source) {
    for (const [key, panel] of Object.entries(panels)) panel.hidden = key !== source;
    menu.mark({ source });
  }
  for (const source of Object.keys(panels)) {
    menu.swap(source, 'inspect', () => {
      activate();
      currentSource = source;
      show(source);
      history.replaceState(null, '', location.pathname + location.search + (source === 'pool' ? '#pool-lab' : '#position-lab'));
    });
  }
  function restoreLocation(initial = false) {
    if (location.hash === '#inspect') {
      activate();
      show(currentSource);
    } else if (location.hash === '#position-lab' || location.hash === '#pool-lab') {
      activate();
      currentSource = location.hash === '#position-lab' ? 'position' : 'pool';
      show(currentSource);
      scrollToSection();
    } else if (initial) show('pool');
  }
  window.addEventListener('hashchange', () => restoreLocation());
  return {
    restoreLocation: () => restoreLocation(true),
    selectSource: (key, { scroll = false } = {}) => {
      activate();
      currentSource = key;
      show(key);
      if (scroll) scrollToSection();
    },
  };
}
