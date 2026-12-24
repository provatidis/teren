import { startPage } from './lib/app-startup.js';
await startPage(() => document.body.dataset.lesson ? import('./yield-learn-main.js') : import('./yield-learn-open.js'));
