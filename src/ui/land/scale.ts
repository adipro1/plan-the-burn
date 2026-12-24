/** How much larger panels and letters are in a large window. See `scale.css`. */
export const enlarged = (): number =>
  Number(getComputedStyle(document.documentElement).getPropertyValue('--big')) || 1;
