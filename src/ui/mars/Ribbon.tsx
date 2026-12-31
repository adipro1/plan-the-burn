import { marsRoomText } from '../../text/mars-room.ts';
import { MARS_WINDOWS } from '../../data/company/mars.ts';
import type { MarsView } from './view.ts';

const text = marsRoomText.ribbon;
const [WIDE, HIGH, LINE] = [1000, 64, 40];
/** Days that can be seen, from a little before today. */
const [BEHIND, AHEAD] = [40, 860];

/** How good a day is for leaving, 0 to 1: a hill whose top is the best day. */
const hill = (day: number, best: number): number => {
  const far = day < best ? (best - day) / MARS_WINDOWS.early : (day - best) / MARS_WINDOWS.late;
  return far >= 1 ? 0 : Math.cos((far * Math.PI) / 2);
};

/** The first of a month, with its name, or the year in January. Day 0 is the first of March 2027. */
const START = Date.UTC(2027, 2, 1);
const DAY = 86_400_000;
const month = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });
function months(from: number, to: number) {
  const list: { day: number; name: string; year: boolean }[] = [];
  const first = new Date(START + from * DAY);
  for (let i = 1; i < 40; i++) {
    const at = Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + i, 1);
    const day = Math.round((at - START) / DAY);
    if (day > to) break;
    const one = new Date(at);
    const year = one.getUTCMonth() === 0;
    list.push({
      day,
      name: year
        ? String(one.getUTCFullYear())
        : one.getUTCMonth() % 3 === 0
          ? month.format(at)
          : '',
      year,
    });
  }
  return list;
}

/** The calendar of the planets: when the way to Mars is short, and when somebody arrives. */
export function Ribbon({ view }: { readonly view: MarsView }) {
  const {
    day,
    window: { best, next, opens, closes, open },
    mars,
    yard,
  } = view;
  const [from, to] = [day - BEHIND, day + AHEAD];
  const x = (at: number) => ((at - from) / (to - from)) * WIDE;
  const hills = [best, next].filter((one) => x(one) < WIDE + 60 && one + MARS_WINDOWS.late > from);
  const now = x(day);
  const flags = [
    ...mars.voyages
      .filter(
        ({ arrives, kind, stage }) => arrives > day && kind !== 'asteroid' && stage !== 'over',
      )
      .map(({ arrives, name }) => ({ at: arrives, name: text.lands(name) })),
    ...(yard && yard.ready > day ? [{ at: yard.ready, name: text.yard }] : []),
  ].toSorted((a, b) => a.at - b.at);
  const says = open
    ? text.open(closes - day)
    : text.opens((day < opens ? opens : next - MARS_WINDOWS.early) - day);
  return (
    <figure className="mars-ribbon land-panel" aria-label={text.label}>
      <figcaption>{says}</figcaption>
      <svg viewBox={`0 0 ${String(WIDE)} ${String(HIGH)}`} aria-hidden="true">
        {hills.map((peak) => {
          const [a, b] = [peak - MARS_WINDOWS.early, peak + MARS_WINDOWS.late];
          const top = Array.from({ length: 41 }, (_, i) => {
            const at = a + ((b - a) * i) / 40;
            return `${x(at).toFixed(1)} ${(LINE - 30 * hill(at, peak)).toFixed(1)}`;
          }).join('L');
          return (
            <g key={peak}>
              <path
                d={`M${top}L${x(b).toFixed(1)} ${LINE}H${x(a).toFixed(1)}z`}
                fill="#ffb71b"
                opacity=".2"
              />
              <path
                d={`M${top}`}
                fill="none"
                stroke="#ffb71b"
                strokeWidth="3.500"
                strokeLinecap="round"
              />
              <circle cx={x(peak)} cy={LINE - 30} r="5.500" fill="#ffb71b" />
            </g>
          );
        })}
        <path d={`M0 ${LINE}H${WIDE}`} stroke="#4a6488" strokeWidth="2" />
        {months(from, to).map(({ day: at, name, year }) => (
          <g key={at}>
            <path
              d={`M${x(at).toFixed(1)} ${LINE}v${year ? 9 : name ? 6 : 4}`}
              stroke="#7d93b1"
              strokeWidth={year ? 2.5 : 1.5}
            />
            {name && (
              <text x={x(at)} y={LINE + 21} className="mars-month" data-year={year || undefined}>
                {name}
              </text>
            )}
          </g>
        ))}
        {flags.map(({ at, name }) => (
          <g key={name}>
            <title>{name}</title>
            <path d={`M${x(at).toFixed(1)} ${LINE}V14`} stroke="#f4f7fb" strokeWidth="2" />
            <path d={`M${x(at).toFixed(1)} 13l17 5.500-17 5.500z`} fill="#e0713f" />
          </g>
        ))}
        <path d={`M0 ${LINE}H${now.toFixed(1)}`} stroke="#f4f7fb" strokeWidth="3.500" />
        <path d={`M${now.toFixed(1)} 8v${LINE - 4}`} stroke="#f4f7fb" strokeWidth="2.500" />
        <circle cx={now} cy={LINE} r="6" fill="#f4f7fb" />
      </svg>
    </figure>
  );
}
