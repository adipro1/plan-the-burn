let known = 0;
// Asking the browser makes it work out the whole page, so the answer is kept until the window changes.
window.addEventListener('resize', () => (known = 0), { capture: true });

/** How much larger panels and letters are in a large window. See `scale.css`. */
export const enlarged = (): number =>
  (known ||= Number(getComputedStyle(document.documentElement).getPropertyValue('--big')) || 1);
