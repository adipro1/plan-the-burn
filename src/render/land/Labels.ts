import type { PerspectiveCamera, Vector3 } from 'three';

interface Box {
  left: number;
  top: number;
  right: number;
  below: number;
}
interface Label {
  readonly element: HTMLElement;
  /** Its size, and whether anybody can see it, looked up from time to time. */
  wide: number;
  high: number;
  shown: boolean;
  /** Who stays where two want the same place: the higher one. */
  weight: number;
  /** Which of the heights it has now. */
  step: number;
  /** What it was told last. Null for a new one, because the page may still show it as it was. */
  written: string | null;
}

/** The label stands on a stalk. Where another one is in the way, the stalk gets longer, px. */
const STALKS = [22, 60, 98, 136] as const;
const GAP = 10;
/** Two names over nearly the same spot say too much, px. Only the more important one stays. */
const SAME_SPOT = 70;
/** Everything on the page that a name must not touch. */
const PANELS =
  '.land-sheet, .land-panel, .bubble, .crew-bubble, .journey-mark, .unsaved, .pennant, .scene';
/** Panels and sizes are looked up only so often, ms, because the browser has to lay out the page. */
const LOOK_AGAIN = 400;

const meet = (a: Box, b: Box) =>
  a.left < b.right + GAP &&
  b.left < a.right + GAP &&
  a.top < b.below + GAP &&
  b.top < a.below + GAP;

/** What the player has to click comes first, then what they point at, then what is new. */
const weightOf = ({ classList }: HTMLElement) =>
  classList.contains('land-tag-act')
    ? 3
    : classList.contains('land-tag-on')
      ? 2
      : classList.contains('land-tag')
        ? 0
        : 1;

/** Names over places on the land. They keep off the panels and off each other. */
export class Labels<Key> {
  readonly #labels = new Map<Key, Label>();
  /** The same labels, the most important one first. */
  readonly #order: [Key, Label][] = [];
  readonly #taken: Box[] = [];
  readonly #spots: { x: number; y: number }[] = [];
  #panels: Box[] = [];
  #looked = 0;

  set(key: Key, element: HTMLElement | null): void {
    if (element)
      this.#labels.set(key, {
        element,
        wide: 0,
        high: 0,
        shown: false,
        weight: 0,
        step: 0,
        written: null,
      });
    else this.#labels.delete(key);
    this.#order.splice(0, Infinity, ...this.#labels);
    this.#looked = 0;
  }

  /** Something has changed that decides which names are shown, so they are looked at again. */
  refresh(): void {
    this.#looked = 0;
  }

  /** Nothing of the land is to be seen, so its names are gone too. */
  hide(): void {
    for (const label of this.#labels.values()) this.#write(label, null);
    this.#looked = 0;
  }

  #look(now: number): void {
    if (now - this.#looked < LOOK_AGAIN) return;
    this.#looked = now;
    this.#panels = [...document.querySelectorAll(PANELS)].flatMap((panel) => {
      const { left, top, right, bottom, width } = panel.getBoundingClientRect();
      return width > 0 ? [{ left, top, right, below: bottom }] : [];
    });
    for (const label of this.#labels.values()) {
      const inner = label.element.firstElementChild;
      if (!(inner instanceof HTMLElement)) continue;
      // In a large window names are larger, and only this tells their size on the screen.
      const { width, height } = inner.getBoundingClientRect();
      label.wide = width;
      label.high = height;
      label.shown =
        !inner.hidden &&
        (!inner.classList.contains('land-tag') ||
          /land-tag-(on|stays|act)/.test(inner.className) ||
          inner === document.activeElement);
      label.weight = weightOf(inner);
    }
    this.#order.sort(([, a], [, b]) => b.weight - a.weight);
  }

  /** `placeOf` tells where a name belongs. It may use the same vector each time. */
  update(
    now: number,
    camera: PerspectiveCamera,
    width: number,
    height: number,
    placeOf: (key: Key) => Vector3 | null,
  ): void {
    this.#look(now);
    const taken = this.#taken;
    const spots = this.#spots;
    taken.length = spots.length = 0;
    for (const panel of this.#panels) taken.push(panel);
    for (const [key, label] of this.#order) {
      const at = placeOf(key)?.project(camera);
      if (!at || at.z >= 1 || Math.abs(at.x) > 1.05 || Math.abs(at.y) > 1.05) {
        this.#write(label, null);
        continue;
      }
      const half = label.wide / 2 + 8;
      const x = Math.min(width - half, Math.max(half, ((at.x + 1) / 2) * width));
      const y = ((1 - at.y) / 2) * height;
      if (!label.shown) {
        // It may appear at any time, for example under the keyboard.
        this.#write(label, `${x.toFixed(1)}px, ${y.toFixed(1)}px`, STALKS[0]);
        continue;
      }
      const boxAt = (stalk: number): Box => ({
        left: x - label.wide / 2,
        right: x + label.wide / 2,
        top: y - stalk - label.high,
        below: y - stalk,
      });
      const fits = (step: number) => {
        const box = boxAt(STALKS[step] ?? STALKS[0]);
        return box.top > 4 && !taken.some((other) => meet(box, other));
      };
      const crowded = spots.some(
        (other) => Math.abs(other.x - x) < SAME_SPOT && Math.abs(other.y - y) < SAME_SPOT / 2,
      );
      // It stays where it is as long as that works, so that it never jumps to and fro.
      const step = crowded ? -1 : STALKS.findIndex((_, i) => fits(i));
      if (step < 0) {
        this.#write(label, null);
        continue;
      }
      label.step = step;
      const stalk = STALKS[step] ?? STALKS[0];
      // Nothing may lie on the stalk either.
      taken.push(boxAt(stalk), { left: x - 1, right: x + 1, top: y - stalk, below: y });
      spots.push({ x, y });
      this.#write(label, `${x.toFixed(1)}px, ${y.toFixed(1)}px`, stalk);
    }
  }

  #write(label: Label, at: string | null, stalk = 0): void {
    const text = at === null ? '' : `${at} ${String(stalk)}`;
    if (text === label.written) return;
    label.written = text;
    const { style } = label.element;
    style.visibility = at === null ? 'hidden' : 'visible';
    if (at === null) return;
    style.transform = `translate(${at})`;
    style.setProperty('--stalk', `${String(stalk)}px`);
  }
}
