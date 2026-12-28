import { useLand } from '../../state/landStore.ts';
import { soundText as text } from '../../text/sound.ts';
import type { Bus } from './mix.ts';
import { play } from './play.ts';
import { setBus, useMix } from './settings.ts';

const BUSES: readonly Bus[] = ['music', 'effects', 'around', 'radio'];
/** What is heard when a slider is let go, so that the ear can judge. */
const SAMPLE = { music: null, effects: 'stamp', around: null, radio: 'note' } as const;

/** How loud everything is, and each kind of sound for itself. */
export function SoundSettings() {
  const { volume, muted } = useLand();
  const { volumes } = useMix();
  return (
    <fieldset>
      <legend className="sr-only">{text.title}</legend>
      <label className="mb-3 flex cursor-pointer items-center gap-2">
        <input
          type="checkbox"
          className="choice"
          checked={!muted}
          onChange={() => useLand.setState({ muted: !muted })}
        />
        {text.mute}
      </label>
      <Slider
        id="volume"
        label={text.all}
        value={muted ? 0 : volume}
        onChange={(value) => useLand.setState({ volume: value, muted: false })}
        onDone={() => play('confirm')}
      />
      <div className="mt-1 grid grid-cols-2 gap-x-5">
        {BUSES.map((bus) => (
          <Slider
            key={bus}
            id={`volume-${bus}`}
            label={text.buses[bus]}
            value={volumes[bus]}
            onChange={(value) => setBus(bus, value)}
            onDone={() => {
              const sample = SAMPLE[bus];
              if (sample) play(sample);
            }}
          />
        ))}
      </div>
    </fieldset>
  );
}

function Slider({
  id,
  label,
  value,
  onChange,
  onDone,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  onDone: () => void;
}) {
  return (
    <div className="mb-3 flex flex-col justify-end">
      <label htmlFor={id} className={id === 'volume' ? '' : 'text-sm text-muted'}>
        {label}
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        onPointerUp={onDone}
        className="land-slider mt-1 w-full"
      />
    </div>
  );
}
