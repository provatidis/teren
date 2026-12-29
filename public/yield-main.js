import { initPageAccess } from './ui/page-access.js';
import { initMotion } from './ui/motion.js';
import { initSplitYield } from './ui/split-yield.js';
import { initNumberFields } from './lib/number-field.js';
import { keepLabPlace } from './lib/reading-place.js';

initNumberFields();
initPageAccess();
initMotion();
initSplitYield();
keepLabPlace();
