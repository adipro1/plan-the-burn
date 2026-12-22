import { Suspense, lazy, useEffect, useRef } from 'react';
import { useFlight } from '../state/flightStore.ts';
import { useGame } from '../state/gameStore.ts';
import { en } from '../text/en.ts';
import { FoundedName, FoundedPanel } from './Founded.tsx';
import { FilmScreen } from './FilmScreen.tsx';
import { NamingPanel } from './NamingPanel.tsx';
import { PathMarkers } from './PathMarkers.tsx';
import { PlanPanel } from './PlanPanel.tsx';
import { PullArea } from './PullArea.tsx';
import { RadioPanel } from './RadioPanel.tsx';
import { ResultPanel } from './ResultPanel.tsx';
import { SoundButton } from './SoundButton.tsx';
import { Telemetry } from './Telemetry.tsx';
import { TimePanel } from './TimePanel.tsx';
import { TitleScreen } from './TitleScreen.tsx';
import { km } from './format.ts';
import { play } from './sound.ts';
import { useRadio } from './useRadio.ts';
import { useSound } from './useSound.ts';

// The 3D part is loaded on its own, so the title is on the screen before it arrives.
const FlightScene = lazy(async () => ({
  default: (await import('../render/FlightScene.tsx')).FlightScene,
}));

const playClosed = () => {
  play((sounds) => sounds.closed());
  navigator.vibrate?.(20);
};

export function Game() {
  const stage = useGame((s) => s.stage);
  const hidden = useFlight((s) => s.panelsHidden);
  const markers = useRef<HTMLDivElement>(null);
  const inFlight = stage === 'flight' || stage === 'naming';
  useKeys();
  useSound();
  useRadio();

  return (
    <main className="flex h-dvh flex-col overflow-hidden">
      <PullArea>
        <Suspense>
          <FlightScene markers={markers} onClose={playClosed} />
        </Suspense>
        {/* Always there, because the scene moves the marks. */}
        <div hidden={!inFlight}>
          <PathMarkers ref={markers} />
        </div>
        {stage === 'title' && <TitleScreen />}
        {stage === 'launch' && <FilmScreen />}
        {inFlight && !hidden && <FlightHeader />}
        {stage === 'founded' && <FoundedName />}
        {inFlight && (
          <div hidden={hidden} className="absolute right-5 bottom-5 hidden w-80 md:block">
            <RadioPanel />
          </div>
        )}
        {stage !== 'title' && <SoundButton />}
        {/* A short fade hides the cut between the title, the film and the flight. */}
        {(stage === 'launch' || stage === 'flight') && <div key={stage} className="cut" />}
      </PullArea>
      {stage !== 'title' && stage !== 'launch' && (
        // Always the same height, so the planet does not move when the panels change.
        <footer
          hidden={hidden}
          className="flex min-h-84 flex-col border-t border-muted/25 px-5 py-4 md:min-h-24 md:flex-row md:items-center"
        >
          {inFlight && (
            <div className="min-h-20 md:hidden">
              <RadioPanel />
            </div>
          )}
          <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-end md:justify-center">
            <Panel />
          </div>
        </footer>
      )}
    </main>
  );
}

function FlightHeader() {
  const goal = useFlight((s) => s.mission.goal);
  return (
    <header className="shade pointer-events-none absolute inset-x-0 top-0 p-4 md:inset-y-0 md:right-auto md:w-80 md:p-5">
      <h1 className="text-lg font-medium">{en.mission.name}</h1>
      <p className="mt-0.5 pr-10 text-xs text-muted md:mt-1 md:max-w-52 md:pr-0 md:text-sm">
        {en.mission.goal(km(goal.lowestAtLeast), km(goal.highestAtMost))}
      </p>
      <div className="mt-2 md:mt-6">
        <Telemetry />
      </div>
    </header>
  );
}

function Panel() {
  const phase = useFlight((s) => s.phase);
  const stage = useGame((s) => s.stage);
  if (stage === 'naming') return <NamingPanel />;
  if (stage === 'founded') return <FoundedPanel />;
  if (phase === 'planning') return <PlanPanel />;
  if (phase === 'flying') return <TimePanel />;
  return <ResultPanel />;
}

function useKeys() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (useGame.getState().stage !== 'flight') return;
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
