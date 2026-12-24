import { openLesson } from './lib/lesson-visit.js';
import { readTopicLocation } from './data/learning-location.js';
await openLesson('yield-learn.html', () => readTopicLocation('yield-learn.html') ?? 'yield-learn.html#lesson=split');
