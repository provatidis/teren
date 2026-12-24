import { cameFromLending, openLesson } from './lib/lesson-visit.js';
import { forgetLendingReturn } from './data/lending-return.js';
import { readLendingProgress } from './data/lending-state.js';
import { readLoopProgress, readLendingChapter } from './data/loop-state.js';
if (!cameFromLending()) forgetLendingReturn();
// The chapter this tab was last in, at its last lesson. The wstETH chapter has one lesson.
await openLesson('lending.html', () => ({
  essentials: () => 'lending.html#lesson=' + readLendingProgress().progress.currentLesson,
  loops: () => 'lending.html#loop-lesson=' + readLoopProgress().progress.currentLesson,
  lst: () => 'lending.html#lst-lesson=discount',
})[readLendingChapter()]());
