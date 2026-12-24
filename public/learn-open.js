import { openLesson } from './lib/lesson-visit.js';
import { readProgress } from './data/learning-progress.js';
await openLesson('learn.html', () => 'learn.html#lesson=' + readProgress().progress.lastLesson);
