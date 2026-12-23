import test from 'node:test';
import assert from 'node:assert/strict';
import { startPage } from '../public/lib/app-startup.js';

// A page whose stylesheet is `loading`, `ready` or `failed` before the script starts.
function page(state, readyState = 'interactive') {
  const link = Object.assign(new EventTarget(), { sheet: state === 'ready' ? {} : null });
  const view = new EventTarget(), parts = {}, steps = [];
  const part = id => parts[id] ??= { hidden: true, inert: true, dataset: {}, addEventListener() {} };
  const names = ['document', 'addEventListener', 'location', 'scrollY', 'sessionStorage'];
  const saved = names.map(name => Object.getOwnPropertyDescriptor(globalThis, name));
  const values = {
    document: { readyState, getElementById: part, querySelectorAll: () => [link] },
    addEventListener: view.addEventListener.bind(view),
    location: { pathname: '/learn.html', search: '', hash: '' }, scrollY: 0,
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  };
  names.forEach(name => Object.defineProperty(globalThis, name, { value: values[name], configurable: true, writable: true }));
  return {
    link, view, steps, part, load: async () => { steps.push('page starts'); },
    restore: () => names.forEach((name, index) => saved[index] ? Object.defineProperty(globalThis, name, saved[index]) : delete globalThis[name]),
  };
}
const pause = () => new Promise(resolve => setTimeout(resolve, 5));

test('a page waits for its stylesheet, so nothing is measured before it has a style', async () => {
  for (const event of ['load', 'error']) {
    const fake = page('loading');
    try {
      const started = startPage(fake.load);
      await pause();
      assert.deepEqual(fake.steps, [], 'Safari runs the module while the stylesheet is still on its way.');
      fake.link.dispatchEvent(new Event(event));
      await started;
      assert.deepEqual(fake.steps, ['page starts']);
      assert.equal(fake.part('app-startup').dataset.state, 'ready');
    } finally { fake.restore(); }
  }
});

test('a stylesheet that is ready, or that failed earlier, never holds the page back', async () => {
  for (const [state, readyState] of [['ready', 'interactive'], ['failed', 'complete']]) {
    const fake = page(state, readyState);
    try { await startPage(fake.load); assert.deepEqual(fake.steps, ['page starts'], state); } finally { fake.restore(); }
  }
  const fake = page('failed');
  try {
    const started = startPage(fake.load);
    fake.view.dispatchEvent(new Event('load'));
    await started;
    assert.deepEqual(fake.steps, ['page starts'], 'The end of page loading is the latest a page starts.');
  } finally { fake.restore(); }
});
