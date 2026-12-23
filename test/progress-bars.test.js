import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const folder = new URL('../public/styles/', import.meta.url);
const rules = readdirSync(folder).filter(name => name.endsWith('.css')).flatMap(name =>
  [...readFileSync(new URL(name, folder), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .map(([, selector, body]) => ({ name, selector: selector.trim(), body })));
const value = (body, property) => body.match(new RegExp('(?:^|;)\\s*' + property + '\\s*:\\s*([^;]+)'))?.[1].trim();

// Chromium and Safari colour the empty part of a bar through a part of its own. Firefox has no
// such part: it shows the element's own background, or its light default when there is none,
// so an empty bar looks full.
test('every progress bar and meter gives Firefox the same empty colour as the other browsers', () => {
  const tracks = rules.filter(rule => /::-webkit-(?:progress|meter)-bar$/.test(rule.selector));
  assert.ok(tracks.length >= 5, 'Found ' + tracks.length + ' bars.');
  for (const track of tracks) {
    const bar = track.selector.replace(/::-webkit-(?:progress|meter)-bar$/, '');
    const own = rules.find(rule => rule.selector === bar && rule.name === track.name);
    assert.ok(own, bar + ' has a rule of its own.');
    assert.equal(value(own.body, 'background'), value(track.body, 'background'), bar);
    assert.equal(value(own.body, 'appearance'), 'none', bar);
    assert.ok(rules.some(rule => rule.selector.startsWith(bar + '::-moz-')), bar + ' colours its filled part in Firefox.');
  }
});
