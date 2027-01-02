import type { Tip as TipKey } from '../../game/company/tips.ts';
import { tipText } from '../../text/tips.ts';
import { Tip } from './Tip.tsx';
import type { ReactNode } from 'react';
import { type Area, areasOf } from '../../game/company/guide.ts';
import type { Step } from '../../game/company/guide.ts';
import { savesForPad } from '../../game/company/rocket/hangar.ts';
import { landForSale } from '../../game/company/land.ts';
import type { MarsWhy } from '../../game/company/mars/way.ts';
import type { Company } from '../../game/company/state.ts';
import { doIt, type MarsCard, open, runTime, useAgency } from '../../state/agencyStore.ts';
import { agencyText as text, refusalText, stepText, waitText } from '../../text/agency.ts';
import { answerInvestors } from '../../game/company/moonway.ts';
import { chapterThreeText } from '../../text/chapter-three.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';
import { levelText } from '../../text/levels.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { Scrolls, Sign } from '../workshop/pieces.tsx';
import { noDesk } from './growth.ts';
import { Icon, type IconName } from './Icon.tsx';
import { satelliteFor } from './waits.ts';
import { progressOf } from './progress.ts';
import { rocketAction, rocketWords } from './rocketSteps.ts';
import { SkipButton } from './SkipButton.tsx';

/** The company, for screens that are only there while a game runs. */
export function useCompany() {
  const company = useAgency((s) => s.company);
  if (!company) throw new Error('No game is running.');
  return company;
}

export const SCREENS: Partial<Record<Step['kind'], Area>> = {
  build: 'build',
  land: 'build',
  enlarge: 'build',
  sign: 'jobs',
  'hire-builders': 'people',
  'hire-scientists': 'people',
  research: 'research',
  design: 'craft',
  finish: 'craft',
  pad: 'build',
  choose: 'jobs',
  rocket: 'rocket',
  astronauts: 'astronauts',
  place: 'build',
  mars: 'mars',
  europa: 'europa',
};

/** The words for a step. Without a free desk the office comes before the people. */
export function wordsOf(step: Step, company: Company): ReturnType<typeof stepText> {
  const rocket = rocketWords(step, company);
  if (rocket) return rocket;
  if (step.kind === 'sign' && savesForPad(company))
    return { ...stepText(step), about: chapterTwoText.pad.job };
  const hires = step.kind === 'hire-scientists' || step.kind === 'hire-builders';
  // With more than one around, the player has to know which of them is meant.
  if (step.kind === 'finish') {
    const satellite = satelliteFor(company, step.craft);
    if (satellite !== waitText.satellite)
      return { ...stepText(step), text: waitText.ready(satellite) };
  }
  return hires && noDesk(company)
    ? { ...text.people.crowded, text: stepText(step).text }
    : stepText(step);
}

const MARS_CARDS: Readonly<Record<MarsWhy, MarsCard>> = {
  draw: 'bench',
  yard: 'yard',
  driver: 'yard',
  drive: 'drive',
  order: 'drive',
  letter: 'letter',
  names: 'plate',
};

/** What the screen of a step is about. */
export const screenOf = (step: Step, company: Company) => ({
  ...(step.kind === 'enlarge' && {
    plot: company.buildings.find(({ id }) => id === step.id)?.plot ?? null,
  }),
  ...(step.kind === 'land' && { plot: landForSale(company)[0]?.plot ?? null }),
  ...(step.kind === 'design' && { designing: step.contract }),
  ...(step.kind === 'finish' && { bench: step.craft }),
  ...(step.kind === 'mars' && { marsAt: MARS_CARDS[step.why] }),
  ...(step.kind === 'europa' && { europaAt: step.why }),
});

/** What the golden button does and says for a step, or null if there is only waiting to do. */
export function actionOf(
  step: Step,
  company: Company,
): { readonly name: string | null; readonly go: () => void } | null {
  const { button: name } = wordsOf(step, company);
  const rocket = rocketAction(step, company);
  if (rocket) return { name, go: rocket };
  const screen = SCREENS[step.kind];
  return screen && (areasOf(company).includes(screen) || screen === 'people')
    ? { name, go: () => open(screen, screenOf(step, company)) }
    : null;
}

/** Goes where the suggested step happens, or lets time run if there is only waiting to do. */
export function FollowButton({ step }: { step: Step }) {
  const running = useAgency((s) => s.running);
  const company = useCompany();
  const action = actionOf(step, company);
  if (action)
    return (
      <>
        <MainButton onClick={action.go}>{action.name}</MainButton>
        {step.kind === 'investors' && (
          <SideButton onClick={() => doIt(answerInvestors(false))}>
            {chapterThreeText.steps.investors.no}
          </SideButton>
        )}
        {/* A larger building can wait, so time can go on or be skipped all the same. */}
        {step.kind === 'enlarge' && (
          <>
            {!running && <SideButton onClick={() => runTime(true)}>{text.run}</SideButton>}
            <SkipButton />
          </>
        )}
      </>
    );
  // After a loss nothing here is golden, and nobody hurries.
  if (step.kind === 'wait' && step.why === 'quiet')
    return running ? null : (
      <SideButton onClick={() => runTime(true)}>{wordsOf(step, company).button}</SideButton>
    );
  return (
    <>
      {!running && <MainButton onClick={() => runTime(true)}>{text.run}</MainButton>}
      <SkipButton />
    </>
  );
}

/** A screen of the agency on the right side, beside the land. */
/** Leads on from one screen to another one that has no button at the bottom. */
export function Onward({ to }: { to: 'store' | 'wall' }) {
  return (
    <button type="button" className="onward card" onClick={() => open(to)}>
      <Icon name={to} className="size-7" />
      {text.screens[to]}
      <Sign name="right" />
    </button>
  );
}

export function Sheet({
  title,
  icon,
  beside,
  wide = false,
  back = false,
  foot,
  onClose = () => open(null),
  className = 'absolute top-[84px] right-4 max-h-[calc(100dvh/var(--big)-100px)]',
  children,
}: {
  title: string;
  icon?: IconName;
  /** Something small beside the title. */
  beside?: ReactNode;
  wide?: boolean;
  /** One building among others: the way back to all of them. */
  back?: boolean;
  foot?: ReactNode;
  onClose?: () => void;
  /** Where it lies. It is only as high as what it shows. */
  className?: string;
  children: ReactNode;
}) {
  const why = useAgency((s) => s.why);
  return (
    <section
      aria-label={title}
      className={`land-sheet drawer flex flex-col overflow-hidden ${className} ${wide ? 'sheet-wide w-[940px]' : 'w-[440px]'} max-w-[calc(100vw/var(--big)-32px)]`}
    >
      <header className="flex items-center gap-3 px-5 pt-4 pb-3">
        {back && (
          <button
            type="button"
            aria-label={levelText.all}
            title={levelText.all}
            onClick={() => open('build')}
            className="round-button -ml-2"
          >
            <Sign name="left" />
          </button>
        )}
        {icon && <Icon name={icon} className="size-8 text-foil" />}
        <h1 className="flex-1 text-2xl">{title}</h1>
        {beside}
        <button
          type="button"
          aria-label={text.close}
          title={text.close}
          onClick={onClose}
          className="round-button -mr-2"
        >
          <svg
            viewBox="0 0 20 20"
            className="size-5 stroke-current stroke-[2.5]"
            aria-hidden="true"
          >
            <path d="M4 4l12 12M16 4L4 16" />
          </svg>
        </button>
      </header>
      {icon && icon in tipText.tips && <Tip about={icon as TipKey} />}
      <Scrolls className="flex-auto px-5">
        <div className="pb-5">{children}</div>
      </Scrolls>
      {why && (
        <p role="alert" className="bg-danger px-5 py-3 font-medium text-panel">
          {refusalText(why)}
        </p>
      )}
      {foot && (
        <footer className="flex items-center justify-between gap-5 bg-raised px-5 pt-3 pb-4">
          {foot}
        </footer>
      )}
    </section>
  );
}

export function Heading({ children }: { children: ReactNode }) {
  return <h2 className="mt-8 mb-2 font-medium text-muted first:mt-0">{children}</h2>;
}

/** One entry of a list lies on the panel as a card. */
export function Row({ fresh = false, children }: { fresh?: boolean; children: ReactNode }) {
  return (
    <li className="card mb-2" data-fresh={fresh || undefined}>
      {children}
    </li>
  );
}

/** What is needed seldom stays folded away. */
export function More({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="mt-6">
      <summary className="min-h-8">{label}</summary>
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
  most,
  bad,
  label,
}: {
  value: number;
  most: number;
  bad: boolean;
  label: string;
}) {
  const share = (x: number) => `${String(Math.min(100, Math.max(0, (x / most) * 100)))}%`;
  return (
    <div className="relative mt-2 h-3 overflow-hidden rounded-full bg-line">
      <meter className="sr-only" aria-label={label} min={0} max={most} value={value} />
      <div
        className={`h-full rounded-full transition-[width] duration-300 ${bad ? 'bg-danger' : 'bg-sky'}`}
        style={{ width: share(value) }}
      />
    </div>
  );
}

const width = (share: number) => ({ width: `${String(share * 100)}%` });

/** How far some work has come. What a delay has added is hatched, and the bar never goes back. */
export function WorkBar({
  name,
  until,
  children,
}: {
  /** One for each piece of work. */
  name: string;
  until: number;
  /** A few words beside the bar. */
  children?: ReactNode;
}) {
  const { day } = useCompany();
  const game = useAgency((s) => s.game);
  const { done, late } = progressOf(`${String(game)} ${name}`, day, until);
  return (
    <div className="mt-3 flex items-center gap-3">
      <div className="work-bar flex-1" role="presentation">
        {late > 0 && <i style={width(late)} />}
        <div style={width(Math.max(0.02, done))} />
      </div>
      {children && <span className="work-day">{children}</span>}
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
