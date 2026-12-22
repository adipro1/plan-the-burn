import { useFlight } from '../state/flightStore.ts';
import { en } from '../text/en.ts';

export function SoundButton() {
  const muted = useFlight((s) => s.muted);
  const toggle = useFlight((s) => s.toggleMuted);
  const hidden = useFlight((s) => s.panelsHidden);
  const label = muted ? en.sound.on : en.sound.off;
  return (
    <button
      type="button"
      hidden={hidden}
      aria-label={label}
      title={label}
      onClick={toggle}
      onPointerDown={(event) => event.stopPropagation()}
      className="absolute top-3 right-3 grid size-11 cursor-pointer place-items-center rounded-sm text-muted hover:text-text"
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
  );
}
