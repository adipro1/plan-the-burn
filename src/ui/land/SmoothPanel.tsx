import { useState } from 'react';
import { type Smoothness, useLand } from '../../state/landStore.ts';
import { landText as text } from '../../text/land.ts';
import { SideButton } from '../MainButton.tsx';
import { copyText } from '../copyText.ts';
import { percent } from '../format.ts';

export const smoothText = (value: Smoothness | null) =>
  value
    ? text.smooth.value(Math.round(value.average), Math.round(value.slowest))
    : text.smooth.none;

/** How smoothly the game runs here, measured. The player can send the numbers to whoever makes the game. */
export function SmoothPanel() {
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
  const copy = () => {
    const size = `${window.innerWidth} × ${window.innerHeight}, ×${window.devicePixelRatio}`;
    const { landSlow, launchSlow } = useLand.getState();
    const all = [
      ...rows,
      [text.smooth.look, `${text.smooth.looks[look]}, ${size}`] as const,
      [text.smooth.slowLand, landSlow.join('; ') || text.smooth.noneLate] as const,
      [text.smooth.slowLaunch, launchSlow.join('; ') || text.smooth.noneLate] as const,
    ];
    copyText(all.map(([name, value]) => `${name}: ${value}`).join('\n'))
      .then(setCopied)
      .catch(() => setCopied(false));
  };
  return (
    <section>
      <dl className="flex flex-col gap-2">
        {rows.map(([name, value]) => (
          <div key={name}>
            <dt className="text-sm text-muted">{name}</dt>
            <dd className="break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4">
        <SideButton onClick={copy}>{copied ? text.smooth.copied : text.smooth.copy}</SideButton>
      </div>
    </section>
  );
}
