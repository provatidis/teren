import { startPage } from './lib/app-startup.js';
import { lessonFromLink } from './lib/lesson-pages.js';
// The lending lessons shared this page until 1.73.0. Their older links open the lesson's page.
await startPage(() => location.hash === '#learn' || lessonFromLink('lending.html', location.hash)
  ? import('./lending-open.js') : import('./lending-main.js'));
