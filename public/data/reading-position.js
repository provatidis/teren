// Where the reader was on the pages this tab was last on, kept for this tab only.
// The browser restores a scroll position by itself, but it does so while the page
// still shows its short startup placeholder, so a position further down is lost.
// A page saves its position on the way out and restores it once it has started.
// The last few are kept: a step back can lead past another page that saved its own.
export const READING_POSITION_KEY = 'teren-reading-position-v1';
const MAX_ADDRESS = 3000, KEPT = 8;

const usable = place => typeof place?.address === 'string' && place.address.length <= MAX_ADDRESS && Number.isSafeInteger(place.top) && place.top >= 0;
function read(storage) {
  try {
    const saved = JSON.parse(storage.getItem(READING_POSITION_KEY));
    return saved?.version === 2 && Array.isArray(saved.places) ? saved.places.filter(usable).slice(-KEPT) : [];
  } catch { return []; }
}

export function saveReadingPosition(address, top, getStorage = () => globalThis.sessionStorage) {
  try {
    const place = { address, top: Number.isFinite(top) ? Math.round(top) : null };
    if (!usable(place)) return false;
    const storage = getStorage(), others = read(storage).filter(other => other.address !== address);
    storage.setItem(READING_POSITION_KEY, JSON.stringify({ version: 2, places: [...others, place].slice(-KEPT) }));
    return true;
  } catch { return false; }
}

// The saved position for exactly this address, or null. Reading it clears it:
// a position is restored once.
export function takeReadingPosition(address, getStorage = () => globalThis.sessionStorage) {
  try {
    const storage = getStorage();
    if (storage.getItem(READING_POSITION_KEY) === null) return null;
    const places = read(storage), others = places.filter(place => place.address !== address);
    if (others.length) storage.setItem(READING_POSITION_KEY, JSON.stringify({ version: 2, places: others }));
    else storage.removeItem(READING_POSITION_KEY);
    return places.find(place => place.address === address)?.top ?? null;
  } catch { return null; }
}
