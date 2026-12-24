import { type ComponentType, useState } from 'react';
import { showTitle, useAgency } from '../../state/agencyStore.ts';
import { type Look, useLand } from '../../state/landStore.ts';
import { agencyText } from '../../text/agency.ts';
import { landText as land } from '../../text/land.ts';
import { settingsText as text } from '../../text/screens.ts';
import { Credits } from '../Credits.tsx';
import { SideButton } from '../MainButton.tsx';
import { SmoothPanel } from '../land/SmoothPanel.tsx';
import { Heading, More, Sheet } from './parts.tsx';

/**
 * The sliders for music, voices and effects belong to `src/ui/audio/SoundSettings.tsx`. As long as
 * that file does not exist, one slider for everything stands in its place.
 */
const [SoundSettings] = Object.values(
  import.meta.glob<{ SoundSettings: ComponentType }>('../audio/SoundSettings.tsx', {
    eager: true,
  }),
).map((file) => file.SoundSettings);

const LOOKS: readonly Look[] = ['auto', 'smooth', 'beautiful'];

export function SettingsSheet() {
  const { hour: chosen, skyHour, look } = useLand();
  const hour = skyHour ?? chosen;
  const title = useAgency((s) => s.title);
  const [credits, setCredits] = useState(false);
  return (
    <Sheet
      title={agencyText.screens.settings}
      {...(title !== null && { onClose: () => showTitle('home'), className: 'beside' })}
    >
      <Heading>{text.sound}</Heading>
      {SoundSettings ? <SoundSettings /> : <Volume />}
      <Heading>{text.picture}</Heading>
      <fieldset className="choices" aria-label={text.picture}>
        {LOOKS.map((name) => (
          <label key={name}>
            <input
              type="radio"
              name="look"
              checked={look === name}
              onChange={() => useLand.setState({ look: name })}
            />
            {text.looks[name][0]}
          </label>
        ))}
      </fieldset>
      <p className="mt-2 text-sm text-muted">{text.looks[look][1]}</p>
      {title === null && (
        <>
          <p className="mt-6 flex justify-between">
            <label htmlFor="hour" className="font-medium text-muted">
              {land.time}
            </label>
            <span className="font-medium">{land.hour(hour)}</span>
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
          <p className="mt-1 text-sm text-muted">{land.help}</p>
          <div className="mt-8 flex items-center gap-4">
            <SideButton onClick={() => showTitle('home')}>{text.title}</SideButton>
            <p className="text-muted">{text.saved}</p>
          </div>
        </>
      )}
      <More label={text.details}>
        <SmoothPanel />
      </More>
      <p className="mt-6 flex gap-5 text-sm">
        <button type="button" onClick={() => setCredits(true)} className="word">
          {land.credits}
        </button>
        <a href="./old.html" className="word flex items-center">
          {land.old}
        </a>
      </p>
      {credits && <Credits onClose={() => setCredits(false)} />}
    </Sheet>
  );
}

function Volume() {
  const { volume, muted } = useLand();
  return (
    <input
      type="range"
      aria-label={agencyText.settings.volume}
      min={0}
      max={1}
      step={0.01}
      value={muted ? 0 : volume}
      onChange={(event) => useLand.setState({ volume: Number(event.target.value), muted: false })}
      className="land-slider w-full"
    />
  );
}
