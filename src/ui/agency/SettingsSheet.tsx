import { lazy, Suspense, useState } from 'react';
import { showTitle, useAgency } from '../../state/agencyStore.ts';
import { type Look, useLand } from '../../state/landStore.ts';
import { agencyText } from '../../text/agency.ts';
import { landText as land } from '../../text/land.ts';
import { settingsText as text } from '../../text/screens.ts';
import { Credits } from '../Credits.tsx';
import { SoundSettings } from '../audio/SoundSettings.tsx';
import { SideButton } from '../MainButton.tsx';
import { SmoothPanel } from '../land/SmoothPanel.tsx';
import { Heading, More, Sheet } from './parts.tsx';

const Mortal = lazy(() => import('../astronauts/Mortal.tsx'));
const LOOKS: readonly Look[] = ['auto', 'smooth', 'beautiful'];

/** The version for itch.io comes without the older game. */
const WITH_OLD = import.meta.env['VITE_ITCH'] !== '1';

export function SettingsSheet() {
  const { hour: chosen, skyHour, look } = useLand();
  const hour = skyHour ?? chosen;
  const title = useAgency((s) => s.title);
  const people = useAgency((s) => s.company?.astronauts !== undefined);
  const [credits, setCredits] = useState(false);
  return (
    <Sheet
      title={agencyText.screens.settings}
      {...(title !== null && { onClose: () => showTitle('home'), className: 'beside' })}
    >
      <Heading>{text.sound}</Heading>
      <SoundSettings />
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
          {people && (
            <Suspense>
              <Mortal />
            </Suspense>
          )}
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
        {WITH_OLD && (
          <a href="./old.html" className="word flex items-center">
            {land.old}
          </a>
        )}
      </p>
      {credits && <Credits onClose={() => setCredits(false)} />}
    </Sheet>
  );
}
