// Where the reader was on this page, kept for this tab only. The browser
// restores a scroll position by itself, but it does so while the page still
// shows its short startup placeholder, so a position further down is lost.
// The page saves the position on the way out and restores it once it has started.
export const READING_POSITION_KEY = 'teren-reading-position-v1';
const MAX_ADDRESS = 3000;

export function saveReadingPosition(address, top, getStorage = () => globalThis.sessionStorage) {
  try {
    if (typeof address !== 'string' || address.length > MAX_ADDRESS || !Number.isFinite(top) || top < 0) return false;
    getStorage().setItem(READING_POSITION_KEY, JSON.stringify({ version: 1, address, top: Math.round(top) }));
    return true;
  } catch { return false; }
}

// The saved position for exactly this address, or null. Reading it clears it:
// a position is restored once.
export function takeReadingPosition(address, getStorage = () => globalThis.sessionStorage) {
  try {
    const storage = getStorage(), text = storage.getItem(READING_POSITION_KEY);
    if (text === null) return null;
    storage.removeItem(READING_POSITION_KEY);
    const saved = JSON.parse(text);
    if (saved?.version !== 1 || saved.address !== address || !Number.isSafeInteger(saved.top) || saved.top < 0) return null;
    return saved.top;
  } catch { return null; }
}
