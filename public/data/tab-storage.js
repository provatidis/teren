// Firefox shows a page after Back with the copy of this storage it had when it was left, and
// drops a write that changes nothing in that copy. What another page saved since would then
// stay. Taking the same value out first makes the write count.
export function keepInTab(storage, key, value) {
  if (storage.getItem(key) === value) storage.removeItem(key);
  storage.setItem(key, value);
}
