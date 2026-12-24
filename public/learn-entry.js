import { startPage } from './lib/app-startup.js';
// A lesson's own page names its lesson. learn.html names none: it opens one of those pages.
await startPage(() => document.body.dataset.lesson ? import('./learn-main.js') : import('./learn-open.js'));
