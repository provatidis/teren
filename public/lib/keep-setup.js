import { saveExperimentLocation } from '../data/experiment-location.js';
import { saveLiquidityDraft } from '../data/liquidity-draft.js';
import { liquidityModel } from '../models/liquidity-models.js';
import { linkedLab } from './link-router.js';
import { followSetup } from './setup-address.js';

// Keeps a liquidity lab's setup for the reader: in this browser, behind Home's link, and in
// the address while it names a setup of this lab. Only a change is kept, so opening a
// section, someone's link or a lesson's example leaves the reader's own setup alone.
export function keepSetup({ model, hash, draft, status }) {
  const family = liquidityModel(model).family;
  const linked = () => linkedLab(location.hash) === family;
  let known, example;
  function keep() {
    known = hash();
    if (!known) return;
    if (linked()) followSetup(known);
    if (example) return;
    saveExperimentLocation(model, known);
    status.textContent = saveLiquidityDraft(draft()) ? 'Working setup kept in this browser. Copy a link to keep or share it.'
      : 'Browser saving is unavailable. Copy a setup link to keep this setup.';
  }
  // The setup on screen was opened, not made here. kept: it is the one this browser has.
  function opened({ kept = !linked() } = {}) {
    known = hash();
    example = linked() && history.state?.terenLessonLab === family;
    status.textContent = example ? 'Lesson setup. Copy a link or save a named experiment to keep your changes.'
      : !kept ? '' : 'Working setup kept in this browser. Copy a link to keep or share it.';
  }
  opened();
  return {
    opened,
    isLessonExample: () => example,
    changed() { if (hash() && hash() !== known) keep(); },
    // A named experiment or a snapshot the reader applied is theirs, also in a lesson's tab.
    own() { example = false; keep(); },
  };
}
