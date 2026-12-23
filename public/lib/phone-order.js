// The width at which every page switches to its phone arrangement, as in the styles.
export const onPhone = matchMedia('(max-width: 750px)');

// On a phone a lab opens on its control and result, with the rest below them. Each part is moved,
// never copied, so the screen, the Tab key and a screen reader follow one order. A wider screen
// puts it back. moves: [part, the part it follows on a phone], in the order to make them.
export function phoneOrder(moves) {
  const homes = moves.map(([part]) => {
    const home = document.createComment('');
    part.before(home);
    return home;
  });
  function arrange() {
    const focused = document.activeElement;
    moves.forEach(([part, follows], index) => (onPhone.matches ? follows : homes[index]).after(part));
    // A part that moves while it holds the focus would lose it.
    if (document.activeElement !== focused) focused.focus({ preventScroll: true });
  }
  onPhone.addEventListener('change', arrange);
  arrange();
}
