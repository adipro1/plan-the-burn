import { useEffect, useEffectEvent } from 'react';
import { Opening } from '../mars/films/Frame.tsx';

/** Takes the place of a film that could not be loaded. The crew answers, and the story goes on. */
export function Unseen({
  question = null,
  onAnswer,
  onDone,
}: {
  question?: { readonly crew: string } | null;
  onAnswer?: (key: string) => void;
  onDone: () => void;
}) {
  const crew = question?.crew;
  const go = useEffectEvent((says: string | undefined) => {
    if (says !== undefined) onAnswer?.(says);
    else onDone();
  });
  useEffect(() => {
    const timer = setTimeout(() => go(crew), 300);
    return () => clearTimeout(timer);
  }, [crew]);
  return <Opening />;
}
