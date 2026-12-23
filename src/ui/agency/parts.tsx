import type { ReactNode } from 'react';
import { nextStep } from '../../game/company/guide.ts';
import type { Step } from '../../game/company/guide.ts';
import { open, type Screen, useAgency } from '../../state/agencyStore.ts';
import { agencyText as text, refusalText, stepText } from '../../text/agency.ts';
import { MainButton } from '../MainButton.tsx';

/** The company, for screens that are only there while a game runs. */
export function useCompany() {
  const company = useAgency((s) => s.company);
  if (!company) throw new Error('No game is running.');
  return company;
}

const SCREENS: Partial<Record<Step['kind'], Screen>> = {
  build: 'build',
  sign: 'jobs',
  'hire-builders': 'people',
  'hire-scientists': 'people',
  research: 'research',
  design: 'craft',
  finish: 'craft',
};

/** Goes where the suggested step happens, or lets time run if there is only waiting to do. */
export function FollowButton({ step }: { step: Step }) {
  const waiting = useAgency((s) => !s.running || s.screen !== null);
  const screen = SCREENS[step.kind];
  const { button } = stepText(step);
  if (screen)
    return (
      <MainButton
        onClick={() => open(screen, step.kind === 'design' ? { designing: step.contract } : {})}
      >
        {button}
      </MainButton>
    );
  return waiting ? (
    <MainButton onClick={() => useAgency.setState({ running: true, screen: null })}>
      {text.run}
    </MainButton>
  ) : null;
}

/** What comes next, at the foot of a screen where it does not happen. */
function Next() {
  const { company, screen } = useAgency();
  if (!company || screen === 'settings') return null;
  const step = nextStep(company);
  if (SCREENS[step.kind] === screen) return null;
  return (
    <Foot>
      <p>{stepText(step).text}</p>
      <span className="shrink-0">
        <FollowButton step={step} />
      </span>
    </Foot>
  );
}

const Foot = ({ children }: { children: ReactNode }) => (
  <footer className="flex items-center justify-between gap-5 border-t border-muted/25 px-6 py-4">
    {children}
  </footer>
);

/** A screen of the agency on the right side, beside the land. */
export function Sheet({
  title,
  wide = false,
  foot,
  children,
}: {
  title: string;
  wide?: boolean;
  /** Replaces the suggestion at the foot of the screen. */
  foot?: ReactNode;
  children: ReactNode;
}) {
  const why = useAgency((s) => s.why);
  return (
    <section
      aria-label={title}
      className={`land-sheet absolute top-14 right-0 bottom-0 flex flex-col ${wide ? 'w-[920px]' : 'w-[480px]'} max-w-full`}
    >
      <header className="flex items-center justify-between px-6 pt-5 pb-3">
        <h1 className="text-2xl font-medium">{title}</h1>
        <button
          type="button"
          onClick={() => open(null)}
          className="min-h-11 rounded-sm px-3 text-muted hover:text-text"
        >
          {text.close}
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">{children}</div>
      {why && (
        <p role="alert" className="border-t border-muted/25 px-6 py-4 text-danger">
          {refusalText(why)}
        </p>
      )}
      {foot ? <Foot>{foot}</Foot> : !why && <Next />}
    </section>
  );
}

export function Heading({ children }: { children: ReactNode }) {
  return <h2 className="mt-7 mb-2 text-lg font-medium first:mt-1">{children}</h2>;
}

/** One entry of a list: a thin line above it, nothing around it. */
export function Row({ children }: { children: ReactNode }) {
  return <li className="border-t border-muted/25 py-4 first:border-t-0 first:pt-1">{children}</li>;
}

/** Names and values, one pair a line. */
export function Facts({ list }: { list: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
      {list.map(([name, value]) => (
        <div key={name} className="contents">
          <dt className="text-muted">{name}</dt>
          <dd className="text-right">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A bar with a mark for what is needed or allowed. */
export function Bar({
  value,
  mark,
  most,
  bad,
  label,
}: {
  value: number;
  mark: number;
  most: number;
  bad: boolean;
  label: string;
}) {
  const share = (x: number) => `${String(Math.min(100, Math.max(0, (x / most) * 100)))}%`;
  return (
    <div className="relative mt-2 h-2 rounded-sm bg-muted/25">
      <meter className="sr-only" aria-label={label} min={0} max={most} value={value} />
      <div
        className={`h-full rounded-sm ${bad ? 'bg-danger' : 'bg-text'}`}
        style={{ width: share(value) }}
      />
      <div className="absolute -top-1 h-4 w-0.5 bg-text" style={{ left: share(mark) }} />
    </div>
  );
}

/** A small action inside a list. */
export function Small({
  onClick,
  children,
  label,
  disabled = false,
}: {
  onClick: () => void;
  children: ReactNode;
  /** For screen readers, where the button only shows a sign. */
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button
      aria-label={label}
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="min-h-9 whitespace-nowrap rounded-sm border border-muted/50 px-3 hover:border-text disabled:border-muted/20 disabled:text-muted"
    >
      {children}
    </button>
  );
}
