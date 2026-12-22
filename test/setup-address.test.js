import test from 'node:test';
import assert from 'node:assert/strict';
import { followSetup } from '../public/lib/setup-address.js';

function page(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const events = new EventTarget(), dataset = {}, writes = [];
  globalThis.document = { documentElement: { dataset } };
  globalThis.addEventListener = events.addEventListener.bind(events);
  globalThis.removeEventListener = events.removeEventListener.bind(events);
  globalThis.location = { hash: '#loan=old' };
  globalThis.history = {
    state: { terenLendingView: 'loan' },
    replaceState(state, title, hash) { writes.push([state, hash]); location.hash = hash; },
  };
  t.after(() => {
    for (const key of ['location', 'history', 'document', 'addEventListener', 'removeEventListener']) delete globalThis[key];
  });
  return { events, dataset, writes };
}

test('a long slider drag commits its final setup on release and leaves other edits immediate', t => {
  const { events, dataset, writes } = page(t);
  dataset.scrubbing = 'true';
  for (let i = 1; i <= 320; i++) {
    followSetup('#loan=' + i);
    t.mock.timers.tick(16);
  }
  delete dataset.scrubbing;
  events.dispatchEvent(new Event('pointerup'));
  assert.deepEqual(writes, [[{ terenLendingView: 'loan' }, '#loan=320']]);
  for (let i = 1; i <= 12; i++) {
    followSetup('#loan=' + i);
    assert.equal(location.hash, '#loan=' + i);
  }
  t.mock.timers.tick(1000);
  assert.equal(writes.length, 13);
});

test('a missed release saves a paused edit but never overwrites a different route', t => {
  const { dataset } = page(t);
  dataset.scrubbing = 'true';
  followSetup('#loan=paused');
  t.mock.timers.tick(500);
  assert.equal(location.hash, '#loan=paused');
  followSetup('#loan=more');
  location.hash = '#learn';
  t.mock.timers.tick(500);
  assert.equal(location.hash, '#learn');
});

test('a silently ignored history update retries only the last edit and stops on navigation', t => {
  const { writes } = page(t);
  const accept = history.replaceState;
  history.replaceState = () => {};
  followSetup('#loan=first');
  followSetup('#loan=last');
  history.replaceState = accept;
  t.mock.timers.tick(1000);
  assert.equal(location.hash, '#loan=last');
  history.replaceState = () => {};
  followSetup('#loan=late');
  history.replaceState = accept;
  location.hash = '#learn';
  t.mock.timers.tick(1000);
  assert.equal(writes.length, 1);
});
