// How many rows the header takes depends on the page's width, the font and the text's own size. As the page scrolls only the
// last row stays, so the height of the rows above it is measured: navigation.css puts the header that far over the top.
export function tuckHeader(header) {
  const brand = header.querySelector('.brand'), modes = header.querySelector('.site-nav'), last = modes ?? header.querySelector('.topic-nav');
  const above = last?.offsetTop ?? 0, oneRow = above < brand.offsetTop + brand.offsetHeight;
  // The modes stay in a box of their own, at the very top. Topics alone keep the gap over them.
  header.style.setProperty('--header-tuck', (oneRow ? 0 : modes ? -above : 6 - above) + 'px');
}
