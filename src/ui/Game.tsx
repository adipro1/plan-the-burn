import { type RefObject, Suspense, lazy, useCallback, useEffect, useRef } from 'react';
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
  const phase = useFlight((s) => s.phase);
  const hidden = useFlight((s) => s.panelsHidden);
  const markers = useRef<HTMLDivElement>(null);
  const panel = useRef(0);
  const inFlight = stage === 'flight' || stage === 'naming';
  useKeys();
  const measure = useMeasure(panel);
  useSound();
  useRadio();

  return (
    <main ref={measure} className="relative h-dvh overflow-hidden">
      <PullArea>
        <Suspense>
          <FlightScene markers={markers} panel={panel} onClose={playClosed} />
        </Suspense>
        {/* Always there, because the scene moves the marks. */}
        <div hidden={!inFlight}>
          <PathMarkers ref={markers} />
        </div>
        <FilmScreen />
        {stage === 'title' && <TitleScreen />}
        {inFlight && !hidden && <FlightHeader />}
        {stage === 'founded' && <FoundedName />}
        {inFlight && (
          <div
            hidden={hidden}
            className="absolute right-5 bottom-[calc(var(--panel)+1.25rem)] hidden w-80 md:block"
          >
            <RadioPanel />
          </div>
        )}
        {stage !== 'title' && <SoundButton />}
      </PullArea>
      {stage !== 'title' && stage !== 'launch' && (
        // Not quite solid: over a solid panel some browsers cut off the wrong end of the 3D picture.
        <footer
          hidden={hidden}
          className={`panel absolute inset-x-0 bottom-0 flex flex-col border-t border-muted/25 bg-ground/99.5 px-5 py-4 md:min-h-24 md:flex-row md:items-center ${phase === 'planning' ? 'min-h-84' : ''}`}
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

/** Tells the scene and the page how much of the picture the panel at the bottom covers. */
function useMeasure(height: RefObject<number>) {
  return useCallback(
    (main: HTMLElement) => {
      const watcher = new ResizeObserver(update);
      function update() {
        const footer = main.querySelector('footer');
        height.current = footer?.offsetHeight ?? 0;
        main.style.setProperty('--panel', `${height.current}px`);
      }
      const changes = new MutationObserver(() => {
        const footer = main.querySelector('footer');
        watcher.disconnect();
        if (footer) watcher.observe(footer);
        update();
      });
      changes.observe(main, { childList: true });
      return () => {
        watcher.disconnect();
        changes.disconnect();
      };
    },
    [height],
  );
}

function FlightHeader() {
  const goal = useFlight((s) => s.mission.goal);
  return (
    <header className="shade pointer-events-none absolute inset-x-0 top-0 p-4 md:right-auto md:w-80 md:p-5">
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
