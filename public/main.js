import { initLearnReturn } from './ui/learn-return.js';
import { initPositionPeriod } from './ui/position-period.js';
import { initMatchedComparison } from './ui/matched-comparison.js';
import { initRangeFeeFlow } from './ui/range-fee-flow.js';
import { initFeeMechanics } from './ui/fee-mechanics.js';
import { initWidthComparison } from './ui/width-comparison.js';
import { initWorkspaceMenu } from './ui/workspace-menu.js';
import { initWorkspaces } from './ui/workspaces.js';
import { initPositionFees } from './ui/position-fees.js';
import { initExamples } from './ui/examples.js';
import { initPageAccess } from './ui/page-access.js';
import { initMotion } from './ui/motion.js';
import { initPositionSnapshots } from './ui/positions.js';
import { initSnapshotNavigation } from './ui/snapshot-navigation.js';
import { initSandbox } from './ui/sandbox.js';
import { initLessonArrival } from './ui/lesson-arrival.js';
import { initLabNavigation } from './ui/lab-navigation.js';
import { initFullRangeLab } from './ui/full-range.js';
import { markMoreSettings } from './lib/more-settings.js';
import { initRangeLab } from './ui/range.js';
import { initPoolSnapshots } from './ui/pools.js';
import { initSavedExperiments } from './ui/saved-experiments.js';
import { initNumberFields } from './lib/number-field.js';
import { keepLabPlace } from './lib/reading-place.js';

// Compose controllers explicitly. Data adapters and calculation models never initialize UI.
const arrival = initLessonArrival();
initNumberFields();
const pageAccess = initPageAccess();
initMotion();
const menu = initWorkspaceMenu();
const workspaces = initWorkspaces({ menu });
const navigation = initLabNavigation({ menu, activate: () => { workspaces.select('experiment'); pageAccess.refreshOffsets(); } });
const snapshots = initSnapshotNavigation({ menu, activate: () => workspaces.select('inspect') });
initSandbox({ arrival });
const fullRangeLab = initFullRangeLab({ navigation, arrival });
for (const id of ['scenario-controls', 'cl-setup-details']) markMoreSettings(document.getElementById(id));
const rangeLab = initRangeLab({ navigation, arrival });
initLearnReturn({ fullRangeLab, rangeLab, navigation });
initPoolSnapshots({ fullRangeLab, rangeLab });
const positionFees = initPositionFees();
const positionSnapshots = initPositionSnapshots({ rangeLab, positionFees });
snapshots.restoreLocation();
navigation.restoreLocation();
initExamples({
  positionSnapshots, snapshotNavigation: snapshots,
  restoreScenario: () => { fullRangeLab.restoreLocation(); rangeLab.restoreLocation(); navigation.restoreLocation(); },
});
initSavedExperiments({ labs: { 'cp50-v1': fullRangeLab, 'cp50-v2': fullRangeLab, 'cl-range-v1': rangeLab, 'cl-range-v2': rangeLab } });
initPositionPeriod({ rangeLab, menu });
initMatchedComparison({ rangeLab });
let widthComparison;
const feeFlow = initRangeFeeFlow({ rangeLab,
  onChange: () => widthComparison.saveFees(), onStartingPrice: () => widthComparison.atStartingPrice() });
widthComparison = initWidthComparison({ rangeLab, feeFlow, arrival });
initFeeMechanics();

workspaces.restoreLocation();
keepLabPlace();
