import { stylesReady } from './lib/app-startup.js';
import { initPageAccess } from './ui/page-access.js';

// The page carries its opening example in full, so it reads the same if a script cannot load. Its slider then stays off.
await stylesReady();
initPageAccess();
import('./ui/one-fall.js').then(({ initOneFall }) => initOneFall()).catch(error => {
  document.getElementById('fall-move').classList.add('is-still');
  console.error('The slider could not start.', error);
});
// Turned, a phone or a tablet keeps the line being read, as on Home.
import('./lib/reading-place.js').then(({ keepHomePlace }) => keepHomePlace()).catch(error => console.error('This page will not keep its place when turned.', error));
