import { type ReactNode, useEffect, useEffectEvent, useRef } from 'react';
import { useCover } from '../orbital/Ask.tsx';

/** How a share of something is, as a bar. Rust means that it gets low. */
export function Bar({
  name,
  value,
  words,
}: {
  readonly name: string;
  readonly value: number;
  readonly words?: string;
}) {
  const share = Math.min(1, Math.max(0, value));
  return (
    <span className="mars-bar" data-low={share < 0.3 || undefined}>
      <span>{name}</span>
      <i aria-hidden="true">
        <b style={{ width: `${String(Math.max(2, share * 100))}%` }} />
      </i>
      <span className={words === undefined ? 'sr-only' : undefined}>
        {words ?? `${String(Math.round(share * 100))} %`}
      </span>
    </span>
  );
}

/**
 * A card at the lower edge. It tells how much of the picture it covers, and takes the keyboard, so
 * that nobody has to look for the first button.
 */
export function Sheet({
  label,
  className = '',
  cover,
  role = 'dialog',
  children,
}: {
  readonly label: string;
  readonly className?: string;
  readonly cover: (pixels: number) => void;
  readonly role?: 'dialog' | 'alertdialog';
  readonly children: ReactNode;
}) {
  const card = useCover(cover);
  useEffect(() => card.current?.focus({ preventScroll: true }), [card]);
  return (
    <section
      ref={card}
      tabIndex={-1}
      role={role}
      aria-label={label}
      className={`mars-sheet land-sheet ${className}`}
    >
      {children}
    </section>
  );
}

/** The keys 1, 2 and 3 answer, as in every other question of the game. */
export function useNumbers(keys: readonly string[], answer: (key: string) => void): void {
  const press = useEffectEvent((event: KeyboardEvent) => {
    const key = keys[Number(event.key) - 1];
    if (key === undefined || event.repeat || event.target instanceof HTMLInputElement) return;
    answer(key);
  });
  useEffect(() => {
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);
}

/** Keeps the keyboard inside a page that covers everything, and gives it back afterwards. */
export function usePage<T extends HTMLElement>() {
  const page = useRef<T>(null);
  useEffect(() => {
    const before = document.activeElement;
    // Where there is only one thing to write, the keyboard is there already.
    const field = page.current?.querySelector<HTMLElement>('[data-first]');
    (field ?? page.current)?.focus({ preventScroll: true });
    return () => {
      if (before instanceof HTMLElement && before.isConnected)
        before.focus({ preventScroll: true });
    };
  }, []);
  return page;
}
