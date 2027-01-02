import type { ReactNode } from 'react';
import { europaRoomText as text } from '../../text/europa-room.ts';
import { Face, type Mood } from '../agency/Face.tsx';
import { Icon } from '../agency/Icon.tsx';
import { date, million } from '../format.ts';
import { SideButton } from '../MainButton.tsx';
import { marsRoomText } from '../../text/mars-room.ts';
import type { RoomTime } from '../mars/Beside.tsx';

export const calm = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What Toni says at the lower edge. */
export function Toni({
  children,
  mood = 'calm',
}: {
  readonly children: ReactNode;
  readonly mood?: Mood;
}) {
  return (
    <p className="mars-toni land-panel">
      <span className="mars-face">
        <Face portrait="toni" mood={mood} />
      </span>
      {children}
    </p>
  );
}

/** The name of the room, the door to the older one, and the clock of the agency. */
export function Top({
  name,
  money,
  day,
  time,
  onMars,
  onClose,
}: {
  readonly name: string;
  readonly money: number;
  readonly day: number;
  /** Null where the days pass by themselves. */
  readonly time: RoomTime | null;
  readonly onMars: () => void;
  /** Null while something here waits for an answer: the land would send the player straight back. */
  readonly onClose: (() => void) | null;
}) {
  const buttons =
    time &&
    ([
      [marsRoomText.pause, !time.running, 'M6 4v12M14 4v12', () => time.run(false)],
      [
        marsRoomText.speeds[2],
        time.running && time.speed === 2,
        'M7 4l8 6-8 6z',
        () => time.run(true, 2),
      ],
      [
        marsRoomText.speeds[5],
        time.running && time.speed === 5,
        'M3 4l7 6-7 6zM10 4l7 6-7 6z',
        () => time.run(true, 5),
      ],
    ] as const);
  return (
    <>
      <header className="eu-title land-panel">
        <h1 className="text-lg">{name}</h1>
        <p title={text.money}>
          <Icon name="money" className="size-6 text-foil" />
          <span className="sr-only">{text.money}</span> {million(money)}
        </p>
        <button type="button" className="eu-door" onClick={onMars}>
          <svg viewBox="0 0 24 28" aria-hidden="true">
            <path d="M3 27V2h18v25z" fill="#3a1d15" />
            <path d="M5 25V4h14v21z" fill="#a8502f" />
            <circle cx="12" cy="11" r="4.500" fill="#e98a5c" />
            <circle cx="16.500" cy="17" r="1.300" fill="#ffd2b5" />
          </svg>
          {text.marsRoom}
        </button>
      </header>
      <div className="eu-clock land-panel">
        <p>{date(day)}</p>
        {buttons?.map(([label, on, path, go]) => (
          <button
            key={label}
            type="button"
            className="round-button"
            aria-label={label}
            title={label}
            aria-pressed={on}
            data-held={(on && time?.held) || undefined}
            onClick={go}
          >
            <svg
              viewBox="0 0 20 20"
              className="size-5 fill-current stroke-current stroke-2"
              aria-hidden="true"
            >
              <path d={path} />
            </svg>
          </button>
        ))}
        {onClose && <SideButton onClick={onClose}>{text.close}</SideButton>}
      </div>
    </>
  );
}
