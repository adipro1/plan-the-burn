import { useEffect, useRef } from 'react';
import { FlightScene } from '../render/FlightScene.tsx';
import { useFlight } from '../state/flightStore.ts';
import { en } from '../text/en.ts';
import { PathMarkers } from './PathMarkers.tsx';
import { PlanPanel } from './PlanPanel.tsx';
import { ResultPanel } from './ResultPanel.tsx';
import { PullArea } from './PullArea.tsx';
import { SoundButton } from './SoundButton.tsx';
import { Telemetry } from './Telemetry.tsx';
import { TimePanel } from './TimePanel.tsx';
import { km } from './format.ts';
import { play } from './sound.ts';
import { useSound } from './useSound.ts';

const playClosed = () => {
  play((sounds) => sounds.closed());
  navigator.vibrate?.(20);
};

export function FlightView() {
  const phase = useFlight((s) => s.phase);
  const goal = useFlight((s) => s.mission.goal);
  const hidden = useFlight((s) => s.panelsHidden);
  const markers = useRef<HTMLDivElement>(null);
  useKeys();
  useSound();

  return (
    <main className="flex h-dvh flex-col overflow-hidden">
      <PullArea>
        <FlightScene markers={markers} onClose={playClosed} />
        <PathMarkers ref={markers} />
        <header hidden={hidden} className="pointer-events-none absolute top-0 left-0 max-w-64 p-5">
          <h1 className="text-lg font-medium">{en.mission.name}</h1>
          <p className="mt-1 text-sm text-muted">
            {en.mission.goal(km(goal.lowestAtLeast), km(goal.highestAtMost))}
          </p>
          <div className="mt-6">
            <Telemetry />
          </div>
        </header>
        <SoundButton />
      </PullArea>
      {/* Always the same height, so the planet does not move when the panels change. */}
      <footer
        hidden={hidden}
        className="flex min-h-24 items-center border-t border-muted/25 px-5 py-4"
      >
        <div className="mx-auto w-full max-w-4xl">
          {phase === 'planning' && <PlanPanel />}
          {phase === 'flying' && <TimePanel />}
          {phase === 'done' && <ResultPanel />}
        </div>
      </footer>
    </main>
  );
}

function useKeys() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const { togglePanels, togglePause, toggleMuted } = useFlight.getState();
      if (event.key === 'h' || event.key === 'H') togglePanels();
      if (event.key === 'm' || event.key === 'M') toggleMuted();
      // On a focused button the space bar already presses it.
      if (event.key === ' ' && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        togglePause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
