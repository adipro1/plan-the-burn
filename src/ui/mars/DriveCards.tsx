import { type ReactNode, useEffect, useEffectEvent, useMemo, useState } from 'react';
import {
  type DriveEnd,
  type DriveFind,
  driveOn,
  type DriveQuestion,
  type DriveState,
  type DriveWay,
  STOPS,
} from '../../game/company/mars/drive.ts';
import type { Drive } from '../../game/company/mars/state.ts';
import { marsRoomText } from '../../text/mars-room.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { FindPicture } from './draw/Finds.tsx';
import { Bar, Sheet, useNumbers, usePage } from './pieces.tsx';

const text = marsRoomText.drive;

/** How the drive stands, without what an order has brought that nobody has seen yet. */
export function shownDrive({ plan, choices, until, unseen }: Drive): DriveState {
  return driveOn(plan, until === null && !unseen ? choices : choices.slice(0, -1));
}

/** The old river from above, as it really runs, with the way so far. */
export function River({ state, name }: { readonly state: DriveState; readonly name: string }) {
  const [left, right] = [-22, 452];
  const river = useMemo(
    () =>
      `M${Array.from({ length: 49 }, (_, i) => {
        const x = left + ((right - left) * i) / 48;
        return `${x.toFixed(1)} ${(62 + 34 * Math.sin(x / 190)).toFixed(1)}`;
      }).join('L')}`,
    [left, right],
  );
  const at = state.next?.stop ?? (state.end ? STOPS.length - 1 : 0);
  const tracks = state.legs
    .map(({ line }) => `M${line.map(([x, z]) => `${String(x)} ${String(z)}`).join('L')}`)
    .join('');
  return (
    <figure className="mars-river land-panel" aria-label={text.river}>
      <svg viewBox="-24 -34 480 224" aria-hidden="true">
        <path d={river} stroke="#5a2a1c" strokeWidth="38" strokeLinecap="round" fill="none" />
        <path d={river} stroke="#7d3b26" strokeWidth="25" strokeLinecap="round" fill="none" />
        <path d={tracks} stroke="#ffe2c9" strokeWidth="4" strokeLinejoin="round" fill="none" />
        {STOPS.map(([x, z], i) => (
          <g
            key={x}
            transform={`translate(${String(x)} ${String(z)})`}
            className="mars-stop"
            data-done={i < at || undefined}
            data-here={i === at || undefined}
          >
            <circle r={i === STOPS.length - 1 ? 12 : 9} />
            <text
              y={i % 2 ? 30 : i === 0 ? -14 : i === 4 ? 27 : -20}
              textAnchor={i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}
              x={i === 0 ? -9 : i === 4 ? 14 : 0}
            >
              {text.stops[i]}
            </text>
          </g>
        ))}
        <circle className="mars-here" cx={state.at[0]} cy={state.at[1]} r="6" />
      </svg>
      <figcaption>
        <b className="title">{name}</b>
        <Bar name={text.battery} value={state.battery} />
        <Bar name={text.wear} value={state.wheels} />
        <span>{text.day(state.days + 1)}</span>
      </figcaption>
    </figure>
  );
}

/** One order a day. */
export function Orders({
  question,
  cover,
  onOrder,
}: {
  readonly question: DriveQuestion;
  readonly cover: (pixels: number) => void;
  readonly onOrder: (key: string) => void;
}) {
  const { ask, ways, sign, winter, dust } = question;
  useNumbers(
    ways.map(({ key }) => key),
    onOrder,
  );
  const says = text.says[ask] ?? text.order;
  return (
    <Sheet label={says} className="mars-orders" role="alertdialog" cover={cover}>
      <header>
        <div className="flex-1">
          <h1 className="text-2xl">{says}</h1>
          <p className="text-muted">
            {text.signs[sign]} {dust !== null && (dust ? text.dust.yes : text.dust.no)}
          </p>
        </div>
        <p className="mars-winter" data-near={winter <= 5 || undefined}>
          {text.winter(winter)}
        </p>
      </header>
      <ul data-many={ways.length}>
        {ways.map((way) => (
          <li key={way.key}>
            <WayCard ask={ask} way={way} onOrder={onOrder} />
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function WayCard({
  ask,
  way: { key, metres, days, battery, wear, chance, worst, loads, looks },
  onOrder,
}: {
  ask: string;
  way: DriveWay;
  onOrder: (key: string) => void;
}) {
  const [name, about] = text.way(ask, key);
  return (
    <button
      type="button"
      className="trouble-choice mars-choice"
      onClick={() => onOrder(key)}
      data-silent
    >
      <span className="mars-way-head">
        <WaySign ask={ask} name={key} />
        <span>
          <span className="title text-lg">{name}</span>
          <span className="trouble-price">{about}</span>
        </span>
        <b className="mars-days">{text.days(days)}</b>
      </span>
      <span className="mars-way-costs">
        <Bar
          name={text.battery}
          value={battery}
          words={`−${String(Math.round(battery * 100))} %`}
        />
        <Bar
          name={text.wear}
          value={wear}
          words={wear < 0.005 ? '0 %' : `−${String(Math.round(wear * 100))} %`}
        />
      </span>
      <span className="mars-facts">
        <span>{text.metres(metres)}</span>
        <span data-good={chance >= 0.75 || undefined} data-low={chance < 0.5 || undefined}>
          {chance >= 1 ? text.sure : text.chance(chance)}
        </span>
        {worst !== undefined && worst > days && <span>{text.worst(worst)}</span>}
        {loads !== undefined && <span>{text.loads(loads)}</span>}
        {looks && (
          <span data-good={looks.has || undefined}>
            {text.sees(marsRoomText.bench.toolWords[looks.tool], looks.has)}
          </span>
        )}
      </span>
    </button>
  );
}

/** A small map of what an answer means. */
function WaySign({ ask, name }: { ask: string; name: string }) {
  const stroke = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  const signs: Readonly<Record<string, ReactNode>> = {
    'way short': (
      <>
        <path d="M8 40L48 12" stroke="#ffe2c9" strokeWidth="4" {...stroke} />
        <path d="M16 20l7-7 6 8zM30 39l7-8 7 8z" fill="#e0713f" />
      </>
    ),
    'way round': (
      <>
        <path d="M8 40Q48 50 48 12" stroke="#ffe2c9" strokeWidth="4" {...stroke} />
        <path
          d="M8 26q7-6 14 0t14 0M12 16q7-6 14 0t10 0"
          stroke="#e0713f"
          strokeWidth="3.500"
          {...stroke}
        />
      </>
    ),
    'way look': (
      <>
        <path d="M8 40Q8 14 26 20T48 12" stroke="#ffe2c9" strokeWidth="4" {...stroke} />
        <path
          d="M18 2l2.500 5.500L26 10l-5.500 2.500L18 18l-2.500-5.500L10 10l5.500-2.500z"
          fill="#ffb71b"
        />
      </>
    ),
    'way sleep': <path d="M36 8a18 18 0 1010 28A17 17 0 0136 8z" fill="#ffe2c9" />,
    'sand slow': (
      <path
        d="M10 32h36M18 22l-9 10 9 10M38 22l9 10-9 10"
        stroke="#ffe2c9"
        strokeWidth="4"
        {...stroke}
      />
    ),
    'sand push': (
      <>
        <circle cx="34" cy="26" r="13" stroke="#ffe2c9" strokeWidth="5" fill="none" />
        <path d="M18 40L6 45M17 32L4 34M19 23L8 21" stroke="#e0713f" strokeWidth="4" {...stroke} />
      </>
    ),
    'storm sleep': <path d="M36 8a18 18 0 1010 28A17 17 0 0136 8z" fill="#ffe2c9" />,
    'storm drive': (
      <path
        d="M6 16h30q10 0 8-7M6 27h40M6 38h26q9 0 7 7"
        stroke="#e0713f"
        strokeWidth="4.500"
        {...stroke}
      />
    ),
    'wheel shake': (
      <>
        <circle cx="28" cy="27" r="14" stroke="#ffe2c9" strokeWidth="5" fill="none" />
        <path d="M6 18l-3 9 3 9M50 18l3 9-3 9" stroke="#ffe2c9" strokeWidth="3.500" {...stroke} />
        <path d="M24 30l6-8 5 9z" fill="#e0713f" />
      </>
    ),
    'wheel drag': (
      <>
        <circle cx="38" cy="22" r="12" stroke="#ffe2c9" strokeWidth="5" fill="none" />
        <path d="M4 38h34" stroke="#e0713f" strokeWidth="5" {...stroke} />
      </>
    ),
  };
  const drill = (
    <>
      <path d="M20 6h16v18H20z" fill="#ffe2c9" />
      <path d={name === 'deep' ? 'M23 24h10l-5 24z' : 'M23 24h10l-5 9z'} fill="#e0713f" />
      <path d="M6 34h12M38 34h12" stroke="#ffe2c9" strokeWidth="4" {...stroke} />
    </>
  );
  return (
    <svg viewBox="0 0 56 52" className="mars-way-sign" aria-hidden="true">
      {signs[`${ask} ${name}`] ?? drill}
    </svg>
  );
}

/** The picture of a leg that has just come in, and what can be seen on it. */
export function Picture({
  photo,
  found,
  trouble,
  day,
  end,
  name,
  cover,
  onNext,
}: {
  readonly photo: Taken;
  readonly found: readonly DriveFind[];
  readonly trouble: string | null;
  readonly day: number;
  /** Only at the stone. */
  readonly end: DriveEnd | null;
  readonly name: string;
  readonly cover: (pixels: number) => void;
  readonly onNext: () => void;
}) {
  const [find = null] = found;
  const [title, about] = end
    ? [text.endTitle, text.learned[end.learned - 1] ?? '']
    : find
      ? text.finds[find]
      : [text.picture, (trouble && text.trouble[trouble]) ?? text.nothing];
  return (
    <Sheet label={text.picture} className="mars-came" cover={cover}>
      <Photo photo={photo} find={find} caption={text.day(day)} />
      <div className="flex-1">
        <h1 className="text-2xl">{title}</h1>
        <p className="text-lg">{about}</p>
        {end && <p className="text-muted">{text.end(end.metres, end.days, name)}</p>}
        {find && trouble && <p className="text-muted">{text.trouble[trouble]}</p>}
        <footer>
          <MainButton onClick={onNext}>{end ? marsRoomText.told.fine : text.next}</MainButton>
        </footer>
      </div>
    </Sheet>
  );
}

/** Makes the picture of one order, or gives back the one it has made. Null when it cannot. */
export type Taken = () => Promise<string | null>;

/** What the camera of the rover saw. A drawing stands in when there is nothing to make one with. */
function Photo({
  photo,
  find,
  caption,
}: {
  photo: Taken;
  find: DriveFind | null;
  caption: string;
}) {
  const [url, setUrl] = useState<string | null | undefined>();
  const take = useEffectEvent(photo);
  useEffect(() => {
    let here = true;
    take()
      .catch(() => null)
      .then((one) => here && setUrl(one))
      .catch(console.error);
    return () => {
      here = false;
    };
  }, []);
  return (
    <figure className="mars-photo" data-waits={url === undefined || undefined}>
      {url ? (
        <img src={url} alt="" className="mars-photo-picture" />
      ) : url === null ? (
        <FindPicture find={find} />
      ) : (
        <span className="mars-photo-picture">{text.coming}</span>
      )}
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

/** All pictures so far, with their day and what was found. */
export function Album({
  state,
  photo,
  onClose,
}: {
  readonly state: DriveState;
  readonly photo: (leg: number) => Promise<string | null>;
  readonly onClose: () => void;
}) {
  const page = usePage<HTMLDialogElement>();
  const pictures = state.legs
    .map(({ found }, leg) => ({
      leg,
      found,
      day: state.legs.slice(0, leg + 1).reduce((sum, { days }) => sum + days, 0),
    }))
    .filter(({ found }) => found.length > 0);
  return (
    <dialog
      open
      ref={page}
      tabIndex={-1}
      className="mars-page"

      aria-label={text.albumTitle}
    >
      <div className="mars-album">
        <header>
          <h1 className="flex-1 text-2xl">{text.albumTitle}</h1>
          <MainButton onClick={onClose}>{marsRoomText.back}</MainButton>
        </header>
        <ul>
          {pictures.map(({ leg, found, day }) => (
            <li key={leg}>
              <Photo photo={() => photo(leg)} find={found[0] ?? null} caption={text.day(day)} />
              {found.map((find) => (
                <p key={find}>
                  <b>{text.finds[find][0]}.</b> {text.finds[find][1]}
                </p>
              ))}
            </li>
          ))}
          {pictures.length === 0 && <li className="mars-album-empty">{text.nothing}</li>}
        </ul>
      </div>
    </dialog>
  );
}

/** The order is on its way to Mars, or the picture on its way back. */
export function Waiting({
  minutes,
  days,
  cover,
  onBack,
}: {
  readonly minutes: number;
  readonly days: number;
  readonly cover: (pixels: number) => void;
  readonly onBack: () => void;
}) {
  return (
    <Sheet label={text.waiting} className="mars-waiting" cover={cover}>
      <svg viewBox="0 0 200 60" aria-hidden="true">
        <path
          d="M28 30h144"
          stroke="#4a6488"
          strokeWidth="3"
          strokeDasharray="1 9"
          strokeLinecap="round"
        />
        <circle cx="20" cy="30" r="15" fill="#2f86c9" />
        <path d="M9 24q8-9 17-4t2 9-12 6-8-6z" fill="#5fb87a" />
        <circle cx="181" cy="30" r="12" fill="#c8623a" />
        <circle className="mars-signal" cx="38" cy="30" r="5" fill="#ffb71b" />
      </svg>
      <div className="flex-1">
        <h1 className="text-xl">{text.waiting}</h1>
        <p className="text-muted">
          {text.waitingAbout(minutes)} {days > 1 && text.arrives(days)}
        </p>
      </div>
      <SideButton onClick={onBack}>{marsRoomText.close}</SideButton>
    </Sheet>
  );
}
