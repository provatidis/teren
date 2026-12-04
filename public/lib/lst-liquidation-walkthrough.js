import { formatTokenQuantity } from './format.js';
import { sceneNode as node } from './lesson-scene.js';

function positionTable(id, scenario) {
  const table = node('table', undefined, 'liquidation-ledger');
  table.id = id;
  table.append(node('caption', 'Your balances with a ' + scenario.input.bonus + '% liquidation bonus', 'sr-only'));
  const header = table.createTHead().insertRow();
  for (const label of ['Your position', 'Before', 'After']) {
    const cell = node('th', label);
    cell.scope = 'col';
    header.append(cell);
  }
  const body = table.createTBody();
  const before = scenario.result.end, after = scenario.result.liquidation.remaining;
  for (const [id, label, unit, key] of [
    ['collateral', 'Collateral', 'wstETH', 'collateral'],
    ['debt', 'Debt', 'WETH', 'debt'],
    ['equity', 'Value minus debt', 'WETH', 'net'],
  ]) {
    const row = body.insertRow();
    row.dataset.balance = id;
    const heading = node('th', label);
    heading.scope = 'row';
    heading.append(' ', node('small', unit));
    row.append(heading);
    const digits = key === 'collateral' ? 4 : 5;
    for (const balance of [before, after]) row.insertCell().textContent = formatTokenQuantity(balance[key], digits);
  }
  return table;
}

// One optional event, told once: what moves, the balances before and after,
// and what the bonus costs. The lab is where the bonus can be changed.
export function liquidationWalkthrough(copy, scenario) {
  const details = node('details', undefined, 'liquidation-walk');
  details.id = 'lst-liquidation-walkthrough';
  details.append(node('summary', copy.summary), node('p', copy.intro));
  const transfers = node('dl', undefined, 'liquidation-transfers');
  for (const [label, amount] of copy.transfers) {
    const row = node('div');
    row.append(node('dt', label), node('dd', amount));
    transfers.append(row);
  }
  const link = node('a', copy.link, 'learn-explore');
  Object.assign(link, { id: 'lst-liquidation-lab', href: scenario.href, target: '_blank', rel: 'noopener noreferrer' });
  details.append(transfers, positionTable('lst-liquidation-ledger', scenario), node('p', copy.note), link);
  return details;
}
