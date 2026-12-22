import { liquidityModel } from '../models/liquidity-models.js';
import { linkedLab } from '../lib/link-router.js';
import { readLiquidityDraft } from '../data/liquidity-draft.js';
import { readLearnReturn, saveLearnReturn, clearLearnReturn } from '../data/learn-return-drafts.js';

// The setups the labs open with: the ones this tab was left with for Learn or another topic,
// or else the reader's last ones in this browser. A lab whose setup the address names keeps it.
export function initLearnReturn({ fullRangeLab, rangeLab, navigation }) {
  const labs = { 'cp50-v1': fullRangeLab, 'cp50-v2': fullRangeLab, 'cl-range-v1': rangeLab, 'cl-range-v2': rangeLab };
  const own = readLiquidityDraft(), left = readLearnReturn().draft, linked = linkedLab(location.hash);
  const kept = (own?.drafts ?? []).map(draft => JSON.stringify(draft));
  const opening = new Map([...(own?.drafts ?? []), ...(left?.drafts ?? [])].map(draft => [liquidityModel(draft.model).family, draft]));
  for (const [family, draft] of opening) if (family !== linked) labs[draft.model].restoreExperimentDraft(draft, { kept: kept.includes(JSON.stringify(draft)) });
  if (opening.size && !linked) navigation.selectLab(liquidityModel((left ?? own).activeModel).family, { updateURL: false, scroll: false, reveal: false });
  if (left) clearLearnReturn();
  window.addEventListener('pageshow', event => {
    if (event.persisted && readLearnReturn().status === 'ready') clearLearnReturn();
  });
  document.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === '_blank') return;
    const url = new URL(link.href), learn = new URL('learn.html', location.href);
    const home = new URL('./', location.href);
    const lending = new URL('lending.html', location.href);
    const yieldLab = new URL('yield.html', location.href);
    const yieldInspect = new URL('yield-inspect.html', location.href);
    if (url.origin !== learn.origin || ![learn.pathname, lending.pathname, yieldLab.pathname, yieldInspect.pathname, home.pathname, home.pathname + 'index.html'].includes(url.pathname)) return;
    // Back restores the lesson from its history entry. Entering the lab afresh
    // should open the reader's last personal setup, in the lab where they left it.
    const selected = navigation.getSelectedLab() === 'range' ? 'cl-range-v2' : 'cp50-v2';
    if (labs[selected].isLessonExample()) return;
    const drafts = [...new Set(Object.values(labs))].filter(lab => !lab.isLessonExample()).map(lab => lab.getExperimentDraft()).filter(Boolean);
    if (drafts.length) {
      const activeModel = drafts.some(draft => draft.model === selected) ? selected : drafts[0].model;
      saveLearnReturn({ version: 1, activeModel, drafts });
    }
  });
}
