import { useState } from 'react';
import { CHAPTERS } from '../../data/company/chapters.ts';
import { playSlot, shelf, showTitle } from '../../state/agencyStore.ts';
import { hideDev } from '../../state/devSwitch.ts';
import { SPOTS, type Spot, startAt } from '../../state/dev.ts';
import { readSlot, TEST_SLOT } from '../../state/slots.ts';
import { agencyText } from '../../text/agency.ts';
import { devText as text } from '../../text/dev.ts';
import { chapterName } from '../../text/journey.ts';
import { date } from '../format.ts';
import { MainButton } from '../MainButton.tsx';
import { Sign } from '../workshop/pieces.tsx';

/** Starts any chapter at its beginning or just before its best moments. */
export function DevMenu() {
  const last = readSlot(shelf, TEST_SLOT);
  const [note, setNote] = useState<string | null>(null);
  const start = (spot: Spot, name: string) => {
    setNote(text.loading);
    void startAt(spot, name).then((ok) => {
      if (!ok) setNote(text.failed);
    });
  };
  return (
    <section className="saves beside land-sheet drawer" aria-label={text.title}>
      <header>
        <h1 className="text-2xl">{text.title}</h1>
        <button
          type="button"
          aria-label={agencyText.close}
          title={agencyText.close}
          onClick={() => showTitle('home')}
          className="round-button"
        >
          <Sign name="close" />
        </button>
      </header>
      <p className="px-6 pb-3 text-muted">{note ?? text.about}</p>
      {last.kind === 'game' && (
        <div className="px-6 pb-4">
          <MainButton onClick={() => playSlot(TEST_SLOT)}>
            {text.goOn}
            <small>{text.where(last.save.company.name, date(last.save.company.day))}</small>
          </MainButton>
        </div>
      )}
      <ul className="dev-chapters">
        {CHAPTERS.map((chapter) => {
          const spots = SPOTS[chapter.key];
          return (
            spots && (
              <li key={chapter.key}>
                <h2 className="title">{chapterName(chapter)}</h2>
                {spots.map((spot) => (
                  <button
                    key={spot}
                    type="button"
                    className="word"
                    disabled={note === text.loading}
                    onClick={() => start(spot, `Test ${String(chapter.number)}`)}
                  >
                    {text.spots[spot]}
                  </button>
                ))}
              </li>
            )
          );
        })}
      </ul>
      <p className="px-6 pb-4 text-sm text-muted">
        <button type="button" className="word mr-3" onClick={hideDev}>
          {text.hide}
        </button>
        {text.back}
      </p>
    </section>
  );
}
