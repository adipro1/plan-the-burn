import { useEffect, useRef } from 'react';
import { useGame } from '../state/gameStore.ts';
import { en } from '../text/en.ts';

/** Lies over the launch film. A click anywhere, or Escape, goes straight to the flight. */
export function FilmScreen() {
  const arrive = useGame((s) => s.arrive);
  const skip = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    skip.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') arrive();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [arrive]);
  return (
    <section aria-label={en.launch.label} className="absolute inset-0">
      <button
        ref={skip}
        type="button"
        onClick={arrive}
        className="group absolute inset-0 flex w-full cursor-pointer items-end justify-end p-5 outline-none"
      >
        <span className="rounded-sm bg-ground/70 px-4 py-2.5 outline-offset-3 group-focus-visible:outline-2">
          {en.launch.skip}
        </span>
      </button>
    </section>
  );
}
