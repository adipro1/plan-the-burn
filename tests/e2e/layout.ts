import type { Page } from '@playwright/test';

/**
 * Looks for controls that lie under something else, stick out of the window, or are cut off, and
 * for panels that lie on each other. It asks the browser what is really on top at each point.
 */
export const layoutProblems = (page: Page): Promise<string[]> => page.evaluate(findProblems);

/* oxlint-disable unicorn/consistent-function-scoping -- It runs in the page, so it can use nothing from outside. */
/** Runs in the page. */
export function findProblems(): string[] {
  const problems: string[] = [];
  const [wide, high] = [window.innerWidth, window.innerHeight];
  const nameOf = (element: Element) =>
    (element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 40) ||
    element.className.toString().slice(0, 40);
  const isSeen = (element: Element) =>
    element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  /** The part of an element that its scrolling and clipping parents leave. */
  const shownPart = (element: Element) => {
    const { left, top, right, bottom } = element.getBoundingClientRect();
    const box = { left, top, right, bottom, scrolls: false };
    for (let up = element.parentElement; up; up = up.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(up);
      if (overflowX === 'visible' && overflowY === 'visible') continue;
      const edge = up.getBoundingClientRect();
      if (/auto|scroll/.test(overflowX + overflowY)) box.scrolls = true;
      box.left = Math.max(box.left, edge.left);
      box.right = Math.min(box.right, edge.right);
      box.top = Math.max(box.top, edge.top);
      box.bottom = Math.min(box.bottom, edge.bottom);
      if (getComputedStyle(up).position === 'fixed') break;
    }
    return box;
  };

  // With a question on the screen, everything behind it may be covered.
  const modal = [
    ...document.querySelectorAll('.elsewhere, .hunt, .paper-table, .chapter, .journey, .scene-dim'),
  ].at(-1);
  const inFront = (element: Element) => !modal || modal.contains(element);

  const controls = document.querySelectorAll(
    'button, a[href], input:not([type=file]), summary, select',
  );
  for (const element of controls) {
    if (!isSeen(element) || !inFront(element)) continue;
    // A hidden radio button is pressed by its label.
    const target =
      getComputedStyle(element).opacity === '0' ? (element.closest('label') ?? element) : element;
    const full = target.getBoundingClientRect();
    if (full.width < 2 || full.height < 2) continue;
    const box = shownPart(target);
    const [seenWide, seenHigh] = [box.right - box.left, box.bottom - box.top];
    // What is scrolled away can be scrolled back.
    if (box.scrolls && (seenWide < 6 || seenHigh < 6)) continue;
    const cut = seenWide < full.width - 1.5 || seenHigh < full.height - 1.5;
    if (cut && !box.scrolls) problems.push(`"${nameOf(target)}" is cut off`);
    if (full.left < -1 || full.top < -1 || full.right > wide + 1 || full.bottom > high + 1)
      if (!box.scrolls) problems.push(`"${nameOf(target)}" sticks out of the window`);
    const inset = Math.min(4, seenWide / 4, seenHigh / 4);
    const points = [
      [(box.left + box.right) / 2, (box.top + box.bottom) / 2],
      [box.left + inset, (box.top + box.bottom) / 2],
      [box.right - inset, (box.top + box.bottom) / 2],
    ] as const;
    for (const [x, y] of points) {
      const top = document.elementFromPoint(x, y);
      if (!top || target.contains(top) || top.contains(target)) continue;
      // The wide button behind a line of the saved games has others on top of it, on purpose.
      if (target.matches('.save-pick') && target.parentElement?.contains(top)) continue;
      problems.push(`"${nameOf(target)}" lies under "${nameOf(top)}"`);
      break;
    }
    if (target.matches('button') && target.scrollWidth > target.clientWidth + 1)
      problems.push(`The words of "${nameOf(target)}" do not fit`);
  }

  const panels = [
    ...document.querySelectorAll(
      '.land-sheet, .land-panel, .ws-says, .bubble, .unsaved, .pennant, .land-tag, .land-news, .journey-mark',
    ),
  ].filter(
    (one) => isSeen(one) && inFront(one) && !one.parentElement?.closest('.land-sheet, .scene-dim'),
  );
  for (const [i, one] of panels.entries()) {
    const a = one.getBoundingClientRect();
    if (a.left < -1 || a.right > wide + 1 || a.bottom > high + 1)
      if (!one.matches('.land-tag')) problems.push(`Panel "${nameOf(one)}" sticks out`);
    for (const other of panels.slice(i + 1)) {
      const b = other.getBoundingClientRect();
      const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (x > 1 && y > 1) problems.push(`"${nameOf(one)}" and "${nameOf(other)}" overlap`);
    }
  }
  return [...new Set(problems)];
}
