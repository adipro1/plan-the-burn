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
  /** Which of the heights it has now. */
  step: number;
  written: string;
}

/** The label stands on a stalk. Where another one is in the way, the stalk gets longer, px. */
const STALKS = [22, 60, 98, 136] as const;
const GAP = 6;
/** Panels and sizes are looked up only so often, ms, because the browser has to lay out the page. */
const LOOK_AGAIN = 400;

const meet = (a: Box, b: Box) =>
  a.left < b.right + GAP &&
  b.left < a.right + GAP &&
  a.top < b.below + GAP &&
  b.top < a.below + GAP;

/** Names over places on the land. They keep off the panels and off each other. */
export class Labels<Key> {
  readonly #labels = new Map<Key, Label>();
  #panels: Box[] = [];
  #looked = 0;

  set(key: Key, element: HTMLElement | null): void {
    if (element)
      this.#labels.set(key, { element, wide: 0, high: 0, shown: false, step: 0, written: '' });
    else this.#labels.delete(key);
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
    this.#panels = [...document.querySelectorAll('.land-sheet, .bubble, .crew-bubble')].flatMap(
      (panel) => {
        const { left, top, right, bottom, width } = panel.getBoundingClientRect();
        return width > 0 ? [{ left, top, right, below: bottom }] : [];
      },
    );
    for (const label of this.#labels.values()) {
      const inner = label.element.firstElementChild;
      if (!(inner instanceof HTMLElement)) continue;
      // In a large window names are larger, and only this tells their size on the screen.
      const { width, height } = inner.getBoundingClientRect();
      label.wide = width;
      label.high = height;
      label.shown =
        !inner.hidden &&
        (!inner.classList.contains('land-tag') || /land-tag-(on|stays|act)/.test(inner.className));
    }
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
    const taken: Box[] = [...this.#panels];
    for (const [key, label] of this.#labels) {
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
      // It stays where it is as long as that works, so that it never jumps to and fro.
      const step = fits(label.step) && label.step === 0 ? 0 : STALKS.findIndex((_, i) => fits(i));
      if (step < 0) {
        this.#write(label, null);
        continue;
      }
      label.step = step;
      const stalk = STALKS[step] ?? STALKS[0];
      taken.push(boxAt(stalk));
      this.#write(label, `${x.toFixed(1)}px, ${y.toFixed(1)}px`, stalk);
    }
  }

  #write(label: Label, at: string | null, stalk = 0): void {
    const text = at === null ? '' : `${at} ${String(stalk)}`;
    if (text === label.written && label.element.style.visibility !== '') return;
    label.written = text;
    const { style } = label.element;
    style.visibility = at === null ? 'hidden' : 'visible';
    if (at === null) return;
    style.transform = `translate(${at})`;
    style.setProperty('--stalk', `${String(stalk)}px`);
  }
}
