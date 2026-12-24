import { REPLAY_CASES } from './replay-cases.js';
import { validateRecordedCase, recordedPeriod } from './position-history.js';
import { readBundledRecord } from './bundled-record.js';

export function createAppliedRecordLoader(fetchRecord) {
  const requests = new Map();
  return async caseId => {
    const record = REPLAY_CASES.find(item => item.id === caseId);
    if (!record) throw new Error('Choose a bundled historical case.');
    if (!requests.has(caseId)) {
      const request = (async () => {
        const text = await readBundledRecord(record.file, { fetchRecord, failed: 'The recorded case could not be loaded. Try again.',
          unreachable: 'The recorded case could not be loaded. Check your connection, then try again.' });
        return recordedPeriod(validateRecordedCase(JSON.parse(text)));
      })();
      requests.set(caseId, request);
      request.catch(() => { if (requests.get(caseId) === request) requests.delete(caseId); });
    }
    return requests.get(caseId);
  };
}
