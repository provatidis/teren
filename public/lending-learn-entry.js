import { startPage } from './lib/app-startup.js';
await startPage(() => document.body.dataset.lesson ? import('./lending-learn-main.js') : import('./lending-open.js'));
