import { useState } from 'react';
import type { MarsKind } from '../../data/company/mars.ts';
import { marsRoomText } from '../../text/mars-room.ts';
import { play } from '../agency/effects.ts';
import { million } from '../format.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { CraftPicture } from './draw/Craft.tsx';
import { Sheet } from './pieces.tsx';
import type { MarsView } from './view.ts';

const text = marsRoomText.send;

/** What flies next: each one drawn, with the one thing that it is good for. */
export function Send({
  view,
  accent,
  cover,
  onBuild,
  onClose,
}: {
  readonly view: MarsView;
  readonly accent: string;
  readonly cover: (pixels: number) => void;
  /** To the drawing board with its rocket. */
  readonly onBuild: (kind: MarsKind) => void;
  readonly onClose: () => void;
}) {
  const { jobs, mars } = view;
  const [chosen, setChosen] = useState<MarsKind | null>(
    () => jobs.find(({ state }) => state === 'open')?.kind ?? null,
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
      </header>
      <ul data-many={jobs.length}>
        {jobs.map(({ kind, state, pay }) => {
          const { name, about, good } = marsRoomText.kinds[kind];
          const why = text.state[state];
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

export const isRover = (kind: MarsKind): boolean => kind === 'rover' || kind === 'small-rover';
