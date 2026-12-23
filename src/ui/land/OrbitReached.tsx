import { EARTH } from '../../data/bodies.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { useLand } from '../../state/landStore.ts';
import { landText as text } from '../../text/land.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { duration, km, kmPerHour } from '../format.ts';
import { smoothText } from './SmoothPanel.tsx';

/** The end of the flight, with the numbers that were flown and how smoothly it ran. */
export function OrbitReached({ stage }: { stage: LandStage }) {
  const launch = useLand((s) => s.launch);
  const { altitude, orbitalSpeed } = stage.launch.state(stage.launch.end);
  const round = 2 * Math.PI * Math.sqrt((EARTH.radius + altitude) ** 3 / EARTH.mu);
  return (
    <section className="land-panel absolute top-4 left-4 w-96 p-5">
      <h1 className="text-xl font-medium">{text.done.title}</h1>
      <p className="mt-2 text-muted">
        {text.done.text(km(altitude), kmPerHour(orbitalSpeed), duration(round))}
      </p>
      <h2 className="mt-4 font-medium">{text.smooth.title}</h2>
      <p className="text-muted">{smoothText(launch)}</p>
      <div className="mt-5 flex gap-3">
        <SideButton onClick={() => stage.prepare()}>{text.done.again}</SideButton>
        <MainButton onClick={() => stage.home()}>{text.done.home}</MainButton>
      </div>
    </section>
  );
}
