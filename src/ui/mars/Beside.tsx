import type { Voyage } from '../../game/company/mars/state.ts';
import { marsRoomText } from '../../text/mars-room.ts';
import { Icon } from '../agency/Icon.tsx';
import { date, million } from '../format.ts';
import { SideButton } from '../MainButton.tsx';
import { CraftPicture } from './draw/Craft.tsx';
import { Bar } from './pieces.tsx';
import type { MarsView } from './view.ts';

const text = marsRoomText.craft;

/** The clock of the agency, as the room needs it. */
export interface RoomTime {
  readonly running: boolean;
  /** The player wants time to run, but something waits for an answer. */
  readonly held: boolean;
  readonly speed: 2 | 5;
  readonly run: (running: boolean, speed?: 2 | 5) => void;
}

/** The way out on the left, the clock on the right. */
export function TopLine({
  day,
  money,
  time,
  onClose,
}: {
  readonly day: number;
  readonly money: number;
  readonly time: RoomTime;
  /** Null while something here waits for an answer: the land would send the player straight back. */
  readonly onClose: (() => void) | null;
}) {
  const buttons = [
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
  ] as const;
  return (
    <>
      <header className="mars-title land-panel">
        <h1 className="text-lg">{marsRoomText.title}</h1>
        <p title={marsRoomText.money}>
          <Icon name="money" className="size-6 text-foil" />
          <span className="sr-only">{marsRoomText.money}</span> {million(money)}
        </p>
      </header>
      <div className="mars-clock land-panel">
        <p>{date(day)}</p>
        {buttons.map(([name, on, path, go]) => (
          <button
            key={name}
            type="button"
            className="round-button"
            aria-label={name}
            title={name}
            aria-pressed={on}
            data-held={(on && time.held) || undefined}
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
        {onClose && <SideButton onClick={onClose}>{marsRoomText.close}</SideButton>}
      </div>
    </>
  );
}

function where({ kind, stage, swings, arrives, call }: Voyage, day: number): string {
  if (call) return text.calls;
  if (stage === 'there') return text.there;
  if (stage === 'loop') return text.loop(swings - day);
  return kind === 'asteroid' && arrives >= day
    ? text.asteroid(arrives - day)
    : text.way(arrives - day);
}

/** Everybody who is out there, on the left: where they are, and how they are. */
export function CraftList({ view, accent }: { readonly view: MarsView; readonly accent: string }) {
  const { mars, day } = view;
  const voyages = mars.voyages.filter(({ stage }) => stage !== 'over');
  if (voyages.length === 0 && mars.onMars.length === 0) return null;
  return (
    <section className="mars-crafts">
      {voyages.length > 0 && (
        <div className="land-panel">
          <h2>{text.title}</h2>
          <ul>
            {voyages.map((one) => (
              <li key={one.id} data-calls={one.call !== null || one.stage === 'there' || undefined}>
                <CraftPicture kind={one.kind} accent={accent} />
                <div>
                  <b className="title">{one.name}</b>
                  <span>{where(one, day)}</span>
                </div>
                <div className="mars-gauges">
                  <Bar name={text.fuel} value={one.fuel} />
                  <Bar name={text.health} value={one.health} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      {mars.onMars.length > 0 && (
        <div className="land-panel">
          <h2>{text.at}</h2>
          <ul>
            {mars.onMars.slice(-3).map((one) => (
              <li key={`${one.kind} ${one.name} ${String(one.day)}`}>
                <CraftPicture kind={one.kind} accent={accent} />
                <div>
                  <b className="title">{one.name}</b>
                  <span>{one.site === null ? text.orbit : text.ground}</span>
                </div>
                <div className="mars-gauges">
                  <Bar name={text.health} value={one.health} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** The people of the night shift in front of the big screen, with their lamps. They are only shadows. */
export function Shift() {
  return (
    <svg
      className="mars-shift"
      viewBox="0 0 1600 150"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="mars-lamp">
          <stop offset="0" stopColor="#ffbe6b" stopOpacity=".5" />
          <stop offset="1" stopColor="#ff9b45" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g fill="url(#mars-lamp)">
        <ellipse cx="268" cy="112" rx="170" ry="72" />
        <ellipse cx="1346" cy="112" rx="170" ry="72" />
      </g>
      <path d="M0 118q400-14 800-14t800 14v32H0z" fill="#1f1110" />
      <path
        d="M0 117q400-14 800-14t800 14"
        fill="none"
        stroke="#8a4b2e"
        strokeWidth="1.500"
        opacity=".6"
      />
      <g fill="#0b0606">
        {/* Lamps with bent necks. */}
        <path d="M206 116h44v-6h-18l-8-44 26-16 5 9 22-16-20-18-14 14 4 6-32 19 9 52h-18zM1408 116h-44v-6h18l8-44-26-16-5 9-22-16 20-18 14 14-4 6 32 19-9 52h18z" />
        {/* Somebody with a bun, somebody with headphones, and the cat, who has no shift. */}
        <path d="M466 150q4-44 40-50-12-10-12-28 0-24 26-26-4-14 10-16 14 0 12 16 22 4 22 28 0 18-12 27 34 7 38 49z" />
        <path d="M1050 150q6-46 44-52-15-10-15-32 0-29 31-29t31 29q0 22-15 32 40 6 46 52zM1076 60q0-32 34-32t34 32v14h-9V58q-2-21-25-21t-25 21v16h-9z" />
        <path d="M742 106q-4-30 12-38l-2-17 12 8 12-8-1 17q10 8 10 22 18-2 26 6 8 8 20 2l2 5q-16 8-26-1-4 6-18 5z" />
        <path d="M860 104h22V84h-22zM882 88h7v11h-7M352 113h52l-6-34h-40zM1230 113h62l6-36h-74z" />
      </g>
      <path d="M362 82h32l3 3h-38zM1230 80h62" stroke="#c96a3a" strokeWidth="1.500" opacity=".7" />
    </svg>
  );
}
