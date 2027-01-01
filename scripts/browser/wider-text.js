import assert from 'node:assert/strict';

// A reader can space the letters, words and lines out in a page that is already open, and Firefox can enlarge its text alone.
// The window keeps its size, so nothing tells the page. The slider still has to stay under the finger, and the page as tall as it was.
export async function staysStillInWiderText({ evaluate }, slider, page) {
  const settle = () => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
  const drag = () => evaluate(`(() => { const slider = document.getElementById('${slider}'), was = slider.value, place = () => [slider.getBoundingClientRect().top + scrollY, document.documentElement.scrollHeight], first = place(); let moved = 0;
    const set = value => { slider.value = value; slider.dispatchEvent(new Event('input', { bubbles: true })); };
    for (let value = Number(slider.min); value <= Number(slider.max); value += Number(slider.step) || 1) { set(value); place().forEach((at, i) => { moved = Math.max(moved, Math.abs(at - first[i])); }); }
    set(was); return { moved: Math.round(moved), top: Math.round(first[0]), tall: first[1] }; })()`);
  const before = await drag();
  await evaluate("(() => { const wider = new CSSStyleSheet(); wider.replaceSync('* { letter-spacing: .12em !important; word-spacing: .16em !important; line-height: 1.5 !important }'); document.adoptedStyleSheets = [wider]; })()");
  await settle();
  const wider = await drag();
  assert.ok(wider.tall > before.tall, page + ': the wider text takes more room');
  assert.equal(wider.moved, 0, page + ': the slider or the foot of the page moves during a drag once the text is wider');
  await evaluate('document.adoptedStyleSheets = []'); await settle();
  assert.deepEqual(await drag(), before, page + ': the usual text gets its usual room back');
}
