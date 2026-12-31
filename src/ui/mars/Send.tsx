import { useState } from 'react';
import type { MarsKind } from '../../data/company/mars.ts';
import { technologyText } from '../../text/agency.ts';
import { marsRoomText } from '../../text/mars-room.ts';
import { play } from '../agency/effects.ts';
import { million, monthDay } from '../format.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { CraftPicture } from './draw/Craft.tsx';
import { Sheet } from './pieces.tsx';
import type { MarsJobView, MarsView } from './view.ts';

const text = marsRoomText.send;

/** What flies next: each one drawn, with the one thing that it is good for. */
export function Send({
  view,
  accent,
  cover,
  onBuild,
  onLab,
  onClose,
}: {
  readonly view: MarsView;
  readonly accent: string;
  readonly cover: (pixels: number) => void;
  /** To the drawing board with its rocket. */
  readonly onBuild: (kind: MarsKind) => void;
  readonly onLab: () => void;
  readonly onClose: () => void;
}) {
  const { jobs, mars } = view;
  const [chosen, setChosen] = useState<MarsKind | null>(
    () =>
      (jobs.find(({ state }) => state === 'open') ?? jobs.find(({ state }) => state === 'research'))
        ?.kind ?? null,
  );
  const one = jobs.find(({ kind }) => kind === chosen);
  const later = mars.swung !== undefined;
  return (
    <Sheet label={later ? text.laterTitle : text.title} className="mars-send" cover={cover}>
      <header>
        <div className="flex-1">
          <h1 className="text-2xl">{later ? text.laterTitle : text.title}</h1>
          <p className="text-muted">{later ? text.laterAbout : text.about}</p>
        </div>
        <SideButton onClick={onClose}>{marsRoomText.back}</SideButton>
        {one?.state === 'research' ? (
          <Lab waits={one.readyOn != null} onLab={onLab} />
        ) : (
          <MainButton
            disabled={one?.state !== 'open'}
            onClick={() => {
              if (!one) return;
              play('confirm');
              onBuild(one.kind);
            }}
          >
            {text.build}
          </MainButton>
        )}
      </header>
      <ul data-many={jobs.length}>
        {jobs.map((job) => {
          const { kind, state, pay } = job;
          const { name, about, good } = marsRoomText.kinds[kind];
          const why = state === 'research' ? learnsFirst(job) : text.state[state];
          return (
            <li key={kind}>
              <button
                type="button"
                aria-pressed={kind === chosen}
                disabled={state === 'way' || state === 'there'}
                onClick={() => {
                  setChosen(kind);
                  play('tap');
                }}
              >
                <CraftPicture kind={kind} accent={accent} />
                <span className="mars-send-words">
                  <b className="title">{name}</b>
                  <span>{about}</span>
                  <span className="mars-good">{good}</span>
                  {why ? (
                    <small data-why>{why}</small>
                  ) : (
                    pay > 0 && <small>{text.pay(million(pay))}</small>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

/** Golden as long as nobody works on it. Afterwards there is nothing to do but wait. */
function Lab({ waits, onLab }: { waits: boolean; onLab: () => void }) {
  const Button = waits ? SideButton : MainButton;
  return <Button onClick={onLab}>{text.lab}</Button>;
}

function learnsFirst({ lacks, readyOn, scientists }: MarsJobView): string {
  if (lacks === undefined) return text.state.research;
  const name = technologyText(lacks).name.toLowerCase();
  if (readyOn != null) return text.learning(name, monthDay(readyOn));
  return scientists ? `${text.learns(name)}. ${text.scientists(scientists)}` : text.learns(name);
}

export const isRover = (kind: MarsKind): boolean => kind === 'rover' || kind === 'small-rover';
