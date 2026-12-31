import { useEffect, useEffectEvent } from 'react';
import type { Voyage } from '../../../game/company/mars/state.ts';
import { crewAnswers } from './crew.ts';
import { Opening } from './Frame.tsx';

/** Takes the place of a film that could not be loaded. The crew answers, and the story goes on. */
export function Unseen({
  voyage,
  onAnswer,
  onDone,
}: {
  voyage?: Voyage;
  onAnswer?: (choice: string) => void;
  onDone: () => void;
}) {
  const go = useEffectEvent(() => {
    if (voyage && onAnswer) for (const choice of crewAnswers(voyage)) onAnswer(choice);
    onDone();
  });
  useEffect(() => {
    const timer = setTimeout(() => go(), 300);
    return () => clearTimeout(timer);
  }, []);
  return <Opening />;
}
