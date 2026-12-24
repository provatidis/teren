// Reads a record that comes with the site, as text. A browser words its own failures for developers,
// a network's sign-in page can answer in the record's place, and a request can stay open for minutes.
// So every failure has the caller's words, and comes after 15 seconds at most.
export async function readBundledRecord(file, { failed, unreachable = failed, fetchRecord = (...args) => fetch(...args), timeoutMs = 15000 }) {
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeoutMs);
  let response, text;
  try {
    response = await fetchRecord(new URL('../examples/' + file, import.meta.url), { signal: controller.signal });
    if (response.ok) text = await response.text();
  } catch { throw new Error(unreachable); } finally { clearTimeout(timer); }
  try { JSON.parse(text); } catch { throw new Error(failed); }
  return text;
}
