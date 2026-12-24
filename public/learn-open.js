import { openLesson } from './lib/lesson-visit.js';
import { readTopicLocation } from './data/learning-location.js';
import { readProgress } from './data/learning-progress.js';
await openLesson('learn.html', () => readTopicLocation('learn.html') ?? 'learn.html#lesson=' + readProgress().progress.lastLesson);
