import { useEffect, useRef, useState } from 'react';

/** A number that runs to its new value and never goes through React on the way. */
export function Running({ value, say }: { value: number; say: (value: number) => string }) {
  const box = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  // What React knows stays the first value, so that it never writes over a running number.
  const [first] = useState(() => say(value));
  useEffect(() => {
    const from = shown.current;
    const start = performance.now();
    const time = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 420;
    let frame = requestAnimationFrame(function step(now) {
      const f = Math.min(1, Math.max(0, now - start) / time);
      shown.current = from + (value - from) * (1 - (1 - f) ** 3);
      if (box.current) box.current.textContent = say(shown.current);
      if (f < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, say]);
  return <span ref={box}>{first}</span>;
}
