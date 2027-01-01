/** Makes a box a keyboard stop only while its text doesn’t fit, so the arrow keys can scroll it. */
export function scrollable(box: HTMLElement | null) {
  if (!box) return;
  const update = () => {
    if (box.scrollWidth > box.clientWidth || box.scrollHeight > box.clientHeight) box.tabIndex = 0;
    else box.removeAttribute("tabindex");
  };
  const observer = new ResizeObserver(update);
  observer.observe(box);
  return () => observer.disconnect();
}
