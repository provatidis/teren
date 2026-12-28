import { saveExperimentLocation } from '../data/experiment-location.js';
import { readLiquidityDraft, saveLiquidityDraft } from '../data/liquidity-draft.js';
import { liquidityModel } from '../models/liquidity-models.js';
import { linkedLab, readSharedScenario } from './link-router.js';
import { followSetup, LINKED_SETUP } from './setup-address.js';

// Keeps a liquidity lab's setup for the reader: in this browser, behind Home's link, and in
// the address while it names a setup of this lab. Only a change is kept, so opening a
// section, someone's link or a lesson's example leaves the reader's own setup alone.
export function keepSetup({ model, hash, draft, status }) {
  const family = liquidityModel(model).family;
  const linked = () => linkedLab(location.hash) === family;
  let known, example;
  // Home's link and a reload name the setup this browser already has. A link leaves out where
  // the starting price came from, so the inputs decide.
  function isKept() {
    const inputs = JSON.stringify(draft()?.inputs);
    return (readLiquidityDraft()?.drafts ?? []).some(own => JSON.stringify(own.inputs) === inputs);
  }
  // An unreadable link opened nothing: the lab shows its default, and says so where the link lands.
  function fromLink() {
    try { return linked() && Boolean(readSharedScenario(location.hash)); } catch { return false; }
  }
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
  function opened({ kept = !linked() || isKept() } = {}) {
    known = hash();
    example = linked() && history.state?.terenLessonLab === family;
    status.textContent = example ? 'Lesson setup. Copy a link or save a named experiment to keep your changes.'
      : kept ? 'Working setup kept in this browser. Copy a link to keep or share it.' : fromLink() ? LINKED_SETUP : '';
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
