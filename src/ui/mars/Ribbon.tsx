import { useEffect, useRef, useState } from 'react';
import { marsRoomText } from '../../text/mars-room.ts';
import { MARS_WINDOWS } from '../../data/company/mars.ts';
import type { MarsView } from './view.ts';

const text = marsRoomText.ribbon;
const [HIGH, LINE] = [64, 40];
/** Pixels that the name of a month needs. */
const NAME = 32;
/** Days that can be seen, from a little before today. */
const [BEHIND, AHEAD] = [30, 470];

/** How good a day is for leaving, 0 to 1: a hill whose top is the best day. */
const hill = (day: number, best: number): number => {
  const far = day < best ? (best - day) / MARS_WINDOWS.early : (day - best) / MARS_WINDOWS.late;
  return far >= 1 ? 0 : Math.cos((far * Math.PI) / 2);
};

/** The first of a month, with its name, or the year in January. Day 0 is the first of March 2027. */
const START = Date.UTC(2027, 2, 1);
const DAY = 86_400_000;
const nameOf = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });
function months(from: number, to: number, every: number) {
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
        : one.getUTCMonth() % every === 0
          ? nameOf.format(at)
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
  // Drawn pixel by pixel, so the names are as large on a narrow screen as on a wide one.
  const picture = useRef<SVGSVGElement>(null);
  const [wide, setWide] = useState(500);
  useEffect(() => {
    const one = picture.current;
    if (!one) return undefined;
    const watch = new ResizeObserver(() => setWide(Math.max(1, one.clientWidth)));
    watch.observe(one);
    return () => watch.disconnect();
  }, []);
  const [from, to] = [day - BEHIND, day + AHEAD];
  const month = (wide * 30.4) / (to - from);
  const every = month >= NAME ? 1 : month * 2 >= NAME ? 2 : 3;
  const x = (at: number) => ((at - from) / (to - from)) * wide;
  const hills = [best, next].filter((one) => x(one) < wide + 60 && one + MARS_WINDOWS.late > from);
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
      <svg ref={picture} viewBox={`0 0 ${String(wide)} ${String(HIGH)}`} aria-hidden="true">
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
        <path d={`M0 ${LINE}H${wide}`} stroke="#4a6488" strokeWidth="2" />
        {months(from, to, every).map(({ day: at, name, year }) => (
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
        {flags.map(({ at, name }, i) => (
          <g key={name}>
            <title>{name}</title>
            <path d={`M${x(at).toFixed(1)} ${LINE}V14`} stroke="#f4f7fb" strokeWidth="2" />
            <path d={`M${x(at).toFixed(1)} 13l17 5.500-17 5.500z`} fill="#e0713f" />
            {i === 0 && (
              <text
                x={x(at) + (x(at) > wide * 0.55 ? -8 : 22)}
                y="17"
                textAnchor={x(at) > wide * 0.55 ? 'end' : 'start'}
                className="mars-flag"
              >
                {text.flag(name, at - day)}
              </text>
            )}
          </g>
        ))}
        <path d={`M0 ${LINE}H${now.toFixed(1)}`} stroke="#f4f7fb" strokeWidth="3.500" />
        <path d={`M${now.toFixed(1)} 8v${LINE - 4}`} stroke="#f4f7fb" strokeWidth="2.500" />
        <circle cx={now} cy={LINE} r="6" fill="#f4f7fb" />
      </svg>
    </figure>
  );
}
