import { validateLearnReturn } from './learn-return-drafts.js';
import { liquidityModel } from '../models/liquidity-models.js';

// The last setup the reader made in each liquidity lab, kept in this browser. It has the
// form of the drafts a tab carries to Learn and back.
export const LIQUIDITY_DRAFT_KEY = 'teren-liquidity-draft-v1';

export function readLiquidityDraft(getStorage = () => globalThis.localStorage) {
  try {
    const text = getStorage().getItem(LIQUIDITY_DRAFT_KEY);
    return text ? validateLearnReturn(JSON.parse(text)) : null;
  } catch { return null; }
}

// Saves one lab's setup and leaves the other lab's as it was.
export function saveLiquidityDraft(draft, getStorage = () => globalThis.localStorage) {
  try {
    const family = liquidityModel(draft.model).family;
    const others = (readLiquidityDraft(getStorage)?.drafts ?? []).filter(item => liquidityModel(item.model).family !== family);
    const record = validateLearnReturn({ version: 1, activeModel: draft.model, drafts: [...others, draft] });
    getStorage().setItem(LIQUIDITY_DRAFT_KEY, JSON.stringify(record));
    return true;
  } catch { return false; }
}
