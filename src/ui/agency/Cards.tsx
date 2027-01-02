import type { ReactNode } from 'react';
import type { Notice } from '../../game/company/state.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import {
  closeAlert,
  type EuropaCard,
  goOn as runOn,
  type MarsCard,
  open,
} from '../../state/agencyStore.ts';
import { agencyText, noticeText } from '../../text/agency.ts';
import { flightText } from '../../text/flight.ts';
import { playText } from '../../text/play.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { ChapterEnd } from '../flight/ChapterEnd.tsx';
import { Finished } from './Finished.tsx';
import { Patch } from './Patch.tsx';
import { Researched } from './Researched.tsx';
import { RescueList } from './RescueList.tsx';
import { useCompany } from './parts.tsx';

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <dialog
      open
      aria-label={title}
      className="guide land-sheet pops m-0 max-h-[calc(100dvh/var(--big)-6rem)] overflow-y-auto px-6 py-5 text-text"
    >
      <h1 className="text-2xl">{title}</h1>
      {children}
    </dialog>
  );
}

/** Something has happened and time waits until the player has seen it. */
export function AlertCard({ notice, stage }: { notice: Notice; stage: LandStage }) {
  const { title, text } = noticeText(notice);
  const goOn = () => {
    closeAlert(notice);
    runOn();
  };
  if (notice.kind === 'milestone-reached')
    return <ChapterEnd stage={stage} mission={String(notice.values['mission'])} onClose={goOn} />;
  if (notice.kind === 'building-ready')
    return (
      <Finished
        key={notice.id}
        notice={notice}
        onClose={(wait) => (wait ? goOn() : closeAlert(notice))}
      />
    );
  if (notice.kind === 'research-done')
    return (
      <Researched
        key={notice.id}
        notice={notice}
        pictures={stage.workshop.pictures}
        onClose={(wait) => (wait ? goOn() : closeAlert(notice))}
      />
    );
  const look = {
    'test-done': 'craft',
    'deadline-missed': 'jobs',
    'tax-letter': 'money',
    'astronaut-centre': 'astronauts',
    'astronaut-hurt': 'astronauts',
    'astronaut-tired': 'astronauts',
    'mars-window': 'mars',
    'mars-yard': 'mars',
    'mars-letter': 'mars',
    'mars-names': 'mars',
    'mars-fetched': 'rocket',
    'europa-call': 'europa',
    'europa-back': 'europa',
    'europa-letter': 'europa',
  } as const;
  const cards: Readonly<Record<string, MarsCard>> = {
    'mars-window': 'send',
    'mars-yard': 'yard',
    'mars-letter': 'letter',
    'mars-names': 'plate',
  };
  const ofShip: EuropaCard | null = notice.kind === 'europa-letter' ? 'letter' : null;
  const screen = notice.kind.startsWith('orbital-')
    ? ('station' as const)
    : (look[notice.kind as keyof typeof look] ?? null);
  return (
    <Card title={title}>
      {text !== '' && <p className="mt-2">{text}</p>}
      <div className="mt-5 flex gap-3">
        {screen && (
          <MainButton
            onClick={() => {
              closeAlert(notice);
              open(screen, { marsAt: cards[notice.kind] ?? null, europaAt: ofShip });
            }}
          >
            {notice.kind === 'tax-letter' ? playText.tax.look : agencyText.look}
          </MainButton>
        )}
        {screen ? (
          <SideButton onClick={goOn}>{agencyText.goOn}</SideButton>
        ) : (
          <MainButton onClick={goOn}>{agencyText.goOn}</MainButton>
        )}
      </div>
    </Card>
  );
}

export function RescueCard() {
  const text = agencyText.rescue;
  return (
    <Card title={text.title}>
      <p className="mt-2 mb-4">{text.text}</p>
      <RescueList />
    </Card>
  );
}

export function LaunchCard({
  craft: id,
  onWatch,
  onSkip,
}: {
  craft: number;
  onWatch: () => void;
  onSkip: () => void;
}) {
  const company = useCompany();
  const craft = company.crafts.find((one) => one.id === id);
  const text = agencyText.launch;
  const mission = company.contracts.find((one) => one.id === craft?.contract)?.mission ?? '';
  return (
    <dialog
      open
      aria-label={text.title}
      className="guide land-sheet pops m-0 flex items-center gap-5 p-6 text-text"
    >
      <Patch mission={mission} size={104} />
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl">{text.title}</h1>
        <p className="mt-1">{flightText.launch.text(mission)}</p>
        <div className="mt-4 flex gap-3">
          <MainButton onClick={onWatch}>{text.watch}</MainButton>
          {/* The first launch is the moment that everything before was for. */}
          {company.reports.length > 0 && <SideButton onClick={onSkip}>{text.skip}</SideButton>}
        </div>
      </div>
    </dialog>
  );
}
