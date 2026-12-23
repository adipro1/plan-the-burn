import { useState } from 'react';
import type { ReactNode } from 'react';
import { type Area, areasOf } from '../../game/company/guide.ts';
import type { Step } from '../../game/company/guide.ts';
import { open, useAgency } from '../../state/agencyStore.ts';
import { agencyText as text, refusalText, stepText } from '../../text/agency.ts';
import { MainButton } from '../MainButton.tsx';

/** The company, for screens that are only there while a game runs. */
export function useCompany() {
  const company = useAgency((s) => s.company);
  if (!company) throw new Error('No game is running.');
  return company;
}

const SCREENS: Partial<Record<Step['kind'], Area>> = {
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
  const running = useAgency((s) => s.running);
  const company = useCompany();
  const screen = SCREENS[step.kind];
  if (screen && (areasOf(company).includes(screen) || screen === 'people'))
    return (
      <MainButton
        onClick={() => open(screen, step.kind === 'design' ? { designing: step.contract } : {})}
      >
        {stepText(step).button}
      </MainButton>
    );
  return running ? null : (
    <MainButton onClick={() => useAgency.setState({ running: true })}>{text.run}</MainButton>
  );
}

/** A screen of the agency on the right side, beside the land. */
export function Sheet({
  title,
  wide = false,
  foot,
  children,
}: {
  title: string;
  wide?: boolean;
  foot?: ReactNode;
  children: ReactNode;
}) {
  const why = useAgency((s) => s.why);
  return (
    <section
      aria-label={title}
      className={`land-sheet absolute top-14 right-0 bottom-0 flex flex-col ${wide ? 'w-[940px]' : 'w-[440px]'} max-w-full`}
    >
      <header className="flex items-center justify-between px-6 pt-5 pb-4">
        <h1 className="text-2xl font-medium">{title}</h1>
        <button
          type="button"
          aria-label={text.close}
          title={text.close}
          onClick={() => open(null)}
          className="-mr-3 grid size-11 place-items-center hover:bg-(--primer-deep)"
        >
          <svg viewBox="0 0 20 20" className="size-5 stroke-current stroke-2" aria-hidden="true">
            <path d="M4 4l12 12M16 4L4 16" />
          </svg>
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">{children}</div>
      {why && (
        <p role="alert" className="border-t-2 border-danger px-6 py-4 text-danger">
          {refusalText(why)}
        </p>
      )}
      {foot && (
        <footer className="flex items-center justify-between gap-5 bg-(--primer-deep) px-6 py-4">
          {foot}
        </footer>
      )}
    </section>
  );
}

export function Heading({ children }: { children: ReactNode }) {
  return <h2 className="mt-8 mb-2 font-medium text-muted first:mt-0">{children}</h2>;
}

/** One entry of a list: a thin line above it, nothing around it. */
export function Row({ children }: { children: ReactNode }) {
  return <li className="border-t border-text/25 py-4">{children}</li>;
}

/** What is needed seldom stays folded away. */
export function More({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="mt-6">
      <summary className="min-h-8 text-muted hover:text-text">{label}</summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}

/** Names and values, one pair a line. */
export function Facts({ list }: { list: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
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
    <div className="relative mt-2 h-2.5 bg-text/20">
      <meter className="sr-only" aria-label={label} min={0} max={most} value={value} />
      <div className={`h-full ${bad ? 'bg-danger' : 'bg-text'}`} style={{ width: share(value) }} />
      <div className="absolute -top-1 h-4.5 w-0.5 bg-text" style={{ left: share(mark) }} />
    </div>
  );
}

/** How far some work has come. It remembers how long the work was when it was first seen. */
export function WorkBar({ name, left }: { name: string; left: number }) {
  const [longest, setLongest] = useState({ name, days: left });
  if (longest.name !== name || longest.days < left) setLongest({ name, days: left });
  const done = longest.days > 0 ? 1 - left / longest.days : 0;
  return (
    <div className="work-bar mt-3" role="presentation">
      <div style={{ width: `${String(Math.max(2, done * 100))}%` }} />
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
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="side-button min-h-10 px-4 whitespace-nowrap"
    >
      {children}
    </button>
  );
}
