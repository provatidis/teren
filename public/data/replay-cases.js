// Bundled records, ordered from a baseline through range crossings to a daily week.
export const REPLAY_CASES = Object.freeze([
  { id: 'in-range', title: '01 · Stays in range', hash: '#historical-case', file: 'uniswap-v3-position-period.json',
    detail: 'Separate principal, earned fee tokens and holding.' },
  { id: 'range-return', title: '02 · Exit and return', hash: '#historical-case=range-return', file: 'uniswap-v3-position-range-return.json',
    detail: 'Add time outside, fee pauses and a sampled return.' },
  { id: 'one-week', title: '03 · One week', hash: '#historical-case=one-week', file: 'uniswap-v3-position-week.json', daily: true,
    detail: 'Follow seven daily intervals. Compare elapsed time with the fee tokens actually earned.' },
]);

// A lesson's link may name the check it is about: "#historical-case=range-return&check=8".
// The replay reads the number once and takes it off the address, so reloading,
// copying or sharing the page gives the plain case.
const CHECK = /&check=([1-9]\d?)$/;
const caseHash = hash => hash.replace(CHECK, '');
export const replayCheckFromHash = hash => { const match = CHECK.exec(hash); return match ? Number(match[1]) : null; };
export const replayHash = (id, check) => REPLAY_CASES.find(item => item.id === id).hash + (check ? '&check=' + check : '');
export const replayCaseFromHash = hash => REPLAY_CASES.find(item => item.hash === caseHash(hash)) || null;
export const isReplayHash = hash => caseHash(hash) === '#historical-case' || caseHash(hash).startsWith('#historical-case=');
