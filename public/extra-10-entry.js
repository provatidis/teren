import { stylesReady } from './lib/app-startup.js';
import { initPageAccess } from './ui/page-access.js';

// The page carries its opening example in full, so it reads the same if a script cannot load. Its controls then stay off.
await stylesReady();
initPageAccess();
import('./ui/extra-ten.js').then(({ initExtraTen }) => initExtraTen()).catch(error => {
  document.getElementById('ten-move').classList.add('is-still');
  console.error('The slider could not start.', error);
});
// Turned, a phone or a tablet keeps the line being read, as on Home.
import('./lib/reading-place.js').then(({ keepHomePlace }) => keepHomePlace()).catch(error => console.error('This page will not keep its place when turned.', error));
