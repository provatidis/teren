// An on-screen keyboard takes room from what is seen of the page, not from the page itself.
// With another keyboard attached a tablet still shows a low bar. A pinched page shows less of its width too, and that
// is not a keyboard. (Safari's scale also counts the zoom of the page, so the widths tell.)
export const roomLeft = () => visualViewport.height * document.documentElement.clientWidth / visualViewport.width;
// Near the end of a page Safari gives its window the lower height too, but never the page.
export const keyboardOpen = () => roomLeft() < document.documentElement.clientHeight - 20;
// Closed for certain: all of the window is seen. Just after a turn Safari still gives the size that was seen before it, which is neither.
export const keyboardClosed = () => Math.min(Math.abs(roomLeft() - innerHeight), Math.abs(roomLeft() - document.documentElement.clientHeight)) < 1;
