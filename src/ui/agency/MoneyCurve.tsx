import { useState } from 'react';
import type { Company } from '../../game/company/state.ts';
import { moneyText as text } from '../../text/screens.ts';
import { date, million } from '../format.ts';
import { comingMoney, emptyDay, pastMoney, type Point } from './curve.ts';

const [WIDE, HIGH] = [400, 150];
/** Room above the curve, and below it for the names of the days. */
const [TOP, LOW] = [22, 24];

/** Money moves in steps: it stays where it is until something is paid. */
const steps = (
  points: readonly Point[],
  x: (day: number) => number,
  y: (money: number) => number,
) =>
  points
    .map(({ day, money }, i) =>
      i === 0
        ? `M${x(day).toFixed(1)} ${y(money).toFixed(1)}`
        : `H${x(day).toFixed(1)}V${y(money).toFixed(1)}`,
    )
    .join('');

/** The money of the last three months as a line, and of the coming six as a seam. */
export function MoneyCurve({ company }: { company: Company }) {
  const [at, setAt] = useState<number | null>(null);
  const [past, coming] = [pastMoney(company), comingMoney(company)];
  const all = [...past, ...coming];
  const [first, last] = [all[0]?.day ?? 0, all.at(-1)?.day ?? 1];
  const most = Math.max(...all.map(({ money }) => money), 1) * 1.08;
  const least = Math.min(...all.map(({ money }) => money), 0) * 1.08;
  const x = (day: number) => ((day - first) / Math.max(1, last - first)) * WIDE;
  const y = (money: number) => TOP + (1 - (money - least) / (most - least)) * (HIGH - TOP - LOW);
  const today = x(company.day);
  const shown = at === null ? null : all.findLast(({ day }) => day <= at);
  const gone = emptyDay(company);
  const end = coming.at(-1);
  const zero = y(0);
  return (
    <figure className="curve">
      <svg
        viewBox={`0 0 ${String(WIDE)} ${String(HIGH)}`}
        role="img"
        aria-label={`${text.now} ${million(company.money)}. ${text.label(date(last), million(end?.money ?? 0))}.`}
        onPointerMove={(event) => {
          const { left, width } = event.currentTarget.getBoundingClientRect();
          setAt(first + ((event.clientX - left) / width) * (last - first));
        }}
        onPointerLeave={() => setAt(null)}
      >
        <clipPath id="curve-below">
          <path d={`M0 ${String(zero)}H${String(WIDE)}V${String(HIGH)}H0Z`} />
        </clipPath>
        <path d={`M0 ${String(zero)}H${String(WIDE)}`} className="curve-zero" />
        <path d={`${steps(past, x, y)}V${String(zero)}H0Z`} className="curve-area" />
        <path d={steps(past, x, y)} className="curve-past" />
        <path d={steps(coming, x, y)} className="curve-coming" />
        <path
          d={steps(coming, x, y)}
          className="curve-coming curve-gone"
          clipPath="url(#curve-below)"
        />
        {shown && at !== null ? (
          <path
            d={`M${String(x(at))} ${String(TOP - 4)}V${String(HIGH - LOW)}`}
            className="curve-line"
          />
        ) : null}
        <circle cx={today} cy={y(company.money)} r="5" className="curve-today" />
        <text x="0" y={HIGH - 6}>
          {date(first)}
        </text>
        <text
          x={Math.min(WIDE - 150, Math.max(110, today))}
          y={HIGH - 6}
          textAnchor="middle"
          className="curve-now"
        >
          {text.now}
        </text>
        <text x={WIDE} y={HIGH - 6} textAnchor="end">
          {date(last)}
        </text>
        {end && !shown && (
          <text x={WIDE} y={y(end.money) - 8} textAnchor="end" className="curve-value">
            {million(end.money)}
          </text>
        )}
        {shown && at !== null && (
          <text
            x={x(at)}
            y="12"
            textAnchor={x(at) < 80 ? 'start' : x(at) > WIDE - 80 ? 'end' : 'middle'}
            className="curve-value"
          >
            {text.label(date(Math.round(at)), million(shown.money))}
          </text>
        )}
      </svg>
      <figcaption className={gone === null ? 'text-muted' : 'text-danger'}>
        {gone === null ? text.curveAbout : text.empty(date(gone))}
      </figcaption>
    </figure>
  );
}
