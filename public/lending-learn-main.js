import { initPageAccess } from './ui/page-access.js';
import { initMotion } from './ui/motion.js';
import { initLendingLearning } from './ui/lending-learning.js';
import { initProgressReset } from './ui/progress-reset.js';
import { cameFromLending } from './lib/lesson-visit.js';
import { forgetLendingReturn, readLendingReturn } from './data/lending-return.js';

initPageAccess();
initMotion();
const { chapter } = initLendingLearning();
initProgressReset();

// Experiment leads back to the lab the reader came from, with its setup. Each visit keeps its
// own way back, also after Back or a reload. Without one it is the lab this chapter is about.
const visited = history.state !== null && 'terenLendingReturn' in history.state;
if (!visited && !cameFromLending()) forgetLendingReturn();
const back = visited ? history.state.terenLendingReturn : readLendingReturn();
history.replaceState({ ...history.state, terenLendingReturn: back }, '');
document.getElementById('lending-nav-experiment').href = 'lending.html' + (back?.address ?? { essentials: '#experiment', loops: '#loops', lst: '#lst-loops' }[chapter]);
