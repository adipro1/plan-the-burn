import { useState } from 'react';
import { type Look, type Smoothness, useLand } from '../../state/landStore.ts';
import { landText as text } from '../../text/land.ts';
import { SideButton } from '../MainButton.tsx';
import { percent } from '../format.ts';

const LOOKS: readonly Look[] = ['auto', 'smooth', 'beautiful'];

export const smoothText = (value: Smoothness | null) =>
  value
    ? text.smooth.value(Math.round(value.average), Math.round(value.slowest))
    : text.smooth.none;

/** How smoothly the game runs here, measured, and the choice of detail. */
export function SmoothPanel() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const { land, launch, sharpness, drawn, screen, chip, chipTime, look } = useLand();
  const rows = [
    [text.smooth.land, smoothText(land)],
    [text.smooth.launch, smoothText(launch)],
    [text.smooth.sharpness, text.smooth.drawn(percent(sharpness), drawn, screen)],
    ...(chipTime > 0
      ? [[text.smooth.chipTime, text.smooth.chipTimeValue(chipTime.toFixed(1))] as const]
      : []),
    [text.smooth.chip, chip],
  ] as const;
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="land-panel min-h-11 px-4 hover:text-plan"
      >
        {text.smooth.open}
      </button>
    );
  const copy = () => {
    const size = `${window.innerWidth} × ${window.innerHeight}, ×${window.devicePixelRatio}`;
    const { landSlow, launchSlow } = useLand.getState();
    const all = [
      ...rows,
      [text.smooth.look, `${text.smooth.looks[look]}, ${size}`] as const,
      [text.smooth.slowLand, landSlow.join('; ') || text.smooth.noneLate] as const,
      [text.smooth.slowLaunch, launchSlow.join('; ') || text.smooth.noneLate] as const,
    ];
    navigator.clipboard
      .writeText(all.map(([name, value]) => `${name}: ${value}`).join('\n'))
      .then(() => setCopied(true))
      .catch(() => setCopied(false));
  };
  return (
    <section className="land-panel w-84 p-4">
      <h2 className="font-medium">{text.smooth.title}</h2>
      <dl className="mt-2 flex flex-col gap-2">
        {rows.map(([name, value]) => (
          <div key={name}>
            <dt className="text-sm text-muted">{name}</dt>
            <dd className="break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <fieldset className="mt-4">
        <legend className="font-medium">{text.smooth.look}</legend>
        <div className="mt-1 flex gap-4">
          {LOOKS.map((name) => (
            <label key={name} className="flex min-h-8 items-center gap-2">
              <input
                type="radio"
                name="look"
                className="choice"
                checked={look === name}
                onChange={() => useLand.setState({ look: name })}
              />
              {text.smooth.looks[name]}
            </label>
          ))}
        </div>
        <p className="mt-1 text-sm text-muted">{text.smooth.note}</p>
      </fieldset>
      <div className="mt-4 flex gap-3">
        <SideButton onClick={copy}>{copied ? text.smooth.copied : text.smooth.copy}</SideButton>
        <SideButton onClick={() => setOpen(false)}>{text.smooth.close}</SideButton>
      </div>
    </section>
  );
}
