import { useEffect, useState } from 'react';
import type { Voyage } from '../../../game/company/mars/state.ts';
import type { MarsChoice } from '../../../game/company/rocket/mars.ts';
import { MarsScene } from '../../../render/mars/MarsScene.ts';
import { useCompany } from '../../agency/parts.tsx';
import { loadGroup } from '../../audio/engine.ts';
import { MarsLanding } from '../../flight/MarsLanding.tsx';
import { speaker } from '../../flight/film.ts';
import { landUnseen } from './crew.ts';
import { Opening } from './Frame.tsx';
import { photosTaken } from './photos.ts';
import type { FilmStage } from './stage.ts';
import { useFilm } from './useFilm.ts';

/** The large rover comes down under its crane. A landing that was left goes on after its last answer. */
export default function LandingFilm({
  stage,
  voyage,
  onAnswer,
  onDone,
}: {
  stage: FilmStage;
  voyage: Voyage;
  onAnswer: (choice: MarsChoice) => void;
  onDone: () => void;
}) {
  const who = speaker(useCompany());
  // What had been said when it began. Later answers go to the film by themselves.
  const [landing] = useState(voyage.landing?.by === 'crane' ? voyage.landing : null);
  useEffect(() => {
    for (const group of ['desk', 'mars', 'launch'] as const) void loadGroup(group);
  }, []);
  const scene = useFilm(
    stage,
    async (gl, noise, livery) => {
      const taken = landing?.choices.length === 0 ? photosTaken() : null;
      const made = await MarsScene.make(gl, noise, livery);
      await taken;
      return made;
    },
    () => landUnseen(voyage, onAnswer, onDone),
    (made) => landing && made.start(landing.plan, landing.choices),
  );
  if (!scene || !landing) return <Opening />;
  return (
    <MarsLanding
      plan={landing.plan}
      said={landing.choices}
      scene={scene}
      who={who}
      onAnswer={onAnswer}
      onDone={onDone}
    />
  );
}
