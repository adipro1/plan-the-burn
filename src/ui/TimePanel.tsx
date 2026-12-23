import { type ReactNode, useEffect, useRef } from 'react';
import { clock, useFlight } from '../state/flightStore.ts';
import { en } from '../text/en.ts';
import { SideButton } from './MainButton.tsx';
import { times } from './format.ts';

export function TimePanel() {
  const paused = useFlight((s) => s.paused);
  const togglePause = useFlight((s) => s.togglePause);
  const changeWarp = useFlight((s) => s.changeWarp);
  const isAutomatic = useFlight((s) => s.chosenWarp === null);
  const automatic = useFlight((s) => s.automatic);
  const skip = useFlight((s) => s.skip);
  const correct = useFlight((s) => s.correct);
  // The first flight is one push. Later flights can be changed on the way.
  const mayCorrect = useFlight((s) => s.mission.placedBurn === undefined);
  const speed = useRef<HTMLSpanElement>(null);
  const engine = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const update = () => {
      const { flown } = useFlight.getState();
      const burning = flown?.burns.some((b) => b.ignition <= clock.t && clock.t < b.cutoff);
      if (speed.current) speed.current.textContent = times(clock.warp);
      if (engine.current)
        engine.current.textContent = burning ? en.time.engineOn : en.time.coasting;
    };
    update();
    const timer = setInterval(update, 100);
    return () => clearInterval(timer);
  }, []);

  return (
    <section aria-label={en.time.label} className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <p ref={engine} className="min-w-24 flex-1 text-base" />
      <div className="flex items-center gap-1">
        <SmallButton label={en.time.slower} onClick={() => changeWarp(-1)}>
          <path d="M4 10h12" />
        </SmallButton>
        <span ref={speed} data-testid="warp" className="w-20 text-center font-mono tabular-nums" />
        <SmallButton label={en.time.faster} onClick={() => changeWarp(1)}>
          <path d="M4 10h12M10 4v12" />
        </SmallButton>
        <button
          type="button"
          aria-pressed={isAutomatic}
          title={en.time.autoHint}
          onClick={automatic}
          className={`min-h-11 px-2 hover:text-text ${isAutomatic ? 'underline decoration-2 underline-offset-8' : 'text-muted'}`}
        >
          {en.time.auto}
        </button>
        <SmallButton label={paused ? en.time.resume : en.time.pause} onClick={togglePause}>
          <path d={paused ? 'M6 4l10 6-10 6z' : 'M7 4v12M13 4v12'} />
        </SmallButton>
      </div>
      {mayCorrect && <SideButton onClick={correct}>{en.time.correct}</SideButton>}
      <button
        type="button"
        onClick={skip}
        className="min-h-11 rounded-sm border border-muted/50 px-4 hover:border-text"
      >
        {en.time.skip}
      </button>
    </section>
  );
}

function SmallButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-sm text-muted hover:text-text"
    >
      <svg
        viewBox="0 0 20 20"
        className="size-5 fill-none stroke-current stroke-2"
        aria-hidden="true"
      >
        {children}
      </svg>
    </button>
  );
}
