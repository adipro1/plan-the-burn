import { useEffect, useEffectEvent } from 'react';

/** Escape goes on, like the button in the corner. */
export function useEscape(go: () => void): void {
  const press = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === 'Escape' && !event.repeat) go();
  });
  useEffect(() => {
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);
}
