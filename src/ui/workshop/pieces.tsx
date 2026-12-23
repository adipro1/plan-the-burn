import type { ReactNode } from 'react';
import { Face, type Mood } from '../agency/Face.tsx';

const SIGNS = {
  weight: 'M7 8h10l3 12H4zM12 8a2.500 2.500 0 100-5 2.500 2.500 0 000 5z',
  day: 'M12 7a5 5 0 100 10 5 5 0 000-10zM12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2',
  night: 'M20 14.500A8.500 8.500 0 0110 4a8.500 8.500 0 1010 10.500z',
  fuel: 'M12 3c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11z',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3',
  tick: 'M5 13l4 4L19 7',
  close: 'M5 5l14 14M19 5L5 19',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
} as const;
export type SignName = keyof typeof SIGNS;

export const Sign = ({ name, className = 'size-5' }: { name: SignName; className?: string }) => (
  <svg viewBox="0 0 24 24" className={`ws-sign ${className}`} aria-hidden="true">
    <path d={SIGNS[name]} />
  </svg>
);

/** One value that a satellite has to keep within a limit. The bar moves when a part snaps on. */
export function Gauge({
  sign,
  name,
  value,
  share,
  state,
}: {
  sign: SignName;
  name: string;
  value: string;
  /** How full the bar is. More than 1 is past the limit. */
  share: number;
  state: 'open' | 'good' | 'bad';
}) {
  return (
    <div className="ws-gauge" data-state={state}>
      <Sign name={sign} />
      <span>{name}</span>
      <span className="ws-value">{value}</span>
      <div className="ws-bar" role="presentation">
        <div style={{ width: `${String(Math.min(1, Math.max(0, share)) * 100)}%` }} />
      </div>
    </div>
  );
}

/** Toni says one sentence about what stands on the table. */
export function Says({
  children,
  mood = 'calm',
  bad = false,
}: {
  children: ReactNode;
  mood?: Mood;
  bad?: boolean;
}) {
  return (
    <div className="ws-says" data-bad={bad ? '' : undefined} aria-live="polite">
      <span className="ws-face">
        <Face portrait="toni" mood={mood} />
      </span>
      <p>{children}</p>
    </div>
  );
}

const MIDDLE = 60;
const at = (share: number, radius: number) => {
  const angle = Math.PI * (1 - share);
  return `${(MIDDLE + radius * Math.cos(angle)).toFixed(2)} ${(MIDDLE - radius * Math.sin(angle)).toFixed(2)}`;
};
const arc = (from: number, to: number, radius: number) =>
  `M${at(from, radius)}A${String(radius)} ${String(radius)} 0 0 1 ${at(to, radius)}`;

/** The chance of success as a dial. The band is what nobody can know for sure. */
export function Dial({ low, high, label }: { low: number; high: number; label: string }) {
  const middle = (low + high) / 2;
  const state = middle < 0.6 ? 'bad' : middle < 0.8 ? 'open' : 'good';
  return (
    <div className="ws-dial" data-state={state}>
      <svg viewBox="0 0 120 68" aria-hidden="true">
        <path d={arc(0, 1, 50)} className="ws-dial-back" />
        <path d={arc(low, Math.max(high, low + 0.01), 50)} className="ws-dial-band" />
        <g style={{ rotate: `${String(middle * 180)}deg` }} className="ws-dial-needle">
          <path d="M20 60L60 57.500V62.500z" />
        </g>
        <circle cx="60" cy="60" r="5" />
      </svg>
      <p className="ws-dial-value">{label}</p>
    </div>
  );
}
