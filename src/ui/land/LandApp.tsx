import { useEffect, useRef, useState } from 'react';
import { LOOK_TEST_FLIGHT } from '../../data/rocket.ts';
import { HOLD, LandStage } from '../../render/land/LandStage.ts';
import { IGNITION } from '../../render/land/Launcher.ts';
import { type Place, flightNow, useLand } from '../../state/landStore.ts';
import { NEW_NAME, landText as text } from '../../text/land.ts';
import { Credits } from '../Credits.tsx';
import { MainButton, SideButton } from '../MainButton.tsx';
import { kg, km } from '../format.ts';
import { FlightNumbers } from './FlightNumbers.tsx';
import { OrbitReached } from './OrbitReached.tsx';
import { SmoothPanel } from './SmoothPanel.tsx';
import { type LandSound, createLandSound } from './sound.ts';

const PLACES: readonly Place[] = ['hall', 'office', 'pad'];

export function LandApp() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<LandStage | null>(null);
  const [hovered, setHovered] = useState<Place | null>(null);
  const [credits, setCredits] = useState(false);
  const { loaded, failed, mode, dark, place } = useLand();
  useEffect(() => {
    if (!canvas.current) return undefined;
    const made = new LandStage(canvas.current);
    made.onHover = setHovered;
    made.load().catch((error: unknown) => {
      console.error(error);
      useLand.setState({ failed: true });
    });
    setStage(made);
    return () => made.dispose();
  }, []);
  useLandSound(stage);
  useKeys(stage);

  return (
    <main className="relative h-dvh w-full overflow-hidden select-none">
      <canvas ref={canvas} className="block size-full touch-none" aria-label={NEW_NAME} />
      {loaded && stage && mode === 'land' && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {PLACES.map((name) => (
            <div
              key={name}
              ref={(element) => stage.tag(name, element)}
              className="absolute top-0 left-0"
              style={{ visibility: 'hidden' }}
            >
              <button
                type="button"
                onClick={() => stage.visit(name)}
                hidden={place === name}
                className={`land-tag pointer-events-auto ${hovered === name ? 'land-tag-on' : ''}`}
              >
                {text.places[name].name}
              </button>
            </div>
          ))}
        </div>
      )}
      <div className={`land-dark ${dark ? 'opacity-100' : 'opacity-0'}`} />
      {!loaded && <Loading failed={failed} />}
      {loaded && stage && (
        <>
          {mode === 'land' && <LandPanels stage={stage} onCredits={() => setCredits(true)} />}
          {mode === 'ready' && !dark && <Ready stage={stage} />}
          {mode === 'launch' && <FlightNumbers stage={stage} />}
          {mode === 'done' && !dark && <OrbitReached stage={stage} />}
          <Corner />
        </>
      )}
      {credits && <Credits onClose={() => setCredits(false)} />}
    </main>
  );
}

function Loading({ failed }: { failed: boolean }) {
  const progress = useLand((s) => s.progress);
  return (
    <div className="absolute inset-0 grid place-items-center bg-ground">
      <div className="w-72">
        <h1 className="text-2xl font-medium">{NEW_NAME}</h1>
        <output className="mt-2 block text-muted">{failed ? text.failed : text.loading}</output>
        {!failed && (
          <div className="mt-4 h-0.5 bg-muted/30">
            <div
              className="h-full bg-text transition-[width] duration-500"
              style={{ width: `${Math.max(4, progress * 100)}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function LandPanels({ stage, onCredits }: { stage: LandStage; onCredits: () => void }) {
  const place = useLand((s) => s.place);
  const hour = useLand((s) => s.hour);
  return (
    <>
      <header className="land-panel absolute top-4 left-4 w-80 p-4">
        <p className="flex items-baseline justify-between">
          <span className="font-medium">{NEW_NAME}</span>
          <span className="text-sm text-muted">{text.test}</span>
        </p>
        {place && place !== 'pad' ? (
          <>
            <h1 className="mt-4 text-xl font-medium">{text.places[place].name}</h1>
            <p className="mt-1 text-muted">{text.places[place].text}</p>
          </>
        ) : (
          <>
            <h1 className="mt-4 text-xl font-medium">{text.launch.title}</h1>
            {place === 'pad' && <p className="mt-1 text-muted">{text.places.pad.text}</p>}
            <ul className="mt-2 text-muted">
              <li>{text.launch.rocket}</li>
              <li>{text.launch.satellite(kg(LOOK_TEST_FLIGHT.payload))}</li>
              <li>{text.launch.orbit(km(LOOK_TEST_FLIGHT.altitude))}</li>
            </ul>
            <div className="mt-4">
              <MainButton onClick={() => stage.prepare()}>{text.launch.watch}</MainButton>
            </div>
          </>
        )}
        {place && (
          <div className="mt-4">
            <SideButton onClick={() => stage.visit(null)}>{text.back}</SideButton>
          </div>
        )}
      </header>
      <footer className="land-panel absolute bottom-4 left-4 w-80 px-4 py-3">
        <div>
          <p className="flex justify-between">
            <label htmlFor="hour">{text.time}</label>
            <span className="font-mono">{text.hour(hour)}</span>
          </p>
          <input
            id="hour"
            type="range"
            min={5}
            max={21}
            step={0.05}
            value={hour}
            onChange={(event) => useLand.setState({ hour: Number(event.target.value) })}
            className="land-slider mt-1 w-full"
          />
        </div>
        <p className="mt-1 text-sm text-muted">{text.help}</p>
        <p className="mt-2 flex gap-4 text-sm text-muted">
          <button
            type="button"
            onClick={onCredits}
            className="underline underline-offset-4 hover:text-text"
          >
            {text.credits}
          </button>
          <a href="./old.html" className="underline underline-offset-4 hover:text-text">
            {text.old}
          </a>
        </p>
      </footer>
    </>
  );
}

function Ready({ stage }: { stage: LandStage }) {
  return (
    <section className="land-panel absolute bottom-10 left-1/2 w-96 -translate-x-1/2 p-5 text-center">
      <p>{text.launch.ready}</p>
      <div className="mt-4 flex justify-center gap-3">
        <SideButton onClick={() => stage.home()}>{text.launch.notNow}</SideButton>
        <MainButton onClick={() => stage.go()}>{text.launch.go}</MainButton>
      </div>
    </section>
  );
}

function Corner() {
  const muted = useLand((s) => s.muted);
  const mode = useLand((s) => s.mode);
  const label = muted ? text.sound.on : text.sound.off;
  return (
    <div className="absolute top-4 right-4 flex items-start gap-2">
      {/* Nothing but the flight on the screen while it runs. */}
      {mode === 'land' && <SmoothPanel />}
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={() => useLand.setState({ muted: !muted })}
        className="land-panel grid size-11 place-items-center hover:text-plan"
      >
        <svg
          viewBox="0 0 20 20"
          className="size-5 fill-none stroke-current stroke-2"
          aria-hidden="true"
        >
          <path d="M3 8v4h3l4 3V5L6 8z" />
          <path d={muted ? 'M13 8l4 4M17 8l-4 4' : 'M13 7.5a4 4 0 010 5M15.5 5a7.5 7.5 0 010 10'} />
        </svg>
      </button>
    </div>
  );
}

/** Arrow keys turn the view, plus and minus go closer, Escape goes back. */
function useKeys(stage: LandStage | null): void {
  useEffect(() => {
    if (!stage) return undefined;
    const press = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      const moves: Record<string, readonly [number, number, number]> = {
        ArrowLeft: [-0.08, 0, 0],
        ArrowRight: [0.08, 0, 0],
        ArrowUp: [0, 0.05, 0],
        ArrowDown: [0, -0.05, 0],
        '+': [0, 0, -0.12],
        '-': [0, 0, 0.12],
      };
      const move = moves[event.key];
      if (move) stage.turn(...move);
      else if (event.key === 'Escape' && useLand.getState().mode === 'land') stage.visit(null);
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [stage]);
}

/** The browser allows sound only after a click or a key press, so it starts with the first one. */
function useLandSound(stage: LandStage | null): void {
  useEffect(() => {
    if (!stage) return undefined;
    let sound: LandSound | null = null;
    let caption: string | null = null;
    const start = () => {
      if (sound) return void sound.context.resume();
      sound = createLandSound(new AudioContext());
      sound.mute(useLand.getState().muted);
    };
    window.addEventListener('pointerdown', start);
    window.addEventListener('keydown', start);
    const stopListening = useLand.subscribe((now, before) => {
      if (now.muted !== before.muted) sound?.mute(now.muted);
    });
    const timer = setInterval(() => {
      if (!sound || !useLand.getState().loaded) return;
      sound.mute(useLand.getState().muted || document.hidden);
      const { mode } = useLand.getState();
      if (mode === 'land') return sound.land(performance.now() / 1000);
      const { ascent } = stage.launch;
      const power = (t: number) =>
        t < IGNITION || t > ascent.events.boosterCutoff ? 0 : Math.min(1, (t - IGNITION) / 1.6);
      const t = mode === 'launch' ? flightNow.t : mode === 'done' ? stage.launch.end : HOLD;
      sound.flight(t, ascent, stage.launch.state(t), power);
      const now = useLand.getState().caption;
      if (now !== caption && mode === 'launch') {
        if (now === 'signal') sound.signal();
        else if (now && t > ascent.events.boosterCutoff) sound.radio();
      }
      caption = now;
      return undefined;
    }, 60);
    return () => {
      clearInterval(timer);
      stopListening();
      window.removeEventListener('pointerdown', start);
      window.removeEventListener('keydown', start);
      void sound?.context.close();
    };
  }, [stage]);
}
