import { returnedToPlace } from './app-startup.js';

// A panel that reads its record after it has opened brings its reader to it once the record is there.
// By then they may have gone on: they scrolled, touched or pressed something since they asked. Or the
// page was loaded again and is taking them back to where they were. Then the page stays with them.
let inputs = 0;
for (const input of ['pointerdown', 'touchstart', 'wheel', 'keydown', 'click']) addEventListener(input, () => { inputs++; }, { capture: true, passive: true });

// Called when the record is asked for. The answer says, once it is there, whether to go to it.
export function lateLanding() {
  const asked = inputs, opening = document.getElementById('app-startup')?.dataset.state !== 'ready';
  return () => inputs === asked && !(opening && returnedToPlace());
}
